create table if not exists public.expo_push_tokens (
  user_id uuid not null references auth.users(id) on delete cascade,
  expo_push_token text not null check (length(expo_push_token) between 20 and 255),
  platform text not null check (platform in ('ios','android')),
  device_name text not null default '' check (length(device_name) <= 120),
  updated_at timestamptz not null default now(),
  primary key (user_id, expo_push_token)
);
alter table public.expo_push_tokens enable row level security;
drop policy if exists "Users manage own Expo push tokens" on public.expo_push_tokens;
create policy "Users manage own Expo push tokens" on public.expo_push_tokens
  for all to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
create index if not exists expo_push_tokens_user_updated_idx
  on public.expo_push_tokens (user_id, updated_at desc);
