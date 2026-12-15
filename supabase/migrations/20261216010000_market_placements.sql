-- Public display metadata only. No order, profile or payment details.
create function public.ha_market_badges()
returns table(listing_id uuid, tier int, valid_until timestamptz)
language sql stable security definer set search_path = '' as $$
 with paid as (
   select p.user_id,o.listing_id,p.product_code,p.expires_at
   from public.user_packages p
   join public.payment_orders o on o.id=p.payment_order_id and o.user_id=p.user_id
     and o.product_code=p.product_code
   where o.status='approved' and o.approved_at is not null and o.deleted_at is null
     and p.status='active' and p.started_at<=now() and p.expires_at>now()
     and p.product_code in ('boost_24h','boost_3d','featured_7d','vitrin_7d','vitrin_plus_monthly','premium_monthly')
 ), eligible as (
   select l.id, case when p.product_code='vitrin_plus_monthly' then 4
    when p.product_code in ('featured_7d','vitrin_7d') then 3
    when p.product_code='premium_monthly' then 1 else 2 end as rank_no,p.expires_at
   from paid p join public.listings l on l.seller_id=p.user_id
   and (l.id=p.listing_id or (p.listing_id is null and p.product_code in ('premium_monthly','vitrin_plus_monthly')))
   where l.status='active' and l.is_active and l.deleted_at is null and l.archived_at is null
   and (l.expires_at is null or l.expires_at >= (now() at time zone 'Europe/Istanbul')::date)
 )
 select distinct on (id) id,rank_no,expires_at from eligible order by id,rank_no desc,expires_at desc
$$;
revoke all on function public.ha_market_badges() from public;
grant execute on function public.ha_market_badges() to anon, authenticated;
create view public.ha_market_feed with (security_invoker=true) as
select l.id,l.title,l.product_name,l.product_type,l.post_type,l.city,l.district,l.neighborhood,l.unit,
l.price_per_unit,l.price,l.min_price,l.max_price,l.min_quantity,l.quantity,l.expires_at,l.created_at,l.seller_id,
l.media_urls,l.media_types,l.export_ready,l.description,l.market_name,l.cold_chain,l.packaging_type,l.seller_type,l.transport_included,l.verified_seller,
coalesce(b.tier,0) as tier,b.valid_until
from public.listings l left join public.ha_market_badges() b on l.id=b.listing_id
where l.status='active' and l.is_active and l.deleted_at is null and l.archived_at is null
and (l.expires_at is null or l.expires_at >= (now() at time zone 'Europe/Istanbul')::date);
revoke all on public.ha_market_feed from public,anon,authenticated;
grant select on public.ha_market_feed to anon,authenticated;
