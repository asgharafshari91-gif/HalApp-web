set local lock_timeout='3s';
alter table public.listings add column public_no text generated always as
 ('HA-' || upper(substr(encode(sha256(uuid_send(id)), 'hex'),1,14))) stored;
create unique index listings_public_no_idx on public.listings(public_no);
create or replace view public.ha_market_feed with (security_invoker=true) as
select l.id,l.title,l.product_name,l.product_type,l.post_type,l.city,l.district,l.neighborhood,l.unit,
l.price_per_unit,l.price,l.min_price,l.max_price,l.min_quantity,l.quantity,l.expires_at,l.created_at,l.seller_id,
l.media_urls,l.media_types,l.export_ready,l.description,l.market_name,l.cold_chain,l.packaging_type,l.seller_type,l.transport_included,l.verified_seller,
coalesce(b.tier,0) as tier,b.valid_until,l.public_no,l.view_count,l.message_count,l.call_count,l.is_active,l.is_boosted,l.boost_score,l.boost_until,l.deleted_at
from public.listings l left join public.ha_market_badges() b on l.id=b.listing_id
where l.status='active' and l.is_active and l.deleted_at is null and l.archived_at is null
and (l.expires_at is null or l.expires_at >= (now() at time zone 'Europe/Istanbul')::date);

-- Personal deletion. Never remove the counterpart's messages or files.
create function public.ha_hide_chat(p_threads uuid[],p_message bigint default null)
returns void language plpgsql security definer set search_path='' as $$
declare u uuid:=auth.uid();
begin
 if u is null or coalesce(cardinality(p_threads),0) not between 1 and 500 then raise exception 'invalid request'; end if;
 if (select count(*) from public.conversation_participants where user_id=u and conversation_id=any(p_threads) and deleted_at is null)<>cardinality(p_threads) then raise exception 'access denied'; end if;
 if p_message is null then
   update public.conversation_participants set cleared_at=statement_timestamp(), unread_count=0
   where user_id=u and conversation_id=any(p_threads);
 else
   update public.messages set deleted_for=array_append(deleted_for,u)
   where id=p_message and conversation_id=any(p_threads) and not (u=any(deleted_for)) and deleted_at is null;
   if not found then raise exception 'message unavailable'; end if;
 end if;
end $$;
revoke all on function public.ha_hide_chat(uuid[],bigint) from public,anon;
grant execute on function public.ha_hide_chat(uuid[],bigint) to authenticated;

create view public.ha_web_messages with (security_invoker=true) as
 select m.* from public.messages m join public.conversation_participants cp on cp.conversation_id=m.conversation_id
 where cp.user_id=(select auth.uid()) and cp.deleted_at is null and m.deleted_at is null
 and not ((select auth.uid())=any(m.deleted_for)) and (cp.cleared_at is null or m.created_at>cp.cleared_at);
create view public.ha_web_threads with (security_invoker=true) as
 select v.conversation_id,v.viewer_id,v.peer_id,v.pinned,v.archived,v.muted,v.title,v.avatar_url,v.listing_id,v.updated_at,
 v.peer_full_name,v.peer_company_name,v.peer_avatar_url,v.peer_is_online,v.peer_last_seen_at,
 m.id last_message_id,coalesce(m.content,m.body,'') last_body,coalesce(m.type,m.media_type,'text') last_type,
 m.media_url last_media_url,m.created_at last_created_at,
 (select count(*) from public.ha_web_messages z where z.conversation_id=v.conversation_id and z.receiver_id=v.viewer_id and not z.is_read) unread_count,
 exists(select 1 from public.user_blocks b where b.blocker_id=v.viewer_id and b.blocked_id=v.peer_id) blocked
 from public.v_conversations v
 join lateral (select * from public.ha_web_messages a where a.conversation_id=v.conversation_id order by a.created_at desc,a.id desc limit 1) m on true
 where v.viewer_id=(select auth.uid());
revoke all on public.ha_web_messages,public.ha_web_threads from public,anon;
grant select on public.ha_web_messages,public.ha_web_threads to authenticated;
