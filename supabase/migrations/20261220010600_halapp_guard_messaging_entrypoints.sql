-- Ownership checks for legacy and current messaging entry points.
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles where id=auth.uid() and is_admin is true and is_banned is not true and deleted_at is null and (banned_until is null or banned_until<=now()));
$$;
CREATE OR REPLACE FUNCTION public.get_or_create_listing_conversation(p_listing_id uuid, p_seller_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  v_buyer_id uuid := auth.uid();
  v_conversation_id uuid;
begin
  if v_buyer_id is null then
    raise exception 'login_required';
  end if;

  if not public.is_kyc_approved(v_buyer_id) then
    raise exception 'kyc_required';
  end if;

  if not exists (select 1 from public.listings where id=p_listing_id and seller_id=p_seller_id and deleted_at is null) then
    raise exception 'listing_seller_mismatch';
  end if;
  if v_buyer_id = p_seller_id then
    raise exception 'Kendi ilanına mesaj atamazsın';
  end if;

  select id
  into v_conversation_id
  from public.conversations
  where listing_id = p_listing_id
    and buyer_id = v_buyer_id
    and seller_id = p_seller_id
  limit 1;

  if v_conversation_id is not null then
    return v_conversation_id;
  end if;

  insert into public.conversations (
    listing_id,
    buyer_id,
    seller_id,
    created_at,
    updated_at
  )
  values (
    p_listing_id,
    v_buyer_id,
    p_seller_id,
    now(),
    now()
  )
  returning id into v_conversation_id;

  insert into public.conversation_participants (
    conversation_id,
    user_id
  )
  values
    (v_conversation_id, v_buyer_id),
    (v_conversation_id, p_seller_id)
  on conflict (conversation_id, user_id) do nothing;

  return v_conversation_id;
end;
$function$;
CREATE OR REPLACE FUNCTION public.get_or_create_dm(p_peer_id uuid)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare
  me uuid;
  v_dm_key text;
  v_conversation_id uuid;
begin
  me := auth.uid();

  if me is null then
    raise exception 'auth required';
  end if;

  if p_peer_id is null then
    raise exception 'p_peer_id required';
  end if;

  if me = p_peer_id then
    raise exception 'cannot create dm with self';
  end if;

  v_dm_key := public.make_dm_key(me, p_peer_id);

  select id
    into v_conversation_id
  from public.conversations
  where is_group = false
    and dm_key = v_dm_key
  limit 1;

  if not exists(select 1 from public.profiles where id=p_peer_id and deleted_at is null and is_banned is not true) then raise exception 'invalid_peer'; end if;
  if v_conversation_id is null then
    if public.is_my_kyc_approved() is not true then raise exception 'kyc_required'; end if;
    insert into public.conversations (
      created_at,
      updated_at,
      buyer_id,
      seller_id,
      is_group,
      created_by,
      dm_key
    )
    values (
      now(),
      now(),
      me,
      p_peer_id,
      false,
      me,
      v_dm_key
    )
    returning id into v_conversation_id;
  end if;

  insert into public.conversation_participants (
    conversation_id,
    user_id,
    role_in_chat,
    unread_count,
    last_read_at,
    is_typing,
    typing_at,
    deleted_at
  )
  values (
    v_conversation_id,
    me,
    'buyer',
    0,
    null,
    false,
    null,
    null
  )
  on conflict (conversation_id, user_id) do update
  set role_in_chat = excluded.role_in_chat;

  insert into public.conversation_participants (
    conversation_id,
    user_id,
    role_in_chat,
    unread_count,
    last_read_at,
    is_typing,
    typing_at,
    deleted_at
  )
  values (
    v_conversation_id,
    p_peer_id,
    'seller',
    0,
    null,
    false,
    null,
    null
  )
  on conflict (conversation_id, user_id) do update
  set role_in_chat = excluded.role_in_chat;

  return v_conversation_id;
end;
$function$;

create or replace function public.create_direct_conversation(other_user uuid) returns uuid language sql security definer set search_path='' as $$ select public.get_or_create_dm(other_user); $$;
create or replace function public.create_dm_conversation(p_peer_id uuid) returns uuid language sql security definer set search_path='' as $$ select public.get_or_create_dm(p_peer_id); $$;
create or replace function public.get_or_create_dm_conversation(peer_id uuid) returns uuid language sql security definer set search_path='' as $$ select public.get_or_create_dm(peer_id); $$;
create or replace function public.create_group_conversation(p_title text,p_avatar_url text,p_member_ids uuid[],p_community_id uuid default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); v_conv_id uuid;
begin
 if v_uid is null or public.is_my_kyc_approved() is not true then raise exception 'kyc_required'; end if;
 if length(trim(coalesce(p_title,''))) not between 2 and 120 or coalesce(cardinality(p_member_ids),0) not between 1 and 100 then raise exception 'invalid_group'; end if;
 if p_community_id is not null and not exists(select 1 from public.communities where id=p_community_id and created_by=v_uid) then raise exception 'community_owner_required'; end if;
 if exists(select 1 from unnest(p_member_ids) as m(uid) where uid is not null and not exists(select 1 from public.profiles p where p.id=m.uid and p.deleted_at is null and p.is_banned is not true)) then raise exception 'invalid_member'; end if;
 insert into public.conversations(is_group,title,avatar_url,created_by) values(true,trim(p_title),nullif(trim(p_avatar_url),''),v_uid) returning id into v_conv_id;
 insert into public.conversation_members(conversation_id,user_id,role) values(v_conv_id,v_uid,'admin');
 insert into public.conversation_participants(conversation_id,user_id,role_in_chat) values(v_conv_id,v_uid,'buyer');
 insert into public.conversation_members(conversation_id,user_id,role) select v_conv_id,uid,'member' from unnest(p_member_ids) m(uid) where uid is not null and uid<>v_uid on conflict do nothing;
 insert into public.conversation_participants(conversation_id,user_id,role_in_chat) select v_conv_id,uid,'seller' from unnest(p_member_ids) m(uid) where uid is not null and uid<>v_uid on conflict do nothing;
 if p_community_id is not null then insert into public.community_groups(community_id,conversation_id) values(p_community_id,v_conv_id) on conflict do nothing; end if;
 return v_conv_id;
end; $$;
create or replace function public.create_group_conversation(p_title text,p_avatar_url text,p_member_ids uuid[]) returns uuid language sql security definer set search_path='' as $$ select public.create_group_conversation(p_title,p_avatar_url,p_member_ids,null::uuid); $$;
create or replace function public.send_broadcast(p_broadcast_id uuid,p_type text,p_content text default null,p_media_url text default null,p_caption text default null)
returns uuid language plpgsql security definer set search_path='' as $$
declare v_uid uuid:=auth.uid(); v_send uuid; v_total int:=0; r record; v_conv uuid;
begin
 if v_uid is null or not exists(select 1 from public.broadcasts where id=p_broadcast_id and created_by=v_uid) then raise exception 'broadcast_owner_required'; end if;
 if public.is_my_kyc_approved() is not true then raise exception 'kyc_required'; end if;
 if p_type is distinct from 'text' or p_media_url is not null or length(trim(coalesce(p_content,''))) not between 1 and 10000 then raise exception 'broadcast_text_only'; end if;
 if (select count(*) from (select user_id from public.broadcast_members where broadcast_id=p_broadcast_id union select user_id from public.broadcast_recipients where broadcast_id=p_broadcast_id) b)>100 then raise exception 'broadcast_recipient_limit'; end if;
 insert into public.broadcast_sends(broadcast_id,sender_id,type,content,total,delivered,read) values(p_broadcast_id,v_uid,'text',p_content,0,0,0) returning id into v_send;
 for r in select b.user_id from (select user_id from public.broadcast_members where broadcast_id=p_broadcast_id union select user_id from public.broadcast_recipients where broadcast_id=p_broadcast_id) b join public.profiles p on p.id=b.user_id where p.id<>v_uid and p.deleted_at is null and p.is_banned is not true and not exists(select 1 from public.user_blocks ub where (ub.blocker_id=b.user_id and ub.blocked_id=v_uid) or (ub.blocker_id=v_uid and ub.blocked_id=b.user_id))
 loop
   v_conv:=public.get_or_create_dm(r.user_id);
   if not halapp_security.can_send_to_conversation(v_conv) then continue; end if;
   insert into public.messages(conversation_id,sender_id,type,content,created_at,status) values(v_conv,v_uid,'text',p_content,now(),'sent');
   update public.conversations set updated_at=now() where id=v_conv;
   v_total:=v_total+1;
 end loop;
 update public.broadcast_sends set total=v_total,delivered=v_total where id=v_send;
 return v_send;
end; $$;
create or replace function public.send_broadcast(p_broadcast_id uuid,p_content text) returns void language plpgsql security definer set search_path='' as $$ begin perform public.send_broadcast(p_broadcast_id,'text',p_content,null,null); end; $$;
CREATE OR REPLACE FUNCTION public.create_broadcast(p_title text, p_member_ids uuid[])
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER SET search_path=''
AS $function$
declare
  v_id uuid;
  v_uid uuid := auth.uid();
begin
  if v_uid is null or public.is_my_kyc_approved() is not true then raise exception 'kyc_required'; end if;
  if length(trim(coalesce(p_title,''))) not between 2 and 120 or coalesce(cardinality(p_member_ids),0)>100 then raise exception 'invalid_broadcast'; end if;
  insert into public.broadcasts(title, created_by)
  values (p_title, v_uid)
  returning id into v_id;

  insert into public.broadcast_members(broadcast_id, user_id)
  select v_id, unnest(p_member_ids)
  on conflict do nothing;

  return v_id;
end $function$;

revoke execute on function public.send_message(uuid,text,text,text) from public,anon,authenticated;
revoke execute on function public.create_direct_conversation(uuid),public.create_dm_conversation(uuid),public.get_or_create_dm_conversation(uuid),public.get_or_create_dm(uuid),public.get_or_create_listing_conversation(uuid,uuid),public.create_group_conversation(text,text,uuid[]),public.create_group_conversation(text,text,uuid[],uuid),public.send_broadcast(uuid,text),public.send_broadcast(uuid,text,text,text,text),public.create_broadcast(text,uuid[]) from public,anon;
grant execute on function public.create_direct_conversation(uuid),public.create_dm_conversation(uuid),public.get_or_create_dm_conversation(uuid),public.get_or_create_dm(uuid),public.get_or_create_listing_conversation(uuid,uuid),public.create_group_conversation(text,text,uuid[]),public.create_group_conversation(text,text,uuid[],uuid),public.send_broadcast(uuid,text),public.send_broadcast(uuid,text,text,text,text),public.create_broadcast(text,uuid[]) to authenticated;
-- Stop public legacy chat uploads. Existing objects (if any) remain stored.
update storage.buckets set public=false where id in ('chat_media','chat-audio');
create policy halapp_legacy_chat_owner_read on storage.objects as restrictive for select to authenticated using(bucket_id not in ('chat_media','chat-audio') or owner_id=auth.uid()::text);
create policy halapp_legacy_chat_anon_deny on storage.objects as restrictive for select to anon using(bucket_id not in ('chat_media','chat-audio'));
create policy halapp_legacy_chat_upload_deny on storage.objects as restrictive for insert to authenticated,anon with check(bucket_id not in ('chat_media','chat-audio'));

