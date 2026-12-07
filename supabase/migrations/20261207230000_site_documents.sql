-- Treści panelu, lista oczekujących i licznik odwiedzin.
-- Na Vercel dysk serwera nie pamięta plików JSON między wywołaniami.

create table if not exists public.app_documents (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now(),
  constraint app_documents_key_format check (key ~ '^[a-z0-9-]{1,40}$')
);

alter table public.app_documents enable row level security;
revoke all on public.app_documents from public, anon, authenticated;
grant select, insert, update, delete on public.app_documents to service_role;

create table if not exists public.analytics_events (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  type text not null check (type in ('view', 'click', 'book')),
  path text not null,
  label text,
  visitor text
);

create index if not exists idx_analytics_events_at on public.analytics_events (at desc);

alter table public.analytics_events enable row level security;
revoke all on public.analytics_events from public, anon, authenticated;
grant select, insert, delete on public.analytics_events to service_role;

insert into storage.buckets (id, name, public)
values ('salon-library', 'salon-library', true)
on conflict (id) do update set public = true;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'storage'
      and tablename = 'objects'
      and policyname = 'Public read salon library'
  ) then
    create policy "Public read salon library"
      on storage.objects
      for select
      to public
      using (bucket_id = 'salon-library');
  end if;
end $$;
