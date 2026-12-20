-- Access hardening only: no user rows, messages or files deleted.
-- KYC, receipt and invoice ownership. Existing trusted server roles bypass RLS.
create policy halapp_sensitive_file_read on storage.objects as restrictive for select to anon,authenticated
using (
  case when bucket_id in ('kyc','invoices','payment_receipts','official-invoices') then
    (auth.uid() is not null and (
      owner_id=auth.uid()::text or
      exists(select 1 from public.profiles p where p.id=auth.uid() and p.is_admin is true and p.is_banned is not true and p.deleted_at is null) or
      (bucket_id='official-invoices' and exists(select 1 from public.official_invoice_documents d where d.user_id=auth.uid() and d.file_path=objects.name))
    ))
  else true end
);
create policy halapp_sensitive_file_insert on storage.objects as restrictive for insert to anon,authenticated
with check (
  case when bucket_id='kyc' then auth.uid() is not null and owner_id=auth.uid()::text and split_part(name,'/',1)=auth.uid()::text
       when bucket_id='payment_receipts' then auth.uid() is not null and owner_id=auth.uid()::text
       when bucket_id in ('invoices','official-invoices') then exists(select 1 from public.profiles p where p.id=auth.uid() and p.is_admin is true and p.is_banned is not true and p.deleted_at is null)
       else true end
);
create policy halapp_sensitive_file_update on storage.objects as restrictive for update to anon,authenticated
using (bucket_id not in ('kyc','invoices','payment_receipts','official-invoices') or (auth.uid() is not null and owner_id=auth.uid()::text and bucket_id='kyc'))
with check (bucket_id not in ('kyc','invoices','payment_receipts','official-invoices') or (auth.uid() is not null and owner_id=auth.uid()::text and bucket_id='kyc' and split_part(name,'/',1)=auth.uid()::text));
create policy halapp_kyc_owner_update on storage.objects for update to authenticated
using(bucket_id='kyc' and owner_id=auth.uid()::text)
with check(bucket_id='kyc' and owner_id=auth.uid()::text and split_part(name,'/',1)=auth.uid()::text);
create policy halapp_sensitive_file_delete on storage.objects as restrictive for delete to anon,authenticated
using(bucket_id not in ('kyc','invoices','payment_receipts','official-invoices') or (auth.uid() is not null and (owner_id=auth.uid()::text or exists(select 1 from public.profiles p where p.id=auth.uid() and p.is_admin is true and p.is_banned is not true and p.deleted_at is null))));
-- Fix historical audio policy which accidentally matched ALL buckets.
drop policy if exists "Public read for audio pav09t_0" on storage.objects;
create policy halapp_legacy_audio_read on storage.objects for select to authenticated using(bucket_id='chat-audio' and owner_id=auth.uid()::text);

-- Canonical participants are server-managed; legacy membership cannot be used for arbitrary access.
create policy halapp_legacy_member_scope on public.conversation_members as restrictive for select to anon,authenticated
using(user_id=auth.uid() or halapp_security.is_active_conversation_member(conversation_id));
create policy halapp_legacy_member_no_insert on public.conversation_members as restrictive for insert to anon,authenticated with check(false);
create policy halapp_legacy_member_no_update on public.conversation_members as restrictive for update to anon,authenticated using(false) with check(false);
create policy halapp_legacy_member_no_delete on public.conversation_members as restrictive for delete to anon,authenticated using(false);
create policy halapp_message_active_read on public.messages as restrictive for select to anon,authenticated
using(halapp_security.is_active_conversation_member(conversation_id));
create policy halapp_message_active_update on public.messages as restrictive for update to anon,authenticated
using(halapp_security.is_active_conversation_member(conversation_id)) with check(halapp_security.is_active_conversation_member(conversation_id));
create policy halapp_message_active_delete on public.messages as restrictive for delete to anon,authenticated
using(sender_id=auth.uid() and halapp_security.is_active_conversation_member(conversation_id));
create policy halapp_reaction_member_read on public.message_reactions as restrictive for select to anon,authenticated
using(exists(select 1 from public.messages m where m.id=message_reactions.message_id and halapp_security.is_active_conversation_member(m.conversation_id)));
create policy halapp_reaction_member_insert on public.message_reactions as restrictive for insert to anon,authenticated
with check(user_id=auth.uid() and exists(select 1 from public.messages m where m.id=message_reactions.message_id and halapp_security.is_active_conversation_member(m.conversation_id)));
create policy halapp_reaction_member_update on public.message_reactions as restrictive for update to anon,authenticated
using(user_id=auth.uid() and exists(select 1 from public.messages m where m.id=message_reactions.message_id and halapp_security.is_active_conversation_member(m.conversation_id)))
with check(user_id=auth.uid() and exists(select 1 from public.messages m where m.id=message_reactions.message_id and halapp_security.is_active_conversation_member(m.conversation_id)));
create policy halapp_reaction_member_delete on public.message_reactions as restrictive for delete to anon,authenticated
using(user_id=auth.uid() and exists(select 1 from public.messages m where m.id=message_reactions.message_id and halapp_security.is_active_conversation_member(m.conversation_id)));
create policy halapp_pins_owner_scope on public.conversation_pins as restrictive for all to anon,authenticated
using(user_id=auth.uid() and halapp_security.is_active_conversation_member(conversation_id))
with check(user_id=auth.uid() and halapp_security.is_active_conversation_member(conversation_id) and exists(select 1 from public.messages m where m.id=conversation_pins.message_id and m.conversation_id=conversation_pins.conversation_id));

-- Direct client updates may edit own message text, or update delivery/read and pin state
-- in their actual room. Immutable identity and routing fields stay immutable.
create or replace function halapp_security.guard_message_update()
returns trigger language plpgsql security invoker set search_path='' as $$
declare uid uuid:=auth.uid(); allowed text[]:=array['status','is_read','read_at','delivered_at','pinned_at','pinned_by','updated_at'];
begin
  if current_user not in ('anon','authenticated') then return new; end if;
  if uid is null or not halapp_security.is_active_conversation_member(old.conversation_id) then raise exception 'Not a conversation participant' using errcode='42501'; end if;
  if old.sender_id=uid then allowed:=allowed||array['content','body','caption','media_url','audio_url','thumb_url','edited_at','deleted_at','deleted_by']; end if;
  if (to_jsonb(new)-allowed) is distinct from (to_jsonb(old)-allowed) then raise exception 'Unauthorized message mutation' using errcode='42501'; end if;
  if new.deleted_by is distinct from old.deleted_by and new.deleted_by is distinct from uid then raise exception 'Invalid deletion actor' using errcode='42501'; end if;
  if new.pinned_by is distinct from old.pinned_by and new.pinned_by is not null and new.pinned_by<>uid then raise exception 'Invalid pin actor' using errcode='42501'; end if;
  if old.sender_id=uid and (new.status,new.is_read,new.read_at,new.delivered_at) is distinct from (old.status,old.is_read,old.read_at,old.delivered_at) then raise exception 'Only recipients can mark delivery or read status' using errcode='42501'; end if;
  return new;
end $$;
revoke all on function halapp_security.guard_message_update() from public,anon,authenticated;
drop trigger if exists zz_halapp_guard_message_update on public.messages;
create trigger zz_halapp_guard_message_update before update on public.messages for each row execute function halapp_security.guard_message_update();

-- Older clients still call these exact RPC signatures. Validate the authenticated actor
-- and canonical membership before any SECURITY DEFINER write.
create or replace function public.mark_conversation_delivered(p_conversation_id uuid,p_viewer uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or p_viewer is distinct from auth.uid() or not halapp_security.is_active_conversation_member(p_conversation_id) then raise exception 'Not authorized' using errcode='42501'; end if;
  update public.messages set delivered_at=coalesce(delivered_at,now()) where conversation_id=p_conversation_id and receiver_id=p_viewer and delivered_at is null;
end $$;
create or replace function public.mark_conversation_read(p_conversation_id uuid,p_viewer uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or p_viewer is distinct from auth.uid() or not halapp_security.is_active_conversation_member(p_conversation_id) then raise exception 'Not authorized' using errcode='42501'; end if;
  update public.messages set is_read=true,read_at=coalesce(read_at,now()) where conversation_id=p_conversation_id and receiver_id=p_viewer and is_read=false;
end $$;
create or replace function public.mark_conversation_read(p_conversation_id uuid)
returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or not halapp_security.is_active_conversation_member(p_conversation_id) then raise exception 'Not authorized' using errcode='42501'; end if;
  update public.conversation_participants set unread_count=0,last_read_at=now() where conversation_id=p_conversation_id and user_id=auth.uid();
  update public.messages set is_read=true,read_at=now(),status='read' where conversation_id=p_conversation_id and sender_id<>auth.uid() and deleted_at is null;
end $$;
create or replace function public.set_pinned_message(p_conversation_id uuid,p_user_id uuid,p_message_id bigint)
returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or p_user_id is distinct from auth.uid() or not halapp_security.is_active_conversation_member(p_conversation_id) then raise exception 'Not authorized' using errcode='42501'; end if;
  if p_message_id is null then delete from public.conversation_pins where conversation_id=p_conversation_id and user_id=p_user_id;
  else
    if not exists(select 1 from public.messages m where m.id=p_message_id and m.conversation_id=p_conversation_id and m.deleted_at is null) then raise exception 'Message not in conversation' using errcode='42501'; end if;
    insert into public.conversation_pins(conversation_id,user_id,message_id) values(p_conversation_id,p_user_id,p_message_id) on conflict(conversation_id,user_id) do update set message_id=excluded.message_id,created_at=now();
  end if;
end $$;
create or replace function public.toggle_reaction(p_message_id bigint,p_user_id uuid,p_emoji text)
returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or p_user_id is distinct from auth.uid() or not exists(select 1 from public.messages m where m.id=p_message_id and m.deleted_at is null and halapp_security.is_active_conversation_member(m.conversation_id)) then raise exception 'Not authorized' using errcode='42501'; end if;
  if p_emoji is null or p_emoji not in ('❤️','🔥') then raise exception 'Invalid emoji'; end if;
  if exists(select 1 from public.message_reactions where message_id=p_message_id and user_id=p_user_id) then delete from public.message_reactions where message_id=p_message_id and user_id=p_user_id;
  else insert into public.message_reactions(message_id,user_id,emoji) values(p_message_id,p_user_id,p_emoji) on conflict(message_id,user_id) do update set emoji=excluded.emoji,created_at=now(); end if;
end $$;
create or replace function public.toggle_pin_message(p_message_id integer,p_user_id uuid,p_pin boolean)
returns void language plpgsql security definer set search_path='' as $$
begin
  if auth.uid() is null or p_user_id is distinct from auth.uid() or not exists(select 1 from public.messages m where m.id=p_message_id and m.deleted_at is null and halapp_security.is_active_conversation_member(m.conversation_id)) then raise exception 'Not authorized' using errcode='42501'; end if;
  update public.messages set pinned_at=case when p_pin then now() else null end,pinned_by=case when p_pin then p_user_id else null end where id=p_message_id;
end $$;
revoke execute on function public.mark_conversation_delivered(uuid,uuid),public.mark_conversation_read(uuid,uuid),public.mark_conversation_read(uuid),public.set_pinned_message(uuid,uuid,bigint),public.toggle_reaction(bigint,uuid,text),public.toggle_pin_message(integer,uuid,boolean) from public,anon;
grant execute on function public.mark_conversation_delivered(uuid,uuid),public.mark_conversation_read(uuid,uuid),public.mark_conversation_read(uuid),public.set_pinned_message(uuid,uuid,bigint),public.toggle_reaction(bigint,uuid,text),public.toggle_pin_message(integer,uuid,boolean) to authenticated;
-- Jobs with no user purpose must not be callable via the Data API.
revoke execute on function public.notify_expiring_listings(),public.notify_expiring_premium(),public.expire_old_subscriptions(),public.expire_user_packages(),public.sync_expired_user_packages(),public.clear_stale_typing() from public,anon,authenticated;
grant execute on function public.notify_expiring_listings(),public.notify_expiring_premium(),public.expire_old_subscriptions(),public.expire_user_packages(),public.sync_expired_user_packages(),public.clear_stale_typing() to service_role;
-- Phone discovery is not an anonymous directory.
revoke execute on function public.lookup_profile_by_phone(text) from public,anon;
grant execute on function public.lookup_profile_by_phone(text) to authenticated;
