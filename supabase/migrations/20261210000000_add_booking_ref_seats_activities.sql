-- Sync missing columns, delete policy, and user_activities table with the frontend app
alter table public.bookings add column if not exists booking_ref text;
create unique index if not exists bookings_booking_ref_key on public.bookings(booking_ref);

drop policy if exists "bookings: members delete own" on public.bookings;
create policy "bookings: members delete own"
  on public.bookings for delete to authenticated
  using (user_id = auth.uid() or public.is_admin());

alter table public.restaurant_profile add column if not exists total_seats integer not null default 60;

create table if not exists public.user_activities (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete set null,
  user_email text not null default 'Guest',
  type text not null default 'event',
  action text not null,
  detail text not null default '',
  path text not null default '/',
  created_at timestamptz not null default now()
);

create index if not exists user_activities_created_idx on public.user_activities(created_at desc);
alter table public.user_activities enable row level security;

drop policy if exists "user_activities: public insert" on public.user_activities;
create policy "user_activities: public insert"
  on public.user_activities for insert
  with check (true);

drop policy if exists "user_activities: admin read" on public.user_activities;
create policy "user_activities: admin read"
  on public.user_activities for select to authenticated
  using (public.is_admin());

drop policy if exists "orders: admins update" on public.orders;
create policy "orders: admins update"
  on public.orders for update to authenticated
  using (public.is_admin());

drop policy if exists "bookings: members update own" on public.bookings;
create policy "bookings: members update own"
  on public.bookings for update to authenticated
  using (user_id = auth.uid() or public.is_admin());
