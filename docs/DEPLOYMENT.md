# INDUSTRAX deployment runbook

## 1. Database and identity

1. Create a Supabase project with email authentication and production email delivery.
2. Link the repository with `npx supabase link --project-ref ...`.
3. Apply `supabase/migrations/202611270001_industrax_schema.sql` using `npx supabase db push`.
4. Verify the organization, profile, and organization-member RLS policies with both an operator and a viewer account.
5. Do not run `supabase/seed.sql` against production. It is a development-only reference organization.

The auth trigger creates a new organization for self-service registration. Invitation rows are created before `inviteUserByEmail`; the trigger links invited identities to their existing organization instead.

## 2. Edge Functions

Deploy all functions listed in the root README. Functions with `verify_jwt = false` still require an ingestion, bridge, or scheduler secret in application code:

| Function | Caller | Credential |
| --- | --- | --- |
| `ingest-telemetry` | MQTT bridge | `x-ingest-secret` |
| `ingest-heartbeat` | MQTT bridge | `x-ingest-secret` |
| `process-command-ack` | MQTT bridge | `x-ingest-secret` |
| `send-command` | authenticated browser | Supabase user JWT |
| `register-device` | authenticated browser | Supabase user JWT |
| `invite-member` | authenticated browser | Supabase user JWT |
| `send-notifications` | internal automation | `x-internal-secret` |
| `command-timeout` | scheduler | `x-internal-secret` |
| `health-check` | scheduler | `x-internal-secret` |

Set secrets in Supabase, not in the frontend:

```text
INGEST_SHARED_SECRET
BRIDGE_SHARED_SECRET
CRON_SECRET
COMMAND_TIMEOUT_SECRET (optional override)
HEALTH_CHECK_SECRET (optional override)
NOTIFICATION_INTERNAL_SECRET (optional override)
MQTT_BRIDGE_COMMAND_URL
APP_URL
RESEND_API_KEY (optional)
NOTIFICATION_FROM_EMAIL (optional)
```

Use independent high-entropy values and rotate them as a coordinated bridge/function change. The service-role key is automatically available to Edge Functions; it must never be bundled by Vite.

## 3. MQTT broker

Create a dedicated bridge identity with:

- subscribe: `industrax/+/+/telemetry`, `industrax/+/+/heartbeat`, `industrax/+/+/ack`;
- publish: `industrax/+/+/commands`;
- no wildcard publish outside the command namespace;
- TLS certificate validation enabled.

Each device should publish only to its own organization/device topics and subscribe only to its own command topic. Use broker ACLs and, where available, per-device credentials or certificates.

## 4. Bridge operations

Run the bridge behind a process supervisor:

```powershell
cd services/mqtt-bridge
npm ci
npm run build
npm start
```

Monitor `GET /health`, MQTT reconnect logs, Supabase function error rates, and command timeout counts. The bridge should have outbound access to the broker and Supabase, but its command HTTP endpoint should be private or restricted by an ingress allow-list.

## 5. Scheduled supervision

Run these every minute:

```bash
curl -X POST "$SUPABASE_URL/functions/v1/command-timeout" \
  -H "x-internal-secret: $CRON_SECRET"
curl -X POST "$SUPABASE_URL/functions/v1/health-check" \
  -H "x-internal-secret: $CRON_SECRET"
```

If using Supabase Cron/pg_net, store the secret in the project vault rather than hard-coding it in a migration. Review the schedule after every project restore.

## 6. Verification

Before production:

- register one test device and confirm its organization cannot see another organization's rows;
- publish safe ADC values and verify raw readings, deduplication, and Realtime updates;
- publish `raw_adc: 0` and verify the sensor-fault path;
- stop heartbeats and verify offline/stale alerts;
- issue an approved auxiliary command and verify pending → sent → acknowledged → executed;
- test no acknowledgment and device failure paths;
- revoke/rotate bridge and ingestion secrets;
- inspect the browser network/bundle to confirm no service-role/MQTT secret is present;
- document local alarm behavior and test it with Supabase, Wi-Fi, MQTT, and bridge services unavailable.
