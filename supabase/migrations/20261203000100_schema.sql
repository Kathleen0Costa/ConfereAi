create schema if not exists private;
create type public.unit_role as enum ('admin','checker','viewer');
create type public.inventory_status as enum ('draft','active','paused','completed','archived');
create type public.conservation as enum ('GOOD','FAIR','POOR');
create type public.destination as enum ('IN_USE','RECOLLECTION');
create type public.identification as enum ('PLAQUE','BARCODE');

create table public.organizational_units (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  acronym text not null,
  responsible_unit_code text not null unique,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id),
  full_name text not null,
  email text not null,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.unit_memberships (
  id uuid primary key default gen_random_uuid(),
  organizational_unit_id uuid not null references public.organizational_units,
  user_id uuid not null references public.profiles,
  role public.unit_role not null default 'admin',
  active boolean not null default true,
  unique (user_id, organizational_unit_id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.complexes (
  id uuid primary key default gen_random_uuid(),
  organizational_unit_id uuid not null references public.organizational_units,
  name text not null check (btrim(name) <> ''),
  is_default boolean not null default false,
  active boolean not null default true,
  unique (organizational_unit_id,name),
  unique (id,organizational_unit_id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.rooms (
  id uuid primary key default gen_random_uuid(),
  organizational_unit_id uuid not null references public.organizational_units,
  complex_id uuid not null,
  name text not null check (btrim(name) <> ''),
  description text,
  active boolean not null default true,
  foreign key (complex_id,organizational_unit_id) references public.complexes(id,organizational_unit_id),
  unique (complex_id,name),
  unique (id,organizational_unit_id),
  unique (id,complex_id,organizational_unit_id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.employees (
  id uuid primary key default gen_random_uuid(),
  organizational_unit_id uuid not null references public.organizational_units,
  full_name text not null check (btrim(full_name) <> ''),
  department_label text not null,
  room_id uuid,
  active boolean not null default true,
  foreign key (room_id,organizational_unit_id) references public.rooms(id,organizational_unit_id),
  unique (id,organizational_unit_id),
  unique (organizational_unit_id,full_name),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.import_batches (
  id uuid primary key default gen_random_uuid(),
  organizational_unit_id uuid not null references public.organizational_units,
  filename text not null,
  file_hash text not null,
  status text not null default 'completed',
  total_rows integer not null,
  inserted_rows integer not null default 0,
  updated_rows integer not null default 0,
  skipped_rows integer not null default 0,
  invalid_rows integer not null default 0,
  imported_by uuid not null references public.profiles,
  completed_at timestamptz default now(),
  error_details jsonb,
  unique (organizational_unit_id,file_hash),
  unique(id,organizational_unit_id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.assets (
  id uuid primary key default gen_random_uuid(),
  organizational_unit_id uuid not null references public.organizational_units,
  responsible_unit_code text not null,
  asset_number text not null check (btrim(asset_number) <> ''),
  previous_asset_number text,
  description text not null,
  original_conservation_state text,
  acquisition_value numeric(16,2) not null check (acquisition_value >= 0),
  complex_id uuid,
  room_id uuid,
  co_responsible_id uuid,
  foreign key(complex_id,organizational_unit_id) references public.complexes(id,organizational_unit_id),
  foreign key(room_id,complex_id,organizational_unit_id) references public.rooms(id,complex_id,organizational_unit_id),
  foreign key(co_responsible_id,organizational_unit_id) references public.employees(id,organizational_unit_id),
  check(room_id is null or complex_id is not null),
  check(co_responsible_id is null or room_id is not null),
  current_conservation_state public.conservation,
  current_destination public.destination,
  current_identification_type public.identification,
  current_observations text,
  active boolean not null default true,
  last_verified_at timestamptz,
  last_located boolean,
  source_import_id uuid not null,
  source_order integer not null,
  foreign key(source_import_id,organizational_unit_id) references public.import_batches(id,organizational_unit_id),
  unique (organizational_unit_id,asset_number),
  unique(id,organizational_unit_id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.inventory_sessions (
  id uuid primary key default gen_random_uuid(),
  organizational_unit_id uuid not null references public.organizational_units,
  title text not null check (btrim(title) <> ''),
  reference_year integer not null check (reference_year between 1900 and 2200),
  description text,
  starts_at timestamptz not null,
  deadline_at timestamptz not null check (deadline_at >= starts_at),
  completed_at timestamptz,
  status public.inventory_status not null default 'draft',
  created_by uuid not null references public.profiles,
  transition_reason text,
  unique(id,organizational_unit_id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.inventory_session_assets (
  id uuid primary key default gen_random_uuid(),
  organizational_unit_id uuid not null references public.organizational_units,
  inventory_session_id uuid not null,
  asset_id uuid not null,
  asset_number_snapshot text not null,
  previous_asset_number_snapshot text,
  responsible_unit_code_snapshot text not null,
  description_snapshot text not null,
  original_conservation_state_snapshot text,
  acquisition_value_snapshot numeric(16,2) not null,
  source_order integer not null,
  foreign key(inventory_session_id,organizational_unit_id) references public.inventory_sessions(id,organizational_unit_id),
  foreign key(asset_id,organizational_unit_id) references public.assets(id,organizational_unit_id),
  unique(inventory_session_id,asset_id),
  unique(id,inventory_session_id,asset_id,organizational_unit_id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.inventory_checks (
  id uuid primary key default gen_random_uuid(),
  organizational_unit_id uuid not null references public.organizational_units,
  inventory_session_id uuid not null,
  inventory_session_asset_id uuid not null unique,
  asset_id uuid not null,
  located boolean not null,
  conservation_state public.conservation,
  destination public.destination,
  identification_type public.identification,
  requires_reassessment boolean generated always as (destination = 'RECOLLECTION') stored,
  complex_id uuid,
  room_id uuid,
  co_responsible_id uuid,
  foreign key(complex_id,organizational_unit_id) references public.complexes(id,organizational_unit_id),
  foreign key(room_id,complex_id,organizational_unit_id) references public.rooms(id,complex_id,organizational_unit_id),
  foreign key(co_responsible_id,organizational_unit_id) references public.employees(id,organizational_unit_id),
  check(room_id is null or complex_id is not null),
  check(co_responsible_id is null or room_id is not null),
  observations text,
  checked_by uuid not null references public.profiles,
  checked_at timestamptz not null default now(),
  updated_by uuid not null references public.profiles,
  version integer not null default 1,
  foreign key(inventory_session_asset_id,inventory_session_id,asset_id,organizational_unit_id) references public.inventory_session_assets(id,inventory_session_id,asset_id,organizational_unit_id),
  check (complex_id is not null),
  check ((located and conservation_state is not null and destination is not null and identification_type is not null) or (not located and conservation_state is null and destination is null and identification_type is null)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.unlisted_assets (
  id uuid primary key default gen_random_uuid(),
  organizational_unit_id uuid not null references public.organizational_units,
  inventory_session_id uuid,
  found_location text not null check (btrim(found_location) <> ''),
  has_identification boolean not null,
  asset_number text,
  description text not null check (btrim(description) <> ''),
  conservation_state public.conservation not null,
  complex_id uuid,
  room_id uuid,
  co_responsible_id uuid,
  foreign key(complex_id,organizational_unit_id) references public.complexes(id,organizational_unit_id),
  foreign key(room_id,complex_id,organizational_unit_id) references public.rooms(id,complex_id,organizational_unit_id),
  foreign key(co_responsible_id,organizational_unit_id) references public.employees(id,organizational_unit_id),
  check(room_id is null or complex_id is not null),
  check(co_responsible_id is null or room_id is not null),
  observations text,
  status text not null default 'pending' check (status in ('pending','under_review','reconciled','archived')),
  registered_by uuid not null references public.profiles default auth.uid(),
  reconciled_asset_id uuid,
  foreign key(inventory_session_id,organizational_unit_id) references public.inventory_sessions(id,organizational_unit_id),
  foreign key(reconciled_asset_id,organizational_unit_id) references public.assets(id,organizational_unit_id),
  check (complex_id is not null),
  check ((has_identification and asset_number is not null and btrim(asset_number) <> '') or (not has_identification and asset_number is null)),
  check ((status = 'reconciled') = (reconciled_asset_id is not null)),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.asset_history (
  id uuid primary key default gen_random_uuid(),
  organizational_unit_id uuid not null references public.organizational_units,
  asset_id uuid not null,
  event_type text not null,
  previous_data jsonb,
  new_data jsonb,
  inventory_session_id uuid,
  performed_by uuid references public.profiles,
  foreign key(inventory_session_id,organizational_unit_id) references public.inventory_sessions(id,organizational_unit_id),
  foreign key(asset_id,organizational_unit_id) references public.assets(id,organizational_unit_id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.inventory_checklists (
  id uuid primary key default gen_random_uuid(),
  organizational_unit_id uuid not null references public.organizational_units,
  inventory_session_id uuid not null,
  title text not null check (btrim(title) <> ''),
  description text,
  created_by uuid not null references public.profiles default auth.uid(),
  foreign key(inventory_session_id,organizational_unit_id) references public.inventory_sessions(id,organizational_unit_id),
  unique(id,organizational_unit_id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.inventory_checklist_items (
  id uuid primary key default gen_random_uuid(),
  organizational_unit_id uuid not null references public.organizational_units,
  checklist_id uuid not null,
  title text not null check (btrim(title) <> ''),
  description text,
  completed boolean not null default false,
  assigned_user_id uuid,
  due_at timestamptz,
  completed_at timestamptz,
  completed_by uuid references public.profiles,
  position integer not null default 0,
  foreign key(checklist_id,organizational_unit_id) references public.inventory_checklists(id,organizational_unit_id),
  foreign key(assigned_user_id,organizational_unit_id) references public.unit_memberships(user_id,organizational_unit_id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.inventory_reminders (
  id uuid primary key default gen_random_uuid(),
  organizational_unit_id uuid not null references public.organizational_units,
  inventory_session_id uuid not null,
  title text not null check (btrim(title) <> ''),
  description text,
  due_at timestamptz not null,
  assigned_user_id uuid,
  priority text not null default 'normal' check(priority in ('low','normal','high')),
  completed_at timestamptz,
  created_by uuid not null references public.profiles default auth.uid(),
  foreign key(inventory_session_id,organizational_unit_id) references public.inventory_sessions(id,organizational_unit_id),
  foreign key(assigned_user_id,organizational_unit_id) references public.unit_memberships(user_id,organizational_unit_id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.export_logs (
  id uuid primary key default gen_random_uuid(),
  organizational_unit_id uuid not null references public.organizational_units,
  inventory_session_id uuid,
  export_type text not null,
  file_format text not null,
  filename text not null,
  applied_filters jsonb,
  generated_by uuid not null references public.profiles default auth.uid(),
  generated_at timestamptz not null default now(),
  foreign key(inventory_session_id,organizational_unit_id) references public.inventory_sessions(id,organizational_unit_id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  organizational_unit_id uuid not null references public.organizational_units,
  actor_id uuid references public.profiles,
  action text not null,
  entity_type text not null,
  entity_id uuid not null,
  previous_data jsonb,
  new_data jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index one_default_complex on public.complexes(organizational_unit_id) where active and is_default;
create unique index one_active_session on public.inventory_sessions(organizational_unit_id) where status = 'active';
create unique index unique_unlisted_number on public.unlisted_assets(organizational_unit_id,inventory_session_id,asset_number) nulls not distinct where has_identification;
create index assets_previous_number on public.assets(organizational_unit_id,previous_asset_number);
create index assets_location on public.assets(organizational_unit_id,complex_id,room_id,co_responsible_id);
create index snapshot_order on public.inventory_session_assets(inventory_session_id,source_order,id);
create index checks_session on public.inventory_checks(inventory_session_id);
create index asset_history_recent on public.asset_history(asset_id,created_at desc);
create index audit_recent on public.audit_logs(organizational_unit_id,created_at desc);

create function private.is_admin(unit_id uuid) returns boolean language sql stable security definer
set search_path = '' as $$
  select exists (
    select 1 from public.unit_memberships m
    join public.profiles p on p.id = m.user_id
    join public.organizational_units u on u.id = m.organizational_unit_id
    where m.organizational_unit_id = unit_id and m.user_id = (select auth.uid())
      and m.active and p.active and u.active and m.role = 'admin'
  )
$$;

create function private.touch() returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end
$$;

alter table public.organizational_units enable row level security;
revoke all on public.organizational_units from public, anon, authenticated;
grant select on public.organizational_units to authenticated;
create policy read_admin on public.organizational_units for select to authenticated using (private.is_admin(id));
create trigger touch before update on public.organizational_units for each row execute function private.touch();

alter table public.profiles enable row level security;
revoke all on public.profiles from public, anon, authenticated;
grant select on public.profiles to authenticated;
create policy read_admin on public.profiles for select to authenticated using (id = (select auth.uid()) or exists (select 1 from public.unit_memberships m where m.user_id = profiles.id and private.is_admin(m.organizational_unit_id)));
create trigger touch before update on public.profiles for each row execute function private.touch();

alter table public.unit_memberships enable row level security;
revoke all on public.unit_memberships from public, anon, authenticated;
grant select on public.unit_memberships to authenticated;
create policy read_admin on public.unit_memberships for select to authenticated using (private.is_admin(organizational_unit_id));
create trigger touch before update on public.unit_memberships for each row execute function private.touch();

alter table public.complexes enable row level security;
revoke all on public.complexes from public, anon, authenticated;
grant select on public.complexes to authenticated;
create policy read_admin on public.complexes for select to authenticated using (private.is_admin(organizational_unit_id));
create trigger touch before update on public.complexes for each row execute function private.touch();

alter table public.rooms enable row level security;
revoke all on public.rooms from public, anon, authenticated;
grant select on public.rooms to authenticated;
create policy read_admin on public.rooms for select to authenticated using (private.is_admin(organizational_unit_id));
create trigger touch before update on public.rooms for each row execute function private.touch();

alter table public.employees enable row level security;
revoke all on public.employees from public, anon, authenticated;
grant select on public.employees to authenticated;
create policy read_admin on public.employees for select to authenticated using (private.is_admin(organizational_unit_id));
create trigger touch before update on public.employees for each row execute function private.touch();

alter table public.import_batches enable row level security;
revoke all on public.import_batches from public, anon, authenticated;
grant select on public.import_batches to authenticated;
create policy read_admin on public.import_batches for select to authenticated using (private.is_admin(organizational_unit_id));
create trigger touch before update on public.import_batches for each row execute function private.touch();

alter table public.assets enable row level security;
revoke all on public.assets from public, anon, authenticated;
grant select on public.assets to authenticated;
create policy read_admin on public.assets for select to authenticated using (private.is_admin(organizational_unit_id));
create trigger touch before update on public.assets for each row execute function private.touch();

alter table public.inventory_sessions enable row level security;
revoke all on public.inventory_sessions from public, anon, authenticated;
grant select on public.inventory_sessions to authenticated;
create policy read_admin on public.inventory_sessions for select to authenticated using (private.is_admin(organizational_unit_id));
create trigger touch before update on public.inventory_sessions for each row execute function private.touch();

alter table public.inventory_session_assets enable row level security;
revoke all on public.inventory_session_assets from public, anon, authenticated;
grant select on public.inventory_session_assets to authenticated;
create policy read_admin on public.inventory_session_assets for select to authenticated using (private.is_admin(organizational_unit_id));
create trigger touch before update on public.inventory_session_assets for each row execute function private.touch();

alter table public.inventory_checks enable row level security;
revoke all on public.inventory_checks from public, anon, authenticated;
grant select on public.inventory_checks to authenticated;
create policy read_admin on public.inventory_checks for select to authenticated using (private.is_admin(organizational_unit_id));
create trigger touch before update on public.inventory_checks for each row execute function private.touch();

alter table public.unlisted_assets enable row level security;
revoke all on public.unlisted_assets from public, anon, authenticated;
grant select on public.unlisted_assets to authenticated;
create policy read_admin on public.unlisted_assets for select to authenticated using (private.is_admin(organizational_unit_id));
create trigger touch before update on public.unlisted_assets for each row execute function private.touch();

alter table public.asset_history enable row level security;
revoke all on public.asset_history from public, anon, authenticated;
grant select on public.asset_history to authenticated;
create policy read_admin on public.asset_history for select to authenticated using (private.is_admin(organizational_unit_id));
create trigger touch before update on public.asset_history for each row execute function private.touch();

alter table public.inventory_checklists enable row level security;
revoke all on public.inventory_checklists from public, anon, authenticated;
grant select on public.inventory_checklists to authenticated;
create policy read_admin on public.inventory_checklists for select to authenticated using (private.is_admin(organizational_unit_id));
create trigger touch before update on public.inventory_checklists for each row execute function private.touch();

alter table public.inventory_checklist_items enable row level security;
revoke all on public.inventory_checklist_items from public, anon, authenticated;
grant select on public.inventory_checklist_items to authenticated;
create policy read_admin on public.inventory_checklist_items for select to authenticated using (private.is_admin(organizational_unit_id));
create trigger touch before update on public.inventory_checklist_items for each row execute function private.touch();

alter table public.inventory_reminders enable row level security;
revoke all on public.inventory_reminders from public, anon, authenticated;
grant select on public.inventory_reminders to authenticated;
create policy read_admin on public.inventory_reminders for select to authenticated using (private.is_admin(organizational_unit_id));
create trigger touch before update on public.inventory_reminders for each row execute function private.touch();

alter table public.export_logs enable row level security;
revoke all on public.export_logs from public, anon, authenticated;
grant select on public.export_logs to authenticated;
create policy read_admin on public.export_logs for select to authenticated using (private.is_admin(organizational_unit_id));
create trigger touch before update on public.export_logs for each row execute function private.touch();

alter table public.audit_logs enable row level security;
revoke all on public.audit_logs from public, anon, authenticated;
grant select on public.audit_logs to authenticated;
create policy read_admin on public.audit_logs for select to authenticated using (private.is_admin(organizational_unit_id));
create trigger touch before update on public.audit_logs for each row execute function private.touch();

create policy insert_admin on public.complexes for insert to authenticated with check (private.is_admin(organizational_unit_id));
create policy update_admin on public.complexes for update to authenticated using (private.is_admin(organizational_unit_id)) with check (private.is_admin(organizational_unit_id));
create policy insert_admin on public.rooms for insert to authenticated with check (private.is_admin(organizational_unit_id));
create policy update_admin on public.rooms for update to authenticated using (private.is_admin(organizational_unit_id)) with check (private.is_admin(organizational_unit_id));
create policy insert_admin on public.employees for insert to authenticated with check (private.is_admin(organizational_unit_id));
create policy update_admin on public.employees for update to authenticated using (private.is_admin(organizational_unit_id)) with check (private.is_admin(organizational_unit_id));
create policy insert_admin on public.unlisted_assets for insert to authenticated with check (private.is_admin(organizational_unit_id));
create policy update_admin on public.unlisted_assets for update to authenticated using (private.is_admin(organizational_unit_id)) with check (private.is_admin(organizational_unit_id));
create policy insert_admin on public.inventory_checklists for insert to authenticated with check (private.is_admin(organizational_unit_id));
create policy update_admin on public.inventory_checklists for update to authenticated using (private.is_admin(organizational_unit_id)) with check (private.is_admin(organizational_unit_id));
create policy insert_admin on public.inventory_checklist_items for insert to authenticated with check (private.is_admin(organizational_unit_id));
create policy update_admin on public.inventory_checklist_items for update to authenticated using (private.is_admin(organizational_unit_id)) with check (private.is_admin(organizational_unit_id));
create policy insert_admin on public.inventory_reminders for insert to authenticated with check (private.is_admin(organizational_unit_id));
create policy update_admin on public.inventory_reminders for update to authenticated using (private.is_admin(organizational_unit_id)) with check (private.is_admin(organizational_unit_id));

grant insert(organizational_unit_id,name,is_default,active), update(name,is_default,active) on public.complexes to authenticated;
grant insert(organizational_unit_id,complex_id,name,description,active), update(name,description,active) on public.rooms to authenticated;
grant insert(organizational_unit_id,full_name,department_label,room_id,active), update(full_name,department_label,room_id,active) on public.employees to authenticated;
grant insert(organizational_unit_id,inventory_session_id,found_location,has_identification,asset_number,description,conservation_state,complex_id,room_id,co_responsible_id,observations),
  update(found_location,has_identification,asset_number,description,conservation_state,complex_id,room_id,co_responsible_id,observations,status,reconciled_asset_id) on public.unlisted_assets to authenticated;
grant insert(organizational_unit_id,inventory_session_id,title,description), update(title,description) on public.inventory_checklists to authenticated;
grant insert(organizational_unit_id,checklist_id,title,description,assigned_user_id,due_at,position), update(title,description,completed,assigned_user_id,due_at,position) on public.inventory_checklist_items to authenticated;
grant insert(organizational_unit_id,inventory_session_id,title,description,due_at,assigned_user_id,priority), update(title,description,due_at,assigned_user_id,priority,completed_at) on public.inventory_reminders to authenticated;

create function private.location_guard() returns trigger language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if row(new.complex_id,new.room_id,new.co_responsible_id) is not distinct from row(old.complex_id,old.room_id,old.co_responsible_id) and tg_table_name <> 'inventory_checks' then
      return new;
    end if;
  end if;
  if new.complex_id is not null then
    perform 1 from public.complexes where id = new.complex_id and active for share;
    if not found then raise exception 'Complexo indisponível'; end if;
  end if;
  if new.room_id is not null then
    perform 1 from public.rooms where id = new.room_id and active for share;
    if not found then raise exception 'Sala indisponível'; end if;
  end if;
  if new.co_responsible_id is not null then
    perform 1 from public.employees where id = new.co_responsible_id and room_id = new.room_id and active for share;
    if not found then raise exception 'Corresponsável incompatível com a sala'; end if;
  end if;
  return new;
end
$$;

create trigger location_guard before insert or update on public.assets for each row execute function private.location_guard();
create trigger location_guard before insert or update on public.inventory_checks for each row execute function private.location_guard();
create trigger location_guard before insert or update on public.unlisted_assets for each row execute function private.location_guard();

create function private.audit() returns trigger language plpgsql security definer set search_path = '' as $$
declare
  before_data jsonb;
begin
  if tg_op = 'UPDATE' then before_data := to_jsonb(old); end if;
  insert into public.audit_logs(organizational_unit_id,actor_id,action,entity_type,entity_id,previous_data,new_data)
  values(new.organizational_unit_id,auth.uid(),tg_op,tg_table_name,new.id,before_data,to_jsonb(new));
  return new;
end
$$;

create trigger audit after insert or update on public.unit_memberships for each row execute function private.audit();
create trigger audit after insert or update on public.complexes for each row execute function private.audit();
create trigger audit after insert or update on public.rooms for each row execute function private.audit();
create trigger audit after insert or update on public.employees for each row execute function private.audit();
create trigger audit after insert or update on public.inventory_sessions for each row execute function private.audit();
create trigger audit after insert or update on public.inventory_checks for each row execute function private.audit();
create trigger audit after insert or update on public.unlisted_assets for each row execute function private.audit();
create trigger audit after insert or update on public.import_batches for each row execute function private.audit();
create trigger audit after insert or update on public.inventory_checklists for each row execute function private.audit();
create trigger audit after insert or update on public.inventory_checklist_items for each row execute function private.audit();
create trigger audit after insert or update on public.inventory_reminders for each row execute function private.audit();
create trigger audit after insert or update on public.export_logs for each row execute function private.audit();

insert into public.organizational_units(name,acronym,responsible_unit_code) values ('1ª Unidade Regional – Belo Horizonte','1ª URG','2301701') on conflict do nothing;

insert into public.complexes(organizational_unit_id,name,is_default)
select u.id,c.name,c.is_default from public.organizational_units u
cross join (values ('1ª URG',true),('Portaria',false),('Fiscalização',false)) c(name,is_default)
where u.responsible_unit_code = '2301701' on conflict do nothing;

insert into public.rooms(organizational_unit_id,complex_id,name)
select c.organizational_unit_id,c.id,r.name from public.complexes c
join public.organizational_units u on u.id = c.organizational_unit_id
join (values ('1ª URG','NAF'),('1ª URG','NT'),('1ª URG','Oficina'),('1ª URG','Quarto MGS'),
  ('1ª URG','Switch'),('1ª URG','Arquivo'),('1ª URG','Almoxarifado'),('1ª URG','Corredor NAF/NT'),
  ('Portaria','Guarita'),('Portaria','Sala do Ponto MGS'),('Portaria','Posto de Gasolina')) r(complex,name) on r.complex = c.name
where u.responsible_unit_code = '2301701' on conflict do nothing;
