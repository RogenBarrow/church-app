-- ============================================================
-- Phase 4: Events + RSVP
--   everyone logged in reads events, pastors write them,
--   each member manages only their OWN RSVP.
-- ============================================================

create type public.rsvp_status as enum ('going', 'maybe', 'not_going');

create table public.events (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  description text,
  location    text,
  starts_at   timestamptz not null,
  created_by  uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at  timestamptz not null default now()
);

create index events_starts_at_idx on public.events (starts_at);
create index events_created_by_idx on public.events (created_by);

-- One RSVP per person per event: the composite primary key enforces it,
-- and it's what upsert uses to decide "insert or update"
create table public.event_rsvps (
  event_id   uuid not null references public.events (id) on delete cascade,
  profile_id uuid not null default auth.uid()
             references public.profiles (id) on delete cascade,
  status     public.rsvp_status not null,
  guests     int not null default 0,
  created_at timestamptz not null default now(),
  primary key (event_id, profile_id),

  constraint event_rsvps_guests_range check (guests between 0 and 20)
);

create index event_rsvps_profile_id_idx on public.event_rsvps (profile_id);

alter table public.events enable row level security;
alter table public.event_rsvps enable row level security;


-- Events
create policy "Logged-in users read events"
  on public.events for select to authenticated
  using (true);

create policy "Pastors create events"
  on public.events for insert to authenticated
  with check ((select public.is_pastor()));

create policy "Pastors update events"
  on public.events for update to authenticated
  using ((select public.is_pastor()))
  with check ((select public.is_pastor()));

create policy "Pastors delete events"
  on public.events for delete to authenticated
  using ((select public.is_pastor()));


-- RSVPs: your own; pastors read all (the attendee list)
create policy "Read own RSVPs, pastors read all"
  on public.event_rsvps for select to authenticated
  using (profile_id = (select auth.uid()) or (select public.is_pastor()));

create policy "Create own RSVP"
  on public.event_rsvps for insert to authenticated
  with check (profile_id = (select auth.uid()));

create policy "Update own RSVP"
  on public.event_rsvps for update to authenticated
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

create policy "Delete own RSVP"
  on public.event_rsvps for delete to authenticated
  using (profile_id = (select auth.uid()));


-- Counts per event. Members can't read other people's RSVPs, but everyone
-- may know HOW MANY are coming: a security definer function gives out the
-- totals without giving out the rows. "going" includes guests.
create function public.event_rsvp_counts()
returns table (event_id uuid, going int, maybe int, not_going int)
language sql
stable
security definer
set search_path = ''
as $$
  select r.event_id,
         coalesce(sum(1 + r.guests) filter (where r.status = 'going'), 0)::int,
         (count(*) filter (where r.status = 'maybe'))::int,
         (count(*) filter (where r.status = 'not_going'))::int
  from public.event_rsvps r
  where (select auth.uid()) is not null
  group by r.event_id;
$$;

revoke execute on function public.event_rsvp_counts() from public, anon;
