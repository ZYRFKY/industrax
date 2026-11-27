# INDUSTRAX

INDUSTRAX is an industrial IoT gas-monitoring and safety-operations platform for ESP32 + MQ-2 devices. It runs immediately in **DEMO MODE** and has a production path for Supabase, MQTT, and a server-only bridge.

## Safety and data rules

- DEMO values are clearly marked and persist in browser storage.
- The authoritative MQ-2 measurement is the raw 12-bit ADC value (`0–4095`).
- MQ-2 is a broad-response combustible-gas/smoke sensor. It does not identify an individual gas or produce trustworthy ppm without controlled calibration against a reference instrument.
- `estimated_ppm` is nullable and explicitly indicative. It is calculated only when device calibration metadata is active.
- Local ESP32 alarm/interlock logic remains authoritative. Cloud commands are restricted to approved non-safety operations and require device acknowledgment.
- Never put service-role keys, MQTT passwords, ingestion secrets, or bridge secrets in `VITE_*` variables or browser code.

## Run the demo

```powershell
cd industrax
npm install
Copy-Item .env.example .env.local
# Keep VITE_FORCE_DEMO=true in .env.local for an offline demo.
npm run dev
```

Open `http://localhost:5173`. Demo accounts use the password `Industrax!2026`:

| Account | Role |
| --- | --- |
| `admin@industrax.demo` | Organization Admin |
| `operator@industrax.demo` | Operator |
| `viewer@industrax.demo` | Viewer |
| `root@industrax.demo` | Super Admin |

Useful checks:

```powershell
npm run typecheck
npm run build
```

## Supabase live deployment

1. Create a Supabase project and enable email authentication.
2. Replace the placeholder project ref in `supabase/config.toml`, then link the CLI:

   ```powershell
   npx supabase login
   npx supabase link --project-ref YOUR_PROJECT_REF
   npx supabase db push
   ```

3. Configure the browser with only the public values:

   ```dotenv
   VITE_FORCE_DEMO=false
   VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_ANON_KEY
   VITE_APP_URL=https://app.example.com
   ```

4. Set server-only secrets. Use different random values for each shared secret:

   ```powershell
   npx supabase secrets set `
     APP_URL=https://app.example.com `
     INGEST_SHARED_SECRET=... `
     BRIDGE_SHARED_SECRET=... `
     CRON_SECRET=... `
     COMMAND_TIMEOUT_SECRET=... `
     HEALTH_CHECK_SECRET=... `
     NOTIFICATION_INTERNAL_SECRET=... `
     MQTT_BRIDGE_COMMAND_URL=https://bridge.example.com
   ```

   `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` are provided by Supabase Edge Functions. Do not copy the service-role key into the Vite environment.

5. Deploy functions:

   ```powershell
   npx supabase functions deploy ingest-telemetry
   npx supabase functions deploy ingest-heartbeat
   npx supabase functions deploy process-command-ack
   npx supabase functions deploy send-command
   npx supabase functions deploy register-device
   npx supabase functions deploy invite-member
   npx supabase functions deploy send-notifications
   npx supabase functions deploy command-timeout
   npx supabase functions deploy health-check
   ```

6. Configure the Supabase Auth site URL and redirect URLs to the deployed `VITE_APP_URL`. New users are provisioned by the database trigger; invited users are attached to their pending organization invitation.
7. Run `command-timeout` and `health-check` every minute using an external scheduler or Supabase Cron. Send the configured secret in `x-internal-secret`. Do not schedule the public ingestion endpoints.

Example scheduler requests:

```bash
curl -X POST "https://YOUR_PROJECT_REF.supabase.co/functions/v1/command-timeout" \
  -H "x-internal-secret: $CRON_SECRET"
curl -X POST "https://YOUR_PROJECT_REF.supabase.co/functions/v1/health-check" \
  -H "x-internal-secret: $CRON_SECRET"
```

## MQTT bridge

The bridge is a separate Node service. It is the only component that holds MQTT credentials and the Supabase service-role key.

```powershell
cd services/mqtt-bridge
npm install
Copy-Item .env.example .env
# Fill the private .env values.
npm run build
npm start
```

The bridge:

- subscribes to `industrax/+/+/telemetry`, `heartbeat`, and `ack`;
- forwards validated messages to the protected Edge Functions;
- publishes approved commands to the device command topic;
- listens to Supabase Realtime for queued commands as a recovery path;
- exposes `GET /health` and an authenticated `POST /command`.

Use TLS (`mqtts://`), a unique broker identity, least-privilege topic ACLs, and a process supervisor such as systemd, Docker, or a managed container service. Keep `BRIDGE_HTTP_PORT` private or protect it with network policy; the endpoint already requires `x-bridge-secret`.

## ESP32 contract

See [`docs/HARDWARE_PROTOCOL.md`](docs/HARDWARE_PROTOCOL.md) for topic names, payload examples, acknowledgment behavior, clock/replay rules, and the local-safety boundary.

## Project structure

- `src/` — React/Vite/Tailwind application, demo repository, Supabase repository, and shared IoT pipeline.
- `supabase/migrations/` — production schema, RLS, triggers, indexes, Realtime publication, and retention function.
- `supabase/functions/` — authenticated and shared-secret Edge Functions.
- `services/mqtt-bridge/` — server-only MQTT/Supabase bridge.
- `docs/DEPLOYMENT.md` — deployment checklist and operational runbook.

## Production checklist

- [ ] Apply the migration and verify RLS policies in a non-production Supabase project.
- [ ] Configure Auth redirect URLs and email delivery.
- [ ] Set unique secrets; verify none appear in the browser bundle.
- [ ] Configure broker TLS, ACLs, persistent monitoring, and backups.
- [ ] Provision each device with an organization/device topic and synchronized UTC clock.
- [ ] Calibrate MQ-2 sensors using a controlled procedure before displaying indicative ppm.
- [ ] Test offline, stale-data, sensor-fault, command-timeout, and device-acknowledgment paths.
- [ ] Keep local alarm and interlock behavior operational when Wi-Fi, MQTT, Supabase, or the bridge is unavailable.
