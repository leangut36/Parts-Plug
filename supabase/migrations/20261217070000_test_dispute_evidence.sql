-- Private, participant-only evidence attachments for test-mode order disputes.
-- Upload path: <order UUID>/<uploader UUID>/<random filename>.<allowed extension>

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'dispute-evidence',
  'dispute-evidence',
  false,
  10485760,
  array['image/jpeg','image/png','image/webp','application/pdf']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create table if not exists public.test_dispute_evidence (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.test_order_disputes(order_id) on delete cascade,
  uploader_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  object_path text not null unique,
  mime_type text not null check (mime_type in ('image/jpeg','image/png','image/webp','application/pdf')),
  size_bytes bigint not null check (size_bytes between 1 and 10485760),
  created_at timestamptz not null default now(),
  constraint dispute_evidence_path_matches_owner check (
    object_path like order_id::text || '/' || uploader_id::text || '/%'
    and length(object_path) <= 500
  )
);

create index if not exists test_dispute_evidence_order_created_idx
  on public.test_dispute_evidence(order_id, created_at);

alter table public.test_dispute_evidence enable row level security;

create policy dispute_evidence_participants_read
on public.test_dispute_evidence for select to authenticated
using (
  exists (
    select 1
    from public.marketplace_orders o
    where o.id = test_dispute_evidence.order_id
      and o.test_mode
      and auth.uid() in (o.buyer_id, o.seller_id)
  )
);

create policy dispute_evidence_participants_add
on public.test_dispute_evidence for insert to authenticated
with check (
  uploader_id = auth.uid()
  and exists (
    select 1
    from public.test_order_disputes d
    join public.marketplace_orders o on o.id = d.order_id
    where d.order_id = test_dispute_evidence.order_id
      and d.status in ('open','reviewing')
      and o.test_mode
      and auth.uid() in (o.buyer_id, o.seller_id)
  )
  and exists (
    select 1 from storage.objects s
    where s.bucket_id = 'dispute-evidence'
      and s.name = test_dispute_evidence.object_path
  )
);

create policy dispute_evidence_files_participant_read
on storage.objects for select to authenticated
using (
  bucket_id = 'dispute-evidence'
  and exists (
    select 1
    from public.marketplace_orders o
    join public.test_order_disputes d on d.order_id = o.id
    where o.id::text = (storage.foldername(name))[1]
      and o.test_mode
      and auth.uid() in (o.buyer_id, o.seller_id)
  )
);

create policy dispute_evidence_files_participant_upload
on storage.objects for insert to authenticated
with check (
  bucket_id = 'dispute-evidence'
  and (storage.foldername(name))[2] = auth.uid()::text
  and exists (
    select 1
    from public.marketplace_orders o
    join public.test_order_disputes d on d.order_id = o.id
    where o.id::text = (storage.foldername(name))[1]
      and d.status in ('open','reviewing')
      and o.test_mode
      and auth.uid() in (o.buyer_id, o.seller_id)
  )
);

grant select, insert on public.test_dispute_evidence to authenticated;
