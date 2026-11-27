-- Optional local development seed. It creates a non-authenticated reference
-- organization only; never use this as production identity data.
-- Run after the schema migration with `supabase db reset`.

insert into public.organizations (id, name, slug, plan, mode)
values (
  '8f0d4f1b-0b1a-4b20-b6cb-9e9b2d52f001',
  'Northbridge Industrial Demo',
  'northbridge-industrial-demo',
  'pilot',
  'demo'
)
on conflict (id) do update set mode = excluded.mode;

insert into public.facilities (id, organization_id, name, code, type, location, description)
values
  ('8f0d4f1b-0b1a-4b20-b6cb-9e9b2d52f101', '8f0d4f1b-0b1a-4b20-b6cb-9e9b2d52f001', 'Production Area', 'PROD-01', 'production', 'Building A · Line A', 'Primary production monitoring area.'),
  ('8f0d4f1b-0b1a-4b20-b6cb-9e9b2d52f102', '8f0d4f1b-0b1a-4b20-b6cb-9e9b2d52f001', 'Chemical Storage', 'CHEM-01', 'chemical_storage', 'Building B · north wall', 'Storage area with local ventilation and restricted access.')
on conflict (id) do nothing;

insert into public.devices (
  id, organization_id, facility_id, device_id, name, hardware_type, sensor_type,
  location, description, firmware_version, installation_date, source, thresholds
)
values
  (
    '8f0d4f1b-0b1a-4b20-b6cb-9e9b2d52f201',
    '8f0d4f1b-0b1a-4b20-b6cb-9e9b2d52f001',
    '8f0d4f1b-0b1a-4b20-b6cb-9e9b2d52f101',
    'INDX-ESP32-001',
    'Line A Gas Monitor',
    'ESP32-WROOM-32',
    'MQ-2',
    'Line A · extraction hood',
    'Reference device for local development only.',
    '1.0.0',
    current_date,
    'hardware',
    jsonb_build_object('warningAdc', 1800, 'dangerAdc', 2600, 'warningPpm', null, 'dangerPpm', null)
  )
on conflict (id) do nothing;
