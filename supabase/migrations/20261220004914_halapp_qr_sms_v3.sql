-- Backward-compatible additions. No credentials or SMS codes are stored.
alter table public.web_qr_login_sessions
  add column if not exists qr_auth_method text check(qr_auth_method in ('email','sms')),
  add column if not exists mobile_session_id uuid,
  add column if not exists sms_requested_at timestamptz,
  add column if not exists sms_sent_at timestamptz,
  add column if not exists sms_phone_binding text,
  add column if not exists sms_attempts integer not null default 0 check(sms_attempts between 0 and 5);
create index if not exists web_qr_sms_rate_idx on public.web_qr_login_sessions(user_id,sms_requested_at desc) where sms_requested_at is not null;

-- Reuse the existing serialized six-digit browser challenge.
create or replace function public.halapp_qr_approve_v3(p_token_hash text,p_code text,p_user uuid,p_session uuid,p_method text)
returns text language plpgsql security invoker set search_path='' as $$
declare result text;
begin
  if p_method is null or p_method not in ('email','sms') or not halapp_qr_private.session_active(p_user,p_session) then return 'expired'; end if;
  result := public.halapp_qr_approve_v2(p_token_hash,p_code,p_user);
  if result='approved' then
    update public.web_qr_login_sessions set qr_auth_method=p_method,mobile_session_id=p_session
    where token=p_token_hash and user_id=p_user and status='approved';
  end if;
  return result;
end $$;
revoke all on function public.halapp_qr_approve_v3(text,text,uuid,uuid,text) from public,anon,authenticated;
grant execute on function public.halapp_qr_approve_v3(text,text,uuid,uuid,text) to service_role;

-- Exactly one send per QR and a separate, serialized account-based limit.
create or replace function public.halapp_qr_sms_claim(p_token_hash text,p_binding_hash text,p_user uuid,p_phone_binding text)
returns text language plpgsql security invoker set search_path='' as $$
declare r public.web_qr_login_sessions%rowtype;
begin
  if p_phone_binding is null or p_phone_binding !~ '^[0-9a-f]{64}$' then return 'expired'; end if;
  perform pg_advisory_xact_lock(hashtextextended('halapp-qr-sms:'||p_user::text,0));
  select * into r from public.web_qr_login_sessions where token=p_token_hash and browser_binding_hash=p_binding_hash
    and user_id=p_user and qr_auth_method='sms' and status='approved' and expires_at>now() for update;
  if not found or not halapp_qr_private.session_active(p_user,r.mobile_session_id) then return 'expired'; end if;
  if r.sms_requested_at is not null then return 'already_requested'; end if;
  if exists(select 1 from public.web_qr_login_sessions where user_id=p_user and sms_requested_at>now()-interval '60 seconds')
     or (select count(*) from public.web_qr_login_sessions where user_id=p_user and sms_requested_at>now()-interval '1 hour')>=5
    then return 'rate_limited'; end if;
  update public.web_qr_login_sessions set sms_requested_at=now(),sms_phone_binding=p_phone_binding,
    expires_at=now()+interval '180 seconds' where id=r.id;
  return 'claimed';
end $$;
revoke all on function public.halapp_qr_sms_claim(text,text,uuid,text) from public,anon,authenticated;
grant execute on function public.halapp_qr_sms_claim(text,text,uuid,text) to service_role;

-- Atomically burn one of five attempts before calling Auth.
create or replace function public.halapp_qr_sms_attempt(p_token_hash text,p_binding_hash text,p_user uuid,p_phone_binding text)
returns integer language plpgsql security invoker set search_path='' as $$
declare n integer;
begin
  update public.web_qr_login_sessions set sms_attempts=sms_attempts+1
  where token=p_token_hash and browser_binding_hash=p_binding_hash and user_id=p_user and qr_auth_method='sms'
    and status='approved' and expires_at>now() and sms_sent_at is not null and sms_phone_binding=p_phone_binding
    and sms_attempts<5 and halapp_qr_private.session_active(p_user,mobile_session_id)
  returning sms_attempts into n;
  return coalesce(n,0);
end $$;
revoke all on function public.halapp_qr_sms_attempt(text,text,uuid,text) from public,anon,authenticated;
grant execute on function public.halapp_qr_sms_attempt(text,text,uuid,text) to service_role;
