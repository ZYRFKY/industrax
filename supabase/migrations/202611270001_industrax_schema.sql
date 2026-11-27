-- INDUSTRAX production schema
-- Apply with: supabase db push
-- The browser uses only the Supabase anon key. Service-role operations belong
-- in Edge Functions and the MQTT bridge.

create extension if not exists pgcrypto;

do $$ begin
  create type public.organization_plan as enum ('pilot', 'industrial', 'enterprise');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.organization_mode as enum ('demo', 'live', 'disconnected');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.member_role as enum ('SUPER_ADMIN', 'ORG_ADMIN', 'OPERATOR', 'VIEWER');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.member_status as enum ('active', 'invited', 'suspended');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.device_status as enum ('online', 'offline', 'degraded');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.data_source as enum ('demo', 'hardware');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.gas_status as enum ('safe', 'warning', 'danger', 'unknown');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.alert_status as enum ('new', 'acknowledged', 'resolved');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.alert_severity as enum ('info', 'warning', 'critical');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.incident_status as enum ('open', 'investigating', 'resolved');
exception when duplicate_object then null; end $$;

do $$ begin
  create type public.command_status as enum ('pending', 'sent', 'acknowledged', 'executed', 'failed', 'timed_out', 'cancelled');
exception when duplicate_object then null; end $$;

create table if not exists public.organizations (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 2 and 120),
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  plan public.organization_plan not null default 'pilot',
  mode public.organization_mode not null default 'live',
  settings jsonb not null default jsonb_build_object(
    'defaultWarningAdc', 1800,
    'defaultDangerAdc', 2600,
    'staleAfterSeconds', 180,
    'offlineAfterSeconds', 300,
    'commandTimeoutSeconds', 30,
    'dataRetentionDays', 90,
    'timezone', 'UTC',
    'safetyContactEmail', ''
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null default 'INDUSTRAX user' check (length(trim(full_name)) between 2 and 120),
  email text not null,
  avatar_url text,
  organization_id uuid references public.organizations(id) on delete set null,
  job_title text,
  role public.member_role not null default 'VIEWER',
  email_verified boolean not null default false,
  created_at timestamptz not null default now(),
  last_active_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.organization_members (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  invited_email text,
  role public.member_role not null default 'VIEWER',
  status public.member_status not null default 'active',
  joined_at timestamptz not null default now(),
  last_active_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (organization_id, user_id),
  constraint member_identity check (user_id is not null or invited_email is not null)
);

create table if not exists public.facilities (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 120),
  code text not null check (code ~ '^[A-Za-z0-9-]+$'),
  type text not null check (type in ('production', 'chemical_storage', 'warehouse', 'workshop', 'utility', 'other')),
  location text not null default '',
  description text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, code)
);

create table if not exists public.devices (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  facility_id uuid references public.facilities(id) on delete set null,
  device_id text not null check (device_id ~ '^[A-Za-z0-9_-]{3,64}$'),
  name text not null check (length(trim(name)) between 2 and 120),
  hardware_type text not null default 'ESP32-WROOM-32',
  sensor_type text not null default 'MQ-2',
  location text not null default '',
  description text not null default '',
  firmware_version text not null default 'unknown',
  installation_date date not null default current_date,
  status public.device_status not null default 'offline',
  last_heartbeat timestamptz,
  last_reading_at timestamptz,
  calibration jsonb not null default jsonb_build_object(
    'status', 'uncalibrated',
    'cleanAirAdc', null,
    'referencePpm', null,
    'referenceAdc', null,
    'slope', null,
    'calibratedAt', null,
    'calibratedBy', null,
    'notes', null
  ),
  thresholds jsonb not null default jsonb_build_object(
    'warningAdc', 1800,
    'dangerAdc', 2600,
    'warningPpm', null,
    'dangerPpm', null
  ),
  source public.data_source not null default 'hardware',
  active boolean not null default true,
  actuator_state jsonb not null default jsonb_build_object('auxiliaryFan', 'OFF', 'statusLed', 'OFF'),
  sample_interval_seconds integer not null default 10 check (sample_interval_seconds between 5 and 3600),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, device_id)
);

create table if not exists public.sensors (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  device_id uuid not null references public.devices(id) on delete cascade,
  sensor_type text not null default 'MQ-2',
  serial_number text,
  calibration jsonb not null default '{}'::jsonb,
  metadata jsonb not null default '{}'::jsonb,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (device_id, sensor_type)
);

create table if not exists public.alert_thresholds (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  device_id uuid not null references public.devices(id) on delete cascade,
  sensor_id uuid references public.sensors(id) on delete set null,
  warning_adc integer not null check (warning_adc between 1 and 4095),
  danger_adc integer not null check (danger_adc between 1 and 4095),
  warning_ppm numeric,
  danger_ppm numeric,
  valid_from timestamptz not null default now(),
  valid_to timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint threshold_order check (danger_adc > warning_adc)
);

create table if not exists public.sensor_readings (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  device_id uuid not null references public.devices(id) on delete cascade,
  facility_id uuid references public.facilities(id) on delete set null,
  sensor_type text not null,
  raw_adc integer not null check (raw_adc between 0 and 4095),
  voltage numeric(7,4) not null check (voltage between 0 and 5),
  estimated_ppm numeric,
  gas_type text not null default 'combustible_gas',
  status public.gas_status not null default 'unknown',
  temperature numeric,
  humidity numeric,
  calibration_status text not null default 'uncalibrated' check (calibration_status in ('uncalibrated', 'calibrated', 'expired')),
  source public.data_source not null,
  timestamp timestamptz not null,
  received_at timestamptz not null default now(),
  dedupe_key text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  device_id uuid references public.devices(id) on delete set null,
  facility_id uuid references public.facilities(id) on delete set null,
  type text not null check (type in ('gas_warning', 'gas_danger', 'device_offline', 'device_recovered', 'stale_data', 'sensor_fault', 'command_failed', 'system')),
  severity public.alert_severity not null,
  status public.alert_status not null default 'new',
  title text not null,
  message text not null,
  reading_id uuid references public.sensor_readings(id) on delete set null,
  reading_value integer,
  threshold_value integer,
  source text not null check (source in ('demo', 'hardware', 'system')),
  created_at timestamptz not null default now(),
  acknowledged_at timestamptz,
  acknowledged_by text,
  resolved_at timestamptz,
  resolved_by text,
  notes jsonb not null default '[]'::jsonb
);

create table if not exists public.incidents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  alert_id uuid references public.alerts(id) on delete set null,
  device_id uuid references public.devices(id) on delete set null,
  facility_id uuid references public.facilities(id) on delete set null,
  reference text not null,
  title text not null,
  summary text not null default '',
  severity text not null check (severity in ('warning', 'critical')),
  status public.incident_status not null default 'open',
  opened_at timestamptz not null default now(),
  closed_at timestamptz,
  owner_id uuid references auth.users(id) on delete set null,
  owner_name text,
  operator_notes text not null default '',
  root_cause text not null default '',
  corrective_action text not null default '',
  timeline jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id, reference)
);

create table if not exists public.device_commands (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  device_id uuid not null references public.devices(id) on delete cascade,
  command text not null check (command in ('SET_AUX_FAN_STATE', 'SET_STATUS_LED_STATE', 'REQUEST_SELF_TEST', 'SET_SAMPLE_INTERVAL', 'REBOOT_DEVICE')),
  value text not null,
  requested_by uuid not null references auth.users(id) on delete restrict,
  requested_by_name text not null,
  status public.command_status not null default 'pending',
  sent_at timestamptz,
  acknowledged_at timestamptz,
  executed_at timestamptz,
  completed_at timestamptz,
  timeout_at timestamptz not null,
  failure_reason text,
  requires_confirmation boolean not null default true,
  source public.data_source not null default 'hardware',
  mqtt_topic text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.device_command_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  command_id uuid not null references public.device_commands(id) on delete cascade,
  at timestamptz not null default now(),
  level text not null check (level in ('info', 'warn', 'error')),
  message text not null,
  actor text not null
);

create table if not exists public.device_heartbeats (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  device_id uuid not null references public.devices(id) on delete cascade,
  at timestamptz not null,
  rssi integer,
  uptime_seconds bigint,
  firmware_version text not null default 'unknown',
  source public.data_source not null,
  created_at timestamptz not null default now()
);

create table if not exists public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  category text not null check (category in ('alert', 'device', 'command', 'auth', 'system', 'facility', 'team')),
  actor_id uuid references auth.users(id) on delete set null,
  actor_name text not null,
  message text not null,
  detail text not null default '',
  at timestamptz not null default now(),
  severity public.alert_severity not null default 'info'
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  category text not null check (category in ('gas_warning', 'gas_danger', 'device_offline', 'device_recovered', 'command', 'system')),
  title text not null,
  body text not null,
  link text,
  read boolean not null default false,
  created_at timestamptz not null default now(),
  severity public.alert_severity not null default 'info'
);

create table if not exists public.notification_preferences (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  in_app boolean not null default true,
  email boolean not null default true,
  categories jsonb not null default jsonb_build_object(
    'gas_warning', true,
    'gas_danger', true,
    'device_offline', true,
    'device_recovered', true,
    'command', true,
    'system', false
  ),
  quiet_hours_enabled boolean not null default false,
  quiet_hours_start time not null default '22:00',
  quiet_hours_end time not null default '06:00',
  digest text not null default 'instant' check (digest in ('instant', 'hourly', 'daily')),
  updated_at timestamptz not null default now(),
  primary key (organization_id, user_id)
);

create index if not exists idx_members_user_org on public.organization_members(user_id, organization_id) where status = 'active';
create index if not exists idx_members_org on public.organization_members(organization_id, status);
create index if not exists idx_facilities_org on public.facilities(organization_id);
create index if not exists idx_devices_org_status on public.devices(organization_id, status, active);
create index if not exists idx_devices_org_device_id on public.devices(organization_id, device_id);
create index if not exists idx_readings_org_time on public.sensor_readings(organization_id, timestamp desc);
create index if not exists idx_readings_device_time on public.sensor_readings(device_id, timestamp desc);
create index if not exists idx_readings_facility_time on public.sensor_readings(facility_id, timestamp desc);
create index if not exists idx_alerts_org_created on public.alerts(organization_id, created_at desc);
create index if not exists idx_alerts_org_active on public.alerts(organization_id, status) where status <> 'resolved';
create index if not exists idx_incidents_org_opened on public.incidents(organization_id, opened_at desc);
create index if not exists idx_commands_org_created on public.device_commands(organization_id, created_at desc);
create index if not exists idx_commands_timeout on public.device_commands(status, timeout_at) where status in ('pending', 'sent', 'acknowledged');
create index if not exists idx_heartbeats_device_at on public.device_heartbeats(device_id, at desc);
create index if not exists idx_activity_org_at on public.activity_logs(organization_id, at desc);
create index if not exists idx_notifications_user_created on public.notifications(organization_id, user_id, created_at desc);
create unique index if not exists idx_pending_invite_email
  on public.organization_members (organization_id, lower(invited_email))
  where status = 'invited' and invited_email is not null;
create unique index if not exists idx_active_device_alert
  on public.alerts (organization_id, device_id, type)
  where status <> 'resolved' and device_id is not null;

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists organizations_touch_updated_at on public.organizations;
create trigger organizations_touch_updated_at before update on public.organizations for each row execute function public.touch_updated_at();
drop trigger if exists profiles_touch_updated_at on public.profiles;
create trigger profiles_touch_updated_at before update on public.profiles for each row execute function public.touch_updated_at();
drop trigger if exists facilities_touch_updated_at on public.facilities;
create trigger facilities_touch_updated_at before update on public.facilities for each row execute function public.touch_updated_at();
drop trigger if exists devices_touch_updated_at on public.devices;
create trigger devices_touch_updated_at before update on public.devices for each row execute function public.touch_updated_at();
drop trigger if exists sensors_touch_updated_at on public.sensors;
create trigger sensors_touch_updated_at before update on public.sensors for each row execute function public.touch_updated_at();
drop trigger if exists incidents_touch_updated_at on public.incidents;
create trigger incidents_touch_updated_at before update on public.incidents for each row execute function public.touch_updated_at();
drop trigger if exists notification_preferences_touch_updated_at on public.notification_preferences;
create trigger notification_preferences_touch_updated_at before update on public.notification_preferences for each row execute function public.touch_updated_at();

create or replace function public.is_org_member(target_org uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.organization_members m
    where m.organization_id = target_org
      and m.user_id = auth.uid()
      and m.status = 'active'
  )
  or exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'SUPER_ADMIN'
  );
$$;

create or replace function public.has_org_role(target_org uuid, allowed_roles public.member_role[])
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.organization_members m
    where m.organization_id = target_org
      and m.user_id = auth.uid()
      and m.status = 'active'
      and m.role = any(allowed_roles)
  )
  or exists (
    select 1
    from public.profiles p
    where p.id = auth.uid()
      and p.role = 'SUPER_ADMIN'
  );
$$;

create or replace function public.slugify(value text)
returns text
language sql
immutable
as $$
  select trim(both '-' from regexp_replace(lower(value), '[^a-z0-9]+', '-', 'g'));
$$;

create or replace function public.handle_new_auth_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  new_org uuid;
  invited_org uuid;
  invited_role public.member_role;
  requested_org text;
  base_slug text;
  final_slug text;
begin
  -- Invitations are created before auth.admin.inviteUserByEmail is called.
  -- Link the new auth identity to that pending row instead of creating a
  -- second organization for an invited operator.
  select m.organization_id, m.role
    into invited_org, invited_role
  from public.organization_members m
  where lower(m.invited_email) = lower(new.email)
    and m.status = 'invited'
  order by m.created_at
  limit 1;

  if invited_org is not null then
    insert into public.profiles (
      id, full_name, email, organization_id, job_title, role, email_verified
    )
    values (
      new.id,
      coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)),
      lower(new.email),
      invited_org,
      nullif(trim(new.raw_user_meta_data ->> 'job_title'), ''),
      invited_role,
      (new.email_confirmed_at is not null)
    )
    on conflict (id) do update set
      full_name = excluded.full_name,
      email = excluded.email,
      organization_id = excluded.organization_id,
      job_title = excluded.job_title,
      role = excluded.role,
      email_verified = excluded.email_verified;

    update public.organization_members
    set user_id = new.id,
        invited_email = lower(new.email),
        status = 'active',
        last_active_at = now()
    where organization_id = invited_org
      and lower(invited_email) = lower(new.email)
      and status = 'invited';
    return new;
  end if;

  requested_org := coalesce(nullif(trim(new.raw_user_meta_data ->> 'organization_name'), ''), 'New INDUSTRAX organization');
  base_slug := left(coalesce(nullif(public.slugify(requested_org), ''), 'organization'), 48);
  final_slug := base_slug || '-' || substr(replace(new.id::text, '-', ''), 1, 8);

  insert into public.organizations (name, slug, mode)
  values (requested_org, final_slug, 'live')
  returning id into new_org;

  insert into public.profiles (id, full_name, email, organization_id, job_title, role, email_verified)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'full_name'), ''), split_part(new.email, '@', 1)),
    lower(new.email),
    new_org,
    nullif(trim(new.raw_user_meta_data ->> 'job_title'), ''),
    'ORG_ADMIN',
    (new.email_confirmed_at is not null)
  )
  on conflict (id) do update set
    email = excluded.email,
    organization_id = excluded.organization_id;

  insert into public.organization_members (organization_id, user_id, role, status)
  values (new_org, new.id, 'ORG_ADMIN', 'active')
  on conflict (organization_id, user_id) do nothing;

  return new;
end;
$$;

drop trigger if exists on_auth_user_created_industrax on auth.users;
create trigger on_auth_user_created_industrax
  after insert on auth.users
  for each row execute function public.handle_new_auth_user();

create or replace function public.sync_email_verified()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.email_confirmed_at is distinct from old.email_confirmed_at then
    update public.profiles
    set email_verified = new.email_confirmed_at is not null,
        email = lower(new.email),
        last_active_at = now()
    where id = new.id;
  end if;
  return new;
end;
$$;

drop trigger if exists on_auth_user_verified_industrax on auth.users;
create trigger on_auth_user_verified_industrax
  after update of email_confirmed_at, email on auth.users
  for each row execute function public.sync_email_verified();

create or replace function public.purge_sensor_readings(retention_days integer default 90)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare deleted_count bigint;
begin
  delete from public.sensor_readings
  where timestamp < now() - make_interval(days => greatest(retention_days, 1));
  get diagnostics deleted_count = row_count;
  return deleted_count;
end;
$$;

alter table public.organizations enable row level security;
alter table public.profiles enable row level security;
alter table public.organization_members enable row level security;
alter table public.facilities enable row level security;
alter table public.devices enable row level security;
alter table public.sensors enable row level security;
alter table public.alert_thresholds enable row level security;
alter table public.sensor_readings enable row level security;
alter table public.alerts enable row level security;
alter table public.incidents enable row level security;
alter table public.device_commands enable row level security;
alter table public.device_command_logs enable row level security;
alter table public.device_heartbeats enable row level security;
alter table public.activity_logs enable row level security;
alter table public.notifications enable row level security;
alter table public.notification_preferences enable row level security;

drop policy if exists organizations_select_member on public.organizations;
create policy organizations_select_member on public.organizations for select to authenticated using (public.is_org_member(id));
drop policy if exists organizations_update_admin on public.organizations;
create policy organizations_update_admin on public.organizations for update to authenticated using (public.has_org_role(id, array['ORG_ADMIN', 'SUPER_ADMIN']::public.member_role[])) with check (public.has_org_role(id, array['ORG_ADMIN', 'SUPER_ADMIN']::public.member_role[]));

drop policy if exists profiles_select_scoped on public.profiles;
create policy profiles_select_scoped on public.profiles for select to authenticated using (id = auth.uid() or (organization_id is not null and public.is_org_member(organization_id)));
drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists members_select_scoped on public.organization_members;
create policy members_select_scoped on public.organization_members for select to authenticated using (public.is_org_member(organization_id));
drop policy if exists members_update_admin on public.organization_members;
create policy members_update_admin on public.organization_members for update to authenticated using (public.has_org_role(organization_id, array['ORG_ADMIN', 'SUPER_ADMIN']::public.member_role[])) with check (
  public.has_org_role(organization_id, array['ORG_ADMIN', 'SUPER_ADMIN']::public.member_role[])
  and (
    role <> 'SUPER_ADMIN'
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'SUPER_ADMIN')
  )
);
drop policy if exists members_delete_admin on public.organization_members;
create policy members_delete_admin on public.organization_members for delete to authenticated using (public.has_org_role(organization_id, array['ORG_ADMIN', 'SUPER_ADMIN']::public.member_role[]));
drop policy if exists members_insert_admin on public.organization_members;
create policy members_insert_admin on public.organization_members for insert to authenticated with check (
  public.has_org_role(organization_id, array['ORG_ADMIN', 'SUPER_ADMIN']::public.member_role[])
  and (
    role <> 'SUPER_ADMIN'
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'SUPER_ADMIN')
  )
);

-- Read access is organization-scoped. Mutating operational records is
-- intentionally narrow; ingestion and command workflows use Edge Functions.
do $policies$
declare
  table_name text;
begin
  foreach table_name in array array[
    'facilities', 'devices', 'sensors', 'alert_thresholds', 'sensor_readings',
    'alerts', 'incidents', 'device_commands', 'device_command_logs',
    'device_heartbeats', 'activity_logs', 'notifications'
  ] loop
    execute format('drop policy if exists %I on public.%I', table_name || '_select_member', table_name);
    execute format('create policy %I on public.%I for select to authenticated using (public.is_org_member(organization_id))', table_name || '_select_member', table_name);
  end loop;
end
$policies$;

drop policy if exists facilities_write_admin on public.facilities;
create policy facilities_write_admin on public.facilities for all to authenticated using (public.has_org_role(organization_id, array['ORG_ADMIN', 'SUPER_ADMIN']::public.member_role[])) with check (public.has_org_role(organization_id, array['ORG_ADMIN', 'SUPER_ADMIN']::public.member_role[]));

drop policy if exists devices_write_admin on public.devices;
create policy devices_write_admin on public.devices for all to authenticated using (public.has_org_role(organization_id, array['ORG_ADMIN', 'SUPER_ADMIN']::public.member_role[])) with check (public.has_org_role(organization_id, array['ORG_ADMIN', 'SUPER_ADMIN']::public.member_role[]));

drop policy if exists sensors_write_admin on public.sensors;
create policy sensors_write_admin on public.sensors for all to authenticated using (public.has_org_role(organization_id, array['ORG_ADMIN', 'SUPER_ADMIN']::public.member_role[])) with check (public.has_org_role(organization_id, array['ORG_ADMIN', 'SUPER_ADMIN']::public.member_role[]));

drop policy if exists thresholds_write_admin on public.alert_thresholds;
create policy thresholds_write_admin on public.alert_thresholds for all to authenticated using (public.has_org_role(organization_id, array['ORG_ADMIN', 'SUPER_ADMIN']::public.member_role[])) with check (public.has_org_role(organization_id, array['ORG_ADMIN', 'SUPER_ADMIN']::public.member_role[]));

drop policy if exists alerts_update_operator on public.alerts;
create policy alerts_update_operator on public.alerts for update to authenticated using (public.has_org_role(organization_id, array['ORG_ADMIN', 'OPERATOR', 'SUPER_ADMIN']::public.member_role[])) with check (public.has_org_role(organization_id, array['ORG_ADMIN', 'OPERATOR', 'SUPER_ADMIN']::public.member_role[]));

drop policy if exists incidents_update_operator on public.incidents;
create policy incidents_update_operator on public.incidents for update to authenticated using (public.has_org_role(organization_id, array['ORG_ADMIN', 'OPERATOR', 'SUPER_ADMIN']::public.member_role[])) with check (public.has_org_role(organization_id, array['ORG_ADMIN', 'OPERATOR', 'SUPER_ADMIN']::public.member_role[]));

drop policy if exists notifications_update_self on public.notifications;
drop policy if exists notifications_select_member on public.notifications;
create policy notifications_select_member on public.notifications for select to authenticated using (
  public.is_org_member(organization_id)
  and (
    user_id is null
    or user_id = auth.uid()
    or exists (select 1 from public.profiles p where p.id = auth.uid() and p.role = 'SUPER_ADMIN')
  )
);
create policy notifications_update_self on public.notifications for update to authenticated using (user_id = auth.uid() and public.is_org_member(organization_id)) with check (user_id = auth.uid() and public.is_org_member(organization_id));

drop policy if exists notification_preferences_self on public.notification_preferences;
create policy notification_preferences_self on public.notification_preferences for all to authenticated using (user_id = auth.uid() and public.is_org_member(organization_id)) with check (user_id = auth.uid() and public.is_org_member(organization_id));

-- The browser may edit profile presentation fields only. Identity,
-- organization, verification, and role fields are controlled by auth triggers
-- or privileged Edge Functions.
revoke update on public.profiles from authenticated;
grant update (full_name, avatar_url, job_title, last_active_at) on public.profiles to authenticated;
grant update on public.profiles to service_role;
revoke update on public.organization_members from authenticated;
grant update (role, status, last_active_at) on public.organization_members to authenticated;
grant update on public.organization_members to service_role;

-- Realtime is enabled only for records useful to the operator UI. The
-- publication statements are idempotent for fresh projects; if a project has
-- already added a table, the DO block ignores the duplicate.
do $realtime$
declare
  table_name text;
begin
  foreach table_name in array array['sensor_readings', 'alerts', 'incidents', 'devices', 'facilities', 'device_commands', 'activity_logs', 'notifications', 'organization_members', 'organizations'] loop
    begin
      execute format('alter publication supabase_realtime add table public.%I', table_name);
    exception when duplicate_object then null;
    end;
  end loop;
end
$realtime$;

comment on table public.sensor_readings is 'High-frequency telemetry. Retain through purge_sensor_readings or a scheduled Edge Function.';
comment on column public.sensor_readings.estimated_ppm is 'Indicative only; null unless calibration metadata is active.';
comment on column public.devices.thresholds is 'Installation-specific raw ADC limits. Not universal exposure limits.';
