begin;
create schema if not exists halapp_tv_private;
revoke all on schema halapp_tv_private from public, anon, authenticated;
create table public.tv_chat_settings (
 id smallint primary key check(id=1),
 chat_open boolean not null default true
);
insert into public.tv_chat_settings(id) values(1);
create table public.tv_chat_messages (
 id uuid primary key default gen_random_uuid(),
 author_id uuid not null references auth.users(id) on delete cascade,
 display_name text not null,
 body text not null check (char_length(body) between 1 and 400 and body=btrim(body) and body !~ '[[:cntrl:]]'),
 status text not null default 'pending' check(status in ('pending','published','hidden')),
 created_at timestamptz not null default now()
);
create index tv_chat_messages_status_time_idx on public.tv_chat_messages(status,created_at desc,id desc);
create index tv_chat_messages_author_time_idx on public.tv_chat_messages(author_id,created_at desc);
create table public.tv_chat_moderation_log (
 id bigint generated always as identity primary key,
 actor_id uuid,
 message_id uuid,
 action text not null,
 before_state text not null,
 after_state text not null,
 created_at timestamptz not null default now()
);
create index tv_chat_moderation_time_idx on public.tv_chat_moderation_log(created_at desc);
alter table public.tv_chat_settings enable row level security;
alter table public.tv_chat_messages enable row level security;
alter table public.tv_chat_moderation_log enable row level security;
revoke all on public.tv_chat_settings, public.tv_chat_messages, public.tv_chat_moderation_log from public, anon, authenticated;
grant select(id,chat_open) on public.tv_chat_settings to anon,authenticated;
grant update(chat_open) on public.tv_chat_settings to authenticated;
grant select(id,display_name,body,status,created_at) on public.tv_chat_messages to anon,authenticated;
grant insert(body) on public.tv_chat_messages to authenticated;
grant update(status) on public.tv_chat_messages to authenticated;
grant select(id,message_id,action,before_state,after_state,created_at) on public.tv_chat_moderation_log to authenticated;
create policy tv_settings_read on public.tv_chat_settings for select to anon,authenticated using (true);
create policy tv_settings_admin_update on public.tv_chat_settings for update to authenticated using ((select public.is_admin())) with check ((select public.is_admin()));
create policy tv_public_messages on public.tv_chat_messages for select to anon,authenticated using(status='published');
create policy tv_member_own_pending on public.tv_chat_messages for select to authenticated using(author_id=(select auth.uid()) and status='pending');
create policy tv_admin_messages on public.tv_chat_messages for select to authenticated using((select public.is_admin()));
create policy tv_member_insert on public.tv_chat_messages for insert to authenticated with check(author_id=(select auth.uid()) and status='pending');
create policy tv_admin_update on public.tv_chat_messages for update to authenticated using((select public.is_admin())) with check((select public.is_admin()));
create policy tv_admin_audit_read on public.tv_chat_moderation_log for select to authenticated using((select public.is_admin()));

create function halapp_tv_private.prepare_chat_message() returns trigger
language plpgsql security definer set search_path='' as $$
declare uid uuid := auth.uid(); n integer;
begin
 if uid is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'tv_auth_required' using errcode='42501'; end if;
 if not exists(select 1 from public.profiles p where p.id=uid and p.deleted_at is null and p.is_banned is not true and (p.banned_until is null or p.banned_until <= now())) then raise exception 'tv_account_unavailable' using errcode='42501'; end if;
 perform 1 from public.tv_chat_settings where id=1 and chat_open for share;
 if not found then raise exception 'tv_chat_closed' using errcode='42501'; end if;
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended('halapp-tv-chat:'||uid::text,0));
 if exists(select 1 from public.tv_chat_messages where author_id=uid and created_at>now()-interval '8 seconds') then raise exception 'tv_slow_mode' using errcode='P0001'; end if;
 select count(*) into n from public.tv_chat_messages where author_id=uid and created_at>now()-interval '1 hour';
 if n>=40 then raise exception 'tv_hourly_limit' using errcode='P0001'; end if;
 new.id:=pg_catalog.gen_random_uuid();
 new.author_id:=uid;
 new.display_name:='Viewer-'||upper(substr(md5('halapp-tv:'||uid::text),1,8));
 new.body:=btrim(new.body);
 new.created_at:=now();
 new.status:='pending';
 return new;
end; $$;
revoke all on function halapp_tv_private.prepare_chat_message() from public,anon,authenticated;
create trigger tv_prepare_chat_message before insert on public.tv_chat_messages for each row execute function halapp_tv_private.prepare_chat_message();

create function halapp_tv_private.audit_chat_moderation() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if not public.is_admin() then raise exception 'tv_admin_required' using errcode='42501'; end if;
 if tg_table_name='tv_chat_messages' then
  if old.status is distinct from new.status then
   insert into public.tv_chat_moderation_log(actor_id,message_id,action,before_state,after_state) values(auth.uid(),old.id,'message_status',old.status,new.status);
  end if;
 elsif tg_table_name='tv_chat_settings' then
  if old.chat_open is distinct from new.chat_open then
   insert into public.tv_chat_moderation_log(actor_id,action,before_state,after_state) values(auth.uid(),'chat_open',old.chat_open::text,new.chat_open::text);
  end if;
 end if;
 return new;
end; $$;
revoke all on function halapp_tv_private.audit_chat_moderation() from public,anon,authenticated;
create trigger tv_message_moderation_audit after update of status on public.tv_chat_messages for each row execute function halapp_tv_private.audit_chat_moderation();
create trigger tv_settings_moderation_audit after update of chat_open on public.tv_chat_settings for each row execute function halapp_tv_private.audit_chat_moderation();
commit;