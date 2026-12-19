-- Only trusted server may create/approve/redeem challenge rows.
alter table public.web_qr_login_sessions
  add column if not exists browser_binding_hash text,
  add column if not exists challenge_code text,
  add column if not exists ip_hash text,
  add column if not exists auth_session_id uuid;
create index if not exists web_qr_rate_idx on public.web_qr_login_sessions(ip_hash,created_at desc);
create index if not exists web_qr_binding_idx on public.web_qr_login_sessions(browser_binding_hash) where browser_binding_hash is not null;
create unique index if not exists web_qr_auth_session_unique on public.web_qr_login_sessions(auth_session_id) where auth_session_id is not null;
alter table public.web_qr_login_sessions enable row level security;
drop policy if exists "qr approve by authenticated user" on public.web_qr_login_sessions;
drop policy if exists "qr insert pending" on public.web_qr_login_sessions;
drop policy if exists "qr select pending and own" on public.web_qr_login_sessions;
drop policy if exists "qr private own metadata" on public.web_qr_login_sessions;
create policy "qr private own metadata" on public.web_qr_login_sessions
  for select to authenticated using (user_id = (select auth.uid()));
revoke all on public.web_qr_login_sessions from public, anon, authenticated;
-- Explicitly remove legacy column-level grants too.
do $$ declare cols text; begin
  select string_agg(quote_ident(attname), ', ') into cols from pg_attribute
  where attrelid='public.web_qr_login_sessions'::regclass and attnum > 0 and not attisdropped;
  execute 'revoke select ('||cols||'), insert ('||cols||'), update ('||cols||'), references ('||cols||') on public.web_qr_login_sessions from public, anon, authenticated';
end $$;
grant select(id,user_id,device_label,user_agent,status,approved_at,used_at,created_at,expires_at,browser,os,last_seen_at,ip_address) on public.web_qr_login_sessions to authenticated;
grant select,insert,update,delete on public.web_qr_login_sessions to service_role;
-- Retire the legacy QR requests and erase reusable mobile credentials, not accounts or messages.
update public.web_qr_login_sessions
set status=case when status in ('pending','approved') then 'expired' else status end,
    access_token=null, refresh_token=null
where browser_binding_hash is null and (status in ('pending','approved') or access_token is not null or refresh_token is not null);
alter table public.web_qr_login_sessions
  add constraint web_qr_no_bearer_credentials check(access_token is null and refresh_token is null);
create or replace function public.halapp_qr_start_v2(p_token_hash text,p_binding_hash text,p_code text,p_ip_hash text,p_browser text,p_os text)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
  if p_token_hash !~ '^[0-9a-f]{64}$' or p_binding_hash !~ '^[0-9a-f]{64}$' or p_ip_hash !~ '^[0-9a-f]{64}$' or p_code !~ '^[0-9]{6}$' then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended(p_ip_hash,0));
  if (select count(*) from public.web_qr_login_sessions where ip_hash=p_ip_hash and created_at > now()-interval '1 minute') >= 12 then return false; end if;
  insert into public.web_qr_login_sessions(token,browser_binding_hash,challenge_code,ip_hash,status,expires_at,browser,os,device_label)
  values(p_token_hash,p_binding_hash,p_code,p_ip_hash,'pending',now()+interval '120 seconds',left(p_browser,64),left(p_os,64),'HalApp Web');
  return true;
end $$;
revoke all on function public.halapp_qr_start_v2(text,text,text,text,text,text) from public,anon,authenticated;
grant execute on function public.halapp_qr_start_v2(text,text,text,text,text,text) to service_role;

-- Separate code entry from scanning; serialize guesses and enforce a five-attempt ceiling.
alter table public.web_qr_login_sessions add column if not exists approval_attempts integer not null default 0 check (approval_attempts between 0 and 5);
create or replace function public.halapp_qr_approve_v2(p_token_hash text,p_code text,p_user uuid)
returns text language plpgsql security invoker set search_path='' as $$
declare r public.web_qr_login_sessions%rowtype;
begin
  select * into r from public.web_qr_login_sessions where token=p_token_hash and status='pending' and expires_at>now() and browser_binding_hash is not null and approval_attempts<5 for update;
  if not found then return 'expired'; end if;
  if r.challenge_code is distinct from p_code then
    update public.web_qr_login_sessions set approval_attempts=approval_attempts+1,
      status=case when approval_attempts=4 then 'cancelled' else status end
      where id=r.id;
    return 'wrong_code';
  end if;
  update public.web_qr_login_sessions set status='approved',user_id=p_user,approved_at=now(),device_label='HalApp Mobil' where id=r.id;
  return 'approved';
end $$;
revoke all on function public.halapp_qr_approve_v2(text,text,uuid) from public,anon,authenticated;
grant execute on function public.halapp_qr_approve_v2(text,text,uuid) to service_role;

-- Auth session checks use a private implementation and a server-only wrapper.
create schema if not exists halapp_qr_private;
revoke all on schema halapp_qr_private from public,anon,authenticated;
grant usage on schema halapp_qr_private to service_role;
create or replace function halapp_qr_private.session_active(p_user uuid,p_session uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select exists(select 1 from auth.sessions s where s.id=p_session and s.user_id=p_user and (s.not_after is null or s.not_after>now()));
$$;
revoke all on function halapp_qr_private.session_active(uuid,uuid) from public,anon,authenticated;
grant execute on function halapp_qr_private.session_active(uuid,uuid) to service_role;
create or replace function public.halapp_qr_mobile_session_active(p_user uuid,p_session uuid)
returns boolean language sql stable security invoker set search_path='' as $$
  select halapp_qr_private.session_active(p_user,p_session);
$$;
revoke all on function public.halapp_qr_mobile_session_active(uuid,uuid) from public,anon,authenticated;
grant execute on function public.halapp_qr_mobile_session_active(uuid,uuid) to service_role;

-- Revocation invalidates the separate web refresh session. Existing JWTs expire normally;
-- the web guard additionally checks revocation at short intervals.
create or replace function halapp_qr_private.invalidate_web_auth_session()
returns trigger language plpgsql security definer set search_path='' as $$
begin
  if new.status='revoked' and old.status is distinct from new.status and new.auth_session_id is not null then
    delete from auth.sessions where id=new.auth_session_id and user_id=new.user_id;
  end if;
  return new;
end $$;
revoke all on function halapp_qr_private.invalidate_web_auth_session() from public,anon,authenticated;
drop trigger if exists halapp_qr_revoke_auth on public.web_qr_login_sessions;
create trigger halapp_qr_revoke_auth after update of status on public.web_qr_login_sessions for each row execute function halapp_qr_private.invalidate_web_auth_session();
revoke execute on function public.revoke_web_qr_session(uuid) from public,anon;
revoke execute on function public.revoke_all_other_web_sessions() from public,anon;

-- Existing permissive archive policies OR-ed with ownership policies. Make them restrictive
-- and preserve the current admin ability to manage profiles.
drop policy if exists halapp_create_live_profile on public.profiles;
create policy halapp_create_live_profile on public.profiles as restrictive for insert to authenticated
with check (deleted_at is null and (id=(select auth.uid()) or (select public.is_admin())));
drop policy if exists halapp_protect_archived_profile on public.profiles;
create policy halapp_protect_archived_profile on public.profiles as restrictive for update to authenticated
using ((deleted_at is null and id=(select auth.uid())) or (select public.is_admin()))
with check ((deleted_at is null and id=(select auth.uid())) or (select public.is_admin()));
drop policy if exists halapp_admin_profile_update on public.profiles;
create policy halapp_admin_profile_update on public.profiles for update to authenticated
using ((select public.is_admin())) with check ((select public.is_admin()));
