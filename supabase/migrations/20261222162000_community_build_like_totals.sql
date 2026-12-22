-- Keep public build like totals readable without exposing individual liker identities.
alter table public.community_builds
  add column if not exists likes_count bigint not null default 0;

alter table public.community_builds
  add constraint community_builds_likes_count_nonnegative
  check (likes_count >= 0);

update public.community_builds b
set likes_count = (
  select count(*)::bigint
  from public.community_build_likes l
  where l.build_id = b.id
);

create schema if not exists private;
revoke all on schema private from public, anon, authenticated;

create or replace function private.sync_community_build_likes_count()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    update public.community_builds
    set likes_count = likes_count + 1
    where id = new.build_id;
    return new;
  elsif tg_op = 'DELETE' then
    update public.community_builds
    set likes_count = greatest(likes_count - 1, 0)
    where id = old.build_id;
    return old;
  end if;
  return null;
end;
$$;

revoke all on function private.sync_community_build_likes_count() from public, anon, authenticated;

drop trigger if exists community_build_likes_count_after_change
  on public.community_build_likes;

create trigger community_build_likes_count_after_change
after insert or delete on public.community_build_likes
for each row execute function private.sync_community_build_likes_count();
