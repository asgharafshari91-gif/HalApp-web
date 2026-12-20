-- Community membership visibility without recursive RLS.
create or replace function halapp_security.is_community_member(p_community_id uuid) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and (exists(select 1 from public.communities where id=p_community_id and created_by=auth.uid()) or exists(select 1 from public.community_members where community_id=p_community_id and user_id=auth.uid()));
$$;
revoke all on function halapp_security.is_community_member(uuid) from public,anon;
grant execute on function halapp_security.is_community_member(uuid) to authenticated;
alter policy community_members_select_if_member on public.community_members to authenticated using(halapp_security.is_community_member(community_id));
create policy halapp_community_member_role on public.community_members as restrictive for insert to authenticated with check(
 exists(select 1 from public.communities c where c.id=community_id and c.created_by=auth.uid()) or (user_id=auth.uid() and role='member'));
drop policy community_groups_all on public.community_groups;
create policy halapp_community_group_read on public.community_groups for select to authenticated using(halapp_security.is_community_member(community_id));
create policy halapp_community_group_insert_guard on public.community_groups as restrictive for insert to authenticated with check(
 exists(select 1 from public.communities c where c.id=community_id and c.created_by=auth.uid()) and exists(select 1 from public.conversations c where c.id=conversation_id and c.created_by=auth.uid() and c.is_group));
create policy halapp_community_group_update_guard on public.community_groups as restrictive for update to authenticated using(
 exists(select 1 from public.communities c where c.id=community_id and c.created_by=auth.uid()))
 with check(exists(select 1 from public.communities c where c.id=community_id and c.created_by=auth.uid()) and exists(select 1 from public.conversations c where c.id=conversation_id and c.created_by=auth.uid() and c.is_group));
-- Public seller views deliberately project only public data, with active seller/product filters.
create or replace view public.seller_directory_view with (security_barrier=true) as
 select pr.id as seller_id,coalesce(pr.company_name,pr.full_name) as seller_name,pr.city,pr.district,pr.avatar_url,pr.is_premium,
 count(p.id) as product_count,min(p.price) as min_price,max(p.price) as max_price
 from public.profiles pr left join public.products p on p.owner=pr.id and p.is_active is not false
 where pr.role='seller' and pr.deleted_at is null and pr.is_banned is not true
 and (pr.banned_until is null or pr.banned_until<=now())
 group by pr.id,pr.city,pr.district,pr.avatar_url,pr.is_premium;
create or replace view public.seller_storefront_view with (security_barrier=true) as
 select p.id as product_id,p.name as product_name,p.note as product_note,p.price,p.unit,p.quantity,p.city,p.district,p.neighborhood,p.created_at,p.owner as seller_id,pr.full_name,pr.company_name,pr.avatar_url,pr.is_premium
 from public.products p join public.profiles pr on pr.id=p.owner
 where p.is_active is not false and pr.deleted_at is null and pr.is_banned is not true and (pr.banned_until is null or pr.banned_until<=now());

