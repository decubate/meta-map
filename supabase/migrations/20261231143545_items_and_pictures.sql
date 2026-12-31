-- Everything a person has saved: cards, progress, region progress, settings. val is null once a row is deleted, so
-- that the deletion reaches their other devices.
create table public.items (
  user_id uuid not null default auth.uid() references auth.users on delete cascade,
  kind text not null check (kind in ('card', 'prog', 'reg', 'meta')),
  id text not null check (length(id) between 1 and 200),
  val jsonb check (pg_column_size(val) < 200000),
  at timestamptz not null default clock_timestamp(),
  primary key (user_id, kind, id)
);
create index items_changed on public.items (user_id, at);

-- the server's clock decides when a row changed, never the phone's
create function public.items_stamp() returns trigger language plpgsql set search_path = '' as $$
begin new.at := clock_timestamp(); return new; end $$;
create trigger items_stamp before insert or update on public.items for each row execute function public.items_stamp();

alter table public.items enable row level security;
revoke all on public.items from anon, authenticated;
grant select, insert, update, delete on public.items to authenticated;
create policy "own rows" on public.items for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('pics', 'pics', false, 5000000, array['image/png','image/jpeg','image/webp','image/gif','image/svg+xml','image/avif','image/bmp']);
create policy "own pictures" on storage.objects for all to authenticated
  using (bucket_id = 'pics' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'pics' and (storage.foldername(name))[1] = (select auth.uid())::text);
