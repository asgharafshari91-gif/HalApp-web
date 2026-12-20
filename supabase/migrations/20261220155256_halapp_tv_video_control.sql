begin;
alter table public.tv_chat_settings add column youtube_video_id text check (youtube_video_id is null or youtube_video_id ~ '^[A-Za-z0-9_-]{11}$');
grant select(youtube_video_id) on public.tv_chat_settings to anon,authenticated;
grant update(youtube_video_id) on public.tv_chat_settings to authenticated;
create or replace function halapp_tv_private.audit_tv_video() returns trigger language plpgsql security definer set search_path='' as $$
begin
 if not public.is_admin() then raise exception 'tv_admin_required' using errcode='42501'; end if;
 if old.youtube_video_id is distinct from new.youtube_video_id then
  insert into public.tv_chat_moderation_log(actor_id,action,before_state,after_state) values(auth.uid(),'youtube_video_id',coalesce(old.youtube_video_id,'none'),coalesce(new.youtube_video_id,'none'));
 end if;
 return new;
end; $$;
revoke all on function halapp_tv_private.audit_tv_video() from public,anon,authenticated;
create trigger tv_video_moderation_audit after update of youtube_video_id on public.tv_chat_settings for each row execute function halapp_tv_private.audit_tv_video();
commit;