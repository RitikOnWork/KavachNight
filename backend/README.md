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

## Strands AI triage

The triage Lambda uses the TypeScript Strands Agents SDK with an Amazon Bedrock
model. The implementation is in `src/ai/strandsTriage.ts`; existing
`src/services/triageService.ts` remains the API integration boundary.

The agent:

- interprets English and Hindi safety responses;
- classifies safe, help, ambiguous, unwell, cold, and no-response states;
- uses read-only tools for incident, environment, telemetry, and brief context;
- returns a Zod-validated structured result;
- never sends notifications, creates escalation state, or resolves incidents.

All dispatch decisions remain in `incidentService.ts`,
`notificationService.ts`, and the Step Functions escalation state machine.
Bedrock, timeout, malformed-output, or SDK failures fall back to deterministic
classification and keep `/triage/message` available.

Required environment variables:

```env
BEDROCK_MODEL_ID=anthropic.claude-3-5-haiku-20241022-v1:0
AI_TRIAGE_TIMEOUT_MS=8000
AWS_REGION=ap-south-1
```

The deployed triage Lambda role needs `bedrock:InvokeModel` for the configured
Bedrock model ARN. Prefer scoping this permission to the exact model ARN in
production.

## Kavach Voice

The asynchronous bilingual voice flow and frontend contract are documented in
[`../docs/VOICE_INTEGRATION.md`](../docs/VOICE_INTEGRATION.md). In brief, the
browser uploads a supported recording to a private S3 object using a temporary
presigned PUT URL. Amazon Transcribe processes the object asynchronously, the
existing Strands triage service analyzes the transcript, and Amazon Polly
creates an optional temporary playback URL.

Voice routes require the Cognito JWT authorizer configured through CDK context.
See the integration guide for the `cognitoJwtIssuer` / `cognitoJwtAudience`
values, identity claim mapping, AWS permissions, retention, and frontend steps.
The backend voice handler fails closed if no verified JWT claim is present.
Local mock mode continues using browser speech; the local backend intentionally
returns 503 for deployed-AWS voice upload endpoints.
