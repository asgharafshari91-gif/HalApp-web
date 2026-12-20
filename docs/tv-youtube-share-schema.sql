-- REVIEW-ONLY: apply as a tracked migration before enabling Google OAuth.
-- No existing rows, chat policies, or users are altered.
begin;
create table public.tv_chat_youtube_shares (
 message_id uuid primary key references public.tv_chat_messages(id) on delete cascade,
 video_id text not null check (video_id ~ '^[A-Za-z0-9_-]{11}$'),
 state text not null check (state in ('sending','sent','rejected','uncertain')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.tv_chat_youtube_shares enable row level security;
revoke all on table public.tv_chat_youtube_shares from public, anon, authenticated;
grant select,insert,update on table public.tv_chat_youtube_shares to service_role;
commit;
