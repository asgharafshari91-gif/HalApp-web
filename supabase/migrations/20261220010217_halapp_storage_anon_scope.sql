alter policy halapp_sensitive_file_read on storage.objects to authenticated;
create policy halapp_sensitive_file_anon_read on storage.objects as restrictive for select to anon
using(bucket_id not in ('kyc','invoices','payment_receipts','official-invoices','halapp-private-chat','chat-audio'));
-- The original SECURITY DEFINER public profile projection intentionally bypasses private
-- profile RLS. Keep it read-only and filter archived/banned profiles.
create or replace view public.profiles_public with (security_barrier=true) as
select id,full_name,company_name,avatar_url,public_id,city,district,account_type,is_premium,is_online,last_seen_at,created_at,verified,
case when kyc_status='approved'::text then 'approved'::text else null::text end as kyc_status,about
from public.profiles where deleted_at is null and is_banned is not true;

