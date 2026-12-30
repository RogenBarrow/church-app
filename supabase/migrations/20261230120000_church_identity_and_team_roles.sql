-- ============================================================
-- What leaders may edit inside the app (design handover, Dec 2026):
--   church_identity  the official texts on the Identidat screen
--   service_times    the fixed times of the week (Identidat + Kalender)
--   team_roles       the serving roles of each department
-- Only adds tables; nothing that exists is changed.
-- ============================================================

-- 1. The texts. There is one church, so this table has exactly ONE row:
--    the primary key can only be `true`, so a second row is impossible.
create table public.church_identity (
  id            boolean primary key default true check (id),
  vision        text not null,
  mission_short text not null,
  mission       text not null,
  core_values   text[] not null default '{}',
  pastors       text not null,
  email         text not null,
  whatsapp      text not null
);

-- 2. The fixed times. weekdays: 0 = Sunday … 6 = Saturday.
create table public.service_times (
  id          uuid primary key default gen_random_uuid(),
  position    int not null default 0,
  name        text not null,
  weekdays    smallint[] not null,
  starts_at   time not null,
  ends_at     time,
  -- show it in the calendar? (office hours would fill every day)
  in_calendar boolean not null default true,
  -- a service with its own program: in the calendar the program of that day
  -- takes its place once there is one
  has_program boolean not null default false,

  constraint service_times_weekdays_valid check (
    cardinality(weekdays) > 0 and weekdays <@ array[0, 1, 2, 3, 4, 5, 6]::smallint[]
  )
);

-- 3. The roles of a department: suggestions when someone adds a position.
--    A position on a program keeps its own role_name, so renaming or
--    removing a role here never changes an existing program.
create table public.team_roles (
  id       uuid primary key default gen_random_uuid(),
  team_id  uuid not null references public.teams (id) on delete cascade,
  name     text not null check (trim(name) <> ''),
  position int not null default 0,
  unique (team_id, name)
);

alter table public.church_identity enable row level security;
alter table public.service_times enable row level security;
alter table public.team_roles enable row level security;


-- 4. Policies. Everyone logged in reads; pastors and department leaders write.
create policy "Logged-in users read the church identity"
  on public.church_identity for select to authenticated using (true);

-- (no insert or delete policy: the one row is made below and stays)
create policy "Pastors and leaders update the church identity"
  on public.church_identity for update to authenticated
  using ((select public.is_pastor()) or (select public.is_any_team_leader()))
  with check ((select public.is_pastor()) or (select public.is_any_team_leader()));

create policy "Logged-in users read service times"
  on public.service_times for select to authenticated using (true);

create policy "Pastors and leaders add service times"
  on public.service_times for insert to authenticated
  with check ((select public.is_pastor()) or (select public.is_any_team_leader()));

create policy "Pastors and leaders update service times"
  on public.service_times for update to authenticated
  using ((select public.is_pastor()) or (select public.is_any_team_leader()))
  with check ((select public.is_pastor()) or (select public.is_any_team_leader()));

create policy "Pastors and leaders delete service times"
  on public.service_times for delete to authenticated
  using ((select public.is_pastor()) or (select public.is_any_team_leader()));

create policy "Logged-in users read team roles"
  on public.team_roles for select to authenticated using (true);

-- A leader only for the department they lead
create policy "Pastors and team leaders add team roles"
  on public.team_roles for insert to authenticated
  with check ((select public.is_pastor()) or public.is_team_leader(team_id));

create policy "Pastors and team leaders update team roles"
  on public.team_roles for update to authenticated
  using ((select public.is_pastor()) or public.is_team_leader(team_id))
  with check ((select public.is_pastor()) or public.is_team_leader(team_id));

create policy "Pastors and team leaders delete team roles"
  on public.team_roles for delete to authenticated
  using ((select public.is_pastor()) or public.is_team_leader(team_id));

grant select, update on public.church_identity to authenticated;
grant select, insert, update, delete on public.service_times, public.team_roles to authenticated;


-- 5. The starting content, from the handover
insert into public.church_identity
  (vision, mission_short, mission, core_values, pastors, email, whatsapp)
values (
  'Transformá hende pa medio di evangelio di Reino di Dios i un relashon profundo ku Spiritu Santu, pa nan por triunfá den tur área di nan bida i empoderá nan pa manifestá e gloria di Dios i avansá e Reino di Dios na tera tantu riba tereno eklesiástiko komo den tur otro área den e mundu.',
  'Transformá i Empoderá hende pa por Manifestá e Reino di Dios.',
  'Nos mishon ta pa guia e persona den un proseso di transformashon i empoder’é pa medio di disipulado intenshonal, bèrdatnan bíbliko i formashon spiritual, pa logra un komunidat guiá pa Spiritu Santu, pa asina e por eksperensiá sanashon interno, kana den su propósito, reflehá e karakter i poder di Hesus i manifestá e Reino di Dios den tur área di influensia aki na tera.',
  array['Amor', 'Honor', 'Ekselensia', 'Fe', 'Unidat di Vishon', 'Unidat den trabou', 'Pashon',
        'Generosidat', 'Desaroyo i kresementu kontinuo', 'Nos testimonio', 'Santidat', 'Gratitut',
        'Direkshon'],
  'Pastornan Rudienne & Shelomi Doran',
  'arisecuracao@gmail.com',
  '+5999 562 7473'
);

insert into public.service_times
  (position, name, weekdays, starts_at, ends_at, in_calendar, has_program)
values
  (1, 'Asamblea di Famia',          '{0}',         '09:30', '12:00', true,  true),
  (2, 'Estudio Bíbliko i Orashon',  '{4}',         '19:00', '21:30', true,  false),
  (3, 'Sirbishi di Hubentut',       '{5}',         '19:30', null,    true,  false),
  (4, 'Orashon di Mainta riba Zoom', '{1,3,5}',    '05:00', '06:00', true,  false),
  (5, 'Orario di Ofisina',          '{1,2,3,4,5}', '09:00', '17:00', false, false);

-- The departments that exist today. (A new department gets its starting
-- roles from the app, see src/lib/departments.js.)
insert into public.team_roles (team_id, name, position)
select t.id, r.name, r.position
from public.teams t
join lateral (
  select * from unnest(
    case
      when t.name ilike '%worship%'
        then array['Lider di adorashon', 'Kantó', 'Gitarista', 'Bajista', 'Tekladista', 'Drummer']
      when t.name ilike '%media%'
        then array['Sonido', 'Proyekshon', 'Livestream', 'Kamera', 'Potret']
      else array[]::text[]
    end
  ) with ordinality as x (name, position)
) r on true;
