# KavachNight Backend

AWS implementation of the "Silent Watchdog, Triage and Policy-Guarded
Escalation" pipeline described in the root `README.md`, built against the
frozen contract in `../docs/API_CONTRACT.md`, plus Kavach Relay and
KavachRoute from the backend task breakdown.

```text
backend/
  src/
    handlers/       One Lambda per API resource group (dashboard, users,
                     environment, risk, incidents, checkin, triage, reports,
                     notifications, settings, signals, relay, route), plus
                     the watchdog, morning-audit (EventBridge) and
                     escalation (Step Functions) tasks
    services/       Domain logic: risk engine, incidents, check-in, triage,
                     notifications (SNS+SES), reports/audit trail, settings,
                     signals, Kavach Relay, KavachRoute
    models/         Types mirrored 1:1 from the frontend contract, plus the
                     Relay/Route/Signals/Audit additions
    shared/         env config, DynamoDB/S3/SNS/SES clients (each with an
                     in-memory local-mode stand-in), HTTP router, geo utils
  infrastructure/   AWS CDK (TypeScript): DynamoDB, S3, HTTP API, EventBridge,
                     Step Functions, IAM, X-Ray tracing, log retention
  scripts/
    demoData.ts     Shared demo users/readings/alerts/responders/clinics
    seed.ts         Loads demoData.ts into real DynamoDB after `cdk deploy`
    dev-server.ts   Runs the real handlers locally with in-memory storage
                     (`npm run dev`) -- no AWS account needed
  tests/            Vitest unit tests (risk engine, zero-spam rule)
```

## Architecture

1. **Silent Watchdog & Anomaly Fusion** — `handlers/watchdog.ts`, run every 5
   minutes by an EventBridge rule. Fuses the latest environmental reading per
   user with their fused signal state (`services/signalService.ts`, built
   from raw `SignalsTable` telemetry events, not guessed from the user
   record). The **zero-spam rule** lives in `services/riskEngine.ts`: an
   incident opens only when environmental danger AND a vulnerability signal
   are both true (`services/incidentService.ts` also refuses to open a
   second concurrent incident for the same user).
2. **Morning safety audit** — `handlers/morningAudit.ts`, run once daily.
   Does not open new incidents; it is a digest that re-notifies the
   caregiver of anything left unresolved from overnight.
3. **Interactive triage** — `handlers/triage.ts` calls Amazon Bedrock
   (`services/triageService.ts`) with a calm, zero-jargon bilingual system
   prompt, and falls back to a deterministic safe/unsafe reply if Bedrock is
   unreachable so the escalation ladder is never blocked by a model outage.
4. **Policy-guarded escalation ladder** — a Step Functions state machine
   (`infrastructure/lib/kavachnight-stack.ts`) drives `handlers/escalation.ts`:
   send check-in -> wait for the SLA -> evaluate response -> Level 1 (shelter
   routing / reminders) or Level 2 (Emergency Context Brief + urgent
   caregiver alert + Kavach Relay dispatch + KavachRoute pre-arrival brief).
   Every stage first checks whether a caregiver has hit **False Alarm /
   Snooze**, or already **acknowledged** the incident, and aborts automation
   if so. Each Lambda task has 3 retries with backoff before the workflow
   fails loudly. Level 2 writes the brief to S3 (`services/reportService.ts`)
   and appends an audit record to both an object-locked S3 bucket and a
   queryable `AuditLogsTable` (`GET /incidents/{id}/audit`).
5. **Kavach Relay** (`services/relayService.ts`, `handlers/relay.ts`) —
   opt-in neighbour responder network. Only dispatched at Level 2, only to
   the nearest *available and verified* responder, who must reply with a
   short-lived OTP before anything about the incident is shared further.
6. **KavachRoute** (`services/routeService.ts`, `handlers/route.ts`) —
   nearest-clinic lookup with a straight-line ETA and a separate, explicit
   fog-risk flag (derived from the latest visibility reading) so the UI
   never implies the ETA already accounts for fog. Clinics are seeded as
   `verification: 'demo'` records, clearly not a verified directory.
7. **Notifications** (`services/notificationService.ts`) — SNS SMS and SES
   email are independent and failure-tolerant: either channel failing is
   logged and returned in the outcome, never thrown, so a bad phone number
   or an unverified SES identity can't stall an escalation.

## Endpoints

Every route in `../docs/API_CONTRACT.md` is implemented and wired in the CDK
stack's HTTP API, plus these additions (not in the frontend contract, so the
existing frontend ignores them unless you wire up new screens):

- `POST /signals` — ingest a raw telemetry event (heart rate / GPS / manual SOS)
- `GET /incidents/{id}/audit` — the queryable audit trail for one incident
- `GET /relay/nearby?lat=&lng=`, `GET /relay/responders`,
  `GET /relay/incidents/{incidentId}/dispatches`,
  `POST /relay/dispatches/{id}/verify`, `POST /relay/dispatches/{id}/acknowledge`
- `GET /route/clinics`, `GET /route/nearest?lat=&lng=&userId=`,
  `POST /route/incidents/{incidentId}/brief?userId=`

Handlers return the raw payload `T`; errors return `{ code, message,
details? }` with a non-2xx status, matching the frontend's `ApiResponse<T>`
unwrapping.

## Run locally (no AWS account needed)

```bash
npm install
npm run dev     # http://localhost:4000, in-memory DynamoDB/S3/SNS/SES, auto-seeded
```

Point the frontend at it with `frontend/.env.local`:

```env
VITE_API_BASE_URL=http://localhost:4000
VITE_USE_MOCK=false
```

## Deploy to AWS

```bash
npm run build
npx cdk bootstrap   # once per account/region
npm run deploy
npm run seed        # loads demo users/readings/responders/clinics
```

Then point the frontend at the real API:

```env
VITE_API_BASE_URL=https://<api-id>.execute-api.<region>.amazonaws.com
VITE_USE_MOCK=false
```

Frontend hosting (Amplify) and the final HTTPS demo URL are not automated
here -- `amplify.yml` at the repo root is ready, but connecting the repo to
an Amplify app and running the first build needs your AWS console/account
access.

## Notes on scope / what's intentionally not done here

- **Language**: this is TypeScript/Node, not Python. The task brief asks for
  Python Lambdas; rewriting the whole backend was judged not worth the time
  against an already-working, tested TypeScript implementation (confirmed
  with the project owner). If a literal Python backend is required later,
  the service-layer logic here (especially `riskEngine.ts` and the
  escalation state machine shape) is a direct spec to port from.
- **Table naming**: tables are named `KavachNight-<Name>` rather than the
  literal `UsersTable` / `SignalsTable` / etc. from the brief. Renaming the
  already-integration-tested tables was judged lower value than adding the
  missing subsystems (Signals, AuditLogs, Responders, Clinics); the
  `env.tables.*` keys map 1:1 to the brief's table names if you want to
  rename the physical tables later.
- **EventBridge Scheduler vs. Rules**: the brief asks for "Amazon EventBridge
  Scheduler" specifically; this uses classic EventBridge `Rule` + `rate()`/
  `cron()` schedules instead (functionally equivalent for this use case, and
  avoids an extra construct).
- **Amplify Hosting / final deploy**: actually running `cdk deploy`,
  connecting Amplify to the repo, and producing the live HTTPS demo URL all
  need your AWS account and billing consent, so none of that was run here.
- **Shivangi's AI/risk modules**: nothing to integrate against yet beyond
  what's already in `riskEngine.ts` and `triageService.ts` — hook in her
  actual service once it exists.
- Authentication: routes do not yet enforce a Cognito JWT authorizer at the
  API Gateway level (the frontend already sends a bearer token placeholder).
  Add a `HttpJwtAuthorizer` per route in the CDK stack pointed at a Cognito
  user pool.
- IMD/CPCB ingestion is not included: add a scheduled Lambda that pulls the
  hyperlocal feed and calls `services/environmentService.recordReading`.
- SES is almost certainly in sandbox mode on a fresh AWS account (every
  recipient must be verified first, or request production access) --
  `notifyCaregiver`'s email path will just log a failed outcome until that's
  done; it won't block SMS or the escalation ladder.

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

## KavachSense

KavachSense extends the existing environmental reading and watchdog pipeline.
It adds indoor telemetry ingestion, Open-Meteo outdoor observations, anomaly
detection, stale/disconnected sensor handling, and correlated combined risk.
It does not replace the existing incident or Step Functions escalation policy.

Outdoor requests use the configured user location and cache for five minutes by
default. Weather and air-quality calls have timeouts and bounded retries. Demo
thresholds are configurable and are not medically validated.

Required/optional environment variables:

```env
DEFAULT_TEMP_THRESHOLD_C=2
DEFAULT_AQI_THRESHOLD=300
INDOOR_LOW_TEMP_THRESHOLD_C=16
INDOOR_TEMP_DROP_THRESHOLD_C=3
CO_DANGER_THRESHOLD_PPM=9
OUTDOOR_COLD_THRESHOLD_C=2
APPARENT_COLD_THRESHOLD_C=-1
WIND_DANGER_THRESHOLD_KMH=35
VISIBILITY_DANGER_THRESHOLD_M=1000
STALE_TELEMETRY_MINUTES=15
OPEN_METEO_CACHE_SECONDS=300
OPEN_METEO_TIMEOUT_MS=5000
```

Simulated indoor readings set `indoorDataSource: "Simulated"` and
`observationKind: "simulated"`. Missing or disconnected CO sensors remain
unknown. A temperature drop is not treated as confirmed CO exposure.

The Strands read-only tool is named `fetch_microclimate_risk`. Numerical
scoring and incident/Step Functions dispatch remain deterministic.

## KavachCare

KavachCare generates structured morning resilience reports from retrieved
environmental readings, incidents, check-ins, triage interactions, and sensor
health. Reports are stored in `KavachNight-CareReports` and private S3.
The report ID is deterministic per user and audit-period start, making manual
and scheduled generation idempotent.

An hourly EventBridge rule invokes the KavachCare Lambda. Each user is evaluated
against their configured IANA timezone and `morningAuditTime`; individual
settings are stored in the existing monitoring settings record.

Read-only Strands tools retrieve overnight incidents, environmental trends,
check-ins, and sensor/report facts. Bedrock failures fall back to the complete
deterministic factual report. The AI may explain or prioritise existing
recommendations but cannot add a report fact or dispatch an incident.

Optional environment variables:

```env
MORNING_AUDIT_HOURS=8
MORNING_AUDIT_TIME=07:00
MORNING_AUDIT_TIMEZONE=Asia/Kolkata
CARE_REPORTS_TABLE=KavachNight-CareReports
```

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
