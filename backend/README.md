# KavachNight Backend

AWS implementation of the "Silent Watchdog, Triage and Policy-Guarded
Escalation" pipeline described in the root `README.md`, built against the
frozen contract in `../docs/API_CONTRACT.md`.

```text
backend/
  src/
    handlers/       One Lambda per API resource group, plus the watchdog
                     (EventBridge) and escalation (Step Functions) tasks
    services/       Domain logic: risk engine, incidents, check-in, triage,
                     notifications, reports/audit trail, settings
    models/         Types mirrored 1:1 from the frontend contract
    shared/         env config, DynamoDB client, HTTP router/response helpers
  infrastructure/   AWS CDK (TypeScript): DynamoDB, S3, HTTP API, EventBridge,
                     Step Functions, IAM
  scripts/seed.ts   Loads demo users/readings/alerts after first deploy
  tests/            Vitest unit tests (risk engine, zero-spam rule)
```

## Architecture

1. **Silent Watchdog & Anomaly Fusion** — `handlers/watchdog.ts`, run every 5
   minutes by an EventBridge rule. Fuses the latest environmental reading per
   user with their check-in/telemetry state. The **zero-spam rule** lives in
   `services/riskEngine.ts`: an incident opens only when environmental danger
   AND a vulnerability signal are both true (`services/incidentService.ts`
   also refuses to open a second concurrent incident for the same user).
2. **Interactive triage** — `handlers/triage.ts` calls Amazon Bedrock
   (`services/triageService.ts`) with a calm, zero-jargon bilingual system
   prompt, and falls back to a deterministic safe/unsafe reply if Bedrock is
   unreachable so the escalation ladder is never blocked by a model outage.
3. **Policy-guarded escalation ladder** — a Step Functions state machine
   (`infrastructure/lib/kavachnight-stack.ts`) drives
   `handlers/escalation.ts`: send check-in -> wait for the SLA -> evaluate
   response -> Level 1 (shelter routing / reminders) or Level 2 (Emergency
   Context Brief + urgent caregiver alert). Every stage first checks whether
   a caregiver has hit **False Alarm / Snooze** via the API and aborts if so.
   Level 2 writes the brief to S3 (`services/reportService.ts`) and appends
   an audit record to a separate, object-locked audit bucket for every
   policy-guarded action taken.

## Endpoints

Every route in `../docs/API_CONTRACT.md` is implemented and wired in the CDK
stack's HTTP API. Handlers return the raw payload `T`; errors return
`{ code, message, details? }` with a non-2xx status, matching the frontend's
`ApiResponse<T>` unwrapping.

## Deploy

```bash
npm install
npm run build
npx cdk bootstrap   # once per account/region
npm run deploy
npm run seed        # loads demo users/readings so /dashboard isn't empty
```

Then point the frontend at the API:

```env
VITE_API_BASE_URL=https://<api-id>.execute-api.<region>.amazonaws.com
VITE_USE_MOCK=false
```

## Notes on scope / what to harden before production

- Authentication: routes do not yet enforce a Cognito JWT authorizer at the
  API Gateway level (the frontend already sends a bearer token placeholder).
  Add a `HttpJwtAuthorizer` per route in the CDK stack pointed at a Cognito
  user pool.
- The watchdog reads `heartRateAbnormal` / `gpsStalled` / `manualSos` off the
  `User` record; wire a separate ingestion path (IoT Core or a small
  `/telemetry` endpoint) to update those fields from wearables/phones rather
  than hand-editing DynamoDB.
- IMD/CPCB ingestion is not included: add a scheduled Lambda that pulls the
  hyperlocal feed and calls `services/environmentService.recordReading`.

## Tests

```bash
npm test
```
