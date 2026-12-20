create table if not exists public.community_resources (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('event','job','education','business','help')),
  title text not null check (char_length(btrim(title)) between 4 and 120),
  description text not null check (char_length(btrim(description)) between 20 and 2500),
  city text not null default '' check (char_length(city) <= 120),
  location_text text not null default '' check (char_length(location_text) <= 240),
  organization text not null default '' check (char_length(organization) <= 160),
  external_url text not null default '' check (char_length(external_url) <= 500),
  starts_at timestamptz,
  expires_at timestamptz,
  status text not null default 'pending' check (status in ('pending','published','rejected','closed')),
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint community_resources_external_url_valid check (external_url = '' or external_url ~* '^https?://')
);

create index if not exists community_resources_public_feed_idx
  on public.community_resources (kind, created_at desc)
  where status = 'published';
create index if not exists community_resources_owner_idx
  on public.community_resources (user_id, created_at desc);

alter table public.community_resources enable row level security;

drop policy if exists "community resources visible to owner or community" on public.community_resources;
create policy "community resources visible to owner or community"
  on public.community_resources for select to authenticated
  using (
    status = 'published'
    or user_id = (select auth.uid())
    or exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.is_admin = true
    )
  );

drop policy if exists "members submit own community resources" on public.community_resources;
create policy "members submit own community resources"
  on public.community_resources for insert to authenticated
  with check (user_id = (select auth.uid()) and status = 'pending');

drop policy if exists "owners edit pending community resources" on public.community_resources;
create policy "owners edit pending community resources"
  on public.community_resources for update to authenticated
  using (user_id = (select auth.uid()) and status = 'pending')
  with check (user_id = (select auth.uid()) and status = 'pending');

drop policy if exists "admins moderate community resources" on public.community_resources;
create policy "admins moderate community resources"
  on public.community_resources for update to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.is_admin = true
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = (select auth.uid()) and p.is_admin = true
    )
  );

drop policy if exists "owners delete pending community resources" on public.community_resources;
create policy "owners delete pending community resources"
  on public.community_resources for delete to authenticated
  using (user_id = (select auth.uid()) and status = 'pending');

revoke all on public.community_resources from anon;
grant select, insert, delete on public.community_resources to authenticated;
revoke update on public.community_resources from authenticated;
grant update (kind, title, description, city, location_text, organization, external_url, starts_at, expires_at)
  on public.community_resources to authenticated;
grant update (status, reviewed_by, reviewed_at, updated_at)
  on public.community_resources to authenticated;
