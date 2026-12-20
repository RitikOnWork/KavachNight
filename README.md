<div align="center">

<picture>
  <source media="(prefers-reduced-motion: no-preference)" srcset="./docs/kavachnight-hero.svg">
  <img alt="KavachNight animated shield and crescent banner" src="./docs/kavachnight-hero.svg" width="100%">
</picture>

# KavachNight

### Guardian for the coldest hours

**An AI-powered safety and emergency-response platform for elderly people living alone and night-shift or gig workers.**

[![Frontend](https://img.shields.io/badge/Frontend-React%20%2B%20Vite-2F6BFF?logo=react&logoColor=white)](./frontend)
[![Backend](https://img.shields.io/badge/Backend-AWS%20CDK-22D3EE?logo=amazonaws&logoColor=white)](./backend)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white)](./backend)
[![License](https://img.shields.io/badge/License-MIT-22C55E)](./LICENSE)
[![GitHub](https://img.shields.io/badge/GitHub-RitikOnWork%2FKavachNight-181717?logo=github&logoColor=white)](https://github.com/RitikOnWork/KavachNight)

</div>

---

## Product overview

KavachNight is an AI-powered safety and emergency-response platform designed to protect elderly people living alone and night-shift or gig workers during cold waves and vulnerable nighttime hours.

It combines environmental monitoring, personal safety signals, Hindi/English voice triage, deterministic risk intelligence, incident workflows and caregiver reporting to detect danger, coordinate help and provide continuous safety visibility.

KavachNight is more than an SOS application. Its core philosophy is **proactive safety**: monitor continuously, correlate multiple signals and act only when the configured policy identifies a meaningful risk.

> **Zero-spam principle:** a normal incident requires both environmental danger and a personal vulnerability signal. An environmental anomaly alone remains monitoring information unless it crosses an authorised urgent rule such as verified dangerous CO or manual SOS.

## Core modules

| Module | What is implemented |
| --- | --- |
| Dashboard | Caregiver monitoring metrics, active incidents, stage counts, environmental alerts, resolved-today metrics and 24-hour risk context. |
| Check-in | Scheduled or incident-driven user confirmations, missed-check-in history, text responses and voice-response integration. |
| KavachSense | Indoor/outdoor temperature, temperature-drop detection, heater faults, humidity, verified CO, AQI, PM values, wind, visibility, stale/disconnected sensors and deterministic anomaly correlation. |
| Kavach Voice | Hindi/English audio sessions, Amazon Transcribe, Strands semantic triage, Amazon Polly playback and text fallback. Voice triage does not claim emotion detection from tone. |
| Strands AI triage | Structured, Zod-validated interpretation of safe, help, ambiguous, unwell, cold and no-response messages. The backend remains responsible for all dispatch and incident actions. |
| Emergency management | Incident lifecycle, severity, correlation, duplicate prevention, caregiver acknowledgement, timeline/audit events, false alarm, snooze and resolution. |
| Kavach Relay | Opt-in neighbour responder profiles, proximity lookup, Level 2 dispatch, temporary OTP verification and acknowledgement APIs. OTP verification is not home-unlocking. |
| KavachRoute | Seeded/demo and configured clinic lookup, approximate straight-line ETA, explicit fog-risk context and pre-arrival briefs. Clinics marked `demo` are not verified live availability. |
| Reports | Emergency report list/detail, S3 emergency context documents, incident timelines, environmental context and printable/shareable frontend views where implemented. |
| KavachCare | Morning audit over a configurable period, English/Hindi summary, incident/check-in/environment/voice/sensor analysis, deterministic recommendations and private DynamoDB/S3 storage. |
| Simulation | Cold-wave, smog and lone-worker scenario presets with an animated 3 AM trigger. Demo readings and data are explicitly simulation data. |

## Complete application workflow

```mermaid
flowchart TD
  A[User onboarding and profile] --> B[Continuous monitoring]
  B --> C[Environmental readings]
  B --> D[Personal safety signals]
  C --> E[Deterministic KavachSense anomaly detection]
  D --> F[Missed check-ins, heart rate, GPS and SOS signals]
  E --> G[Deterministic risk correlation]
  F --> G
  G -->|Danger and vulnerability| H[Create or reuse incident]
  G -->|Monitoring threshold not met| M[Continue monitoring]
  G -->|Verified CO or manual SOS urgent rule| H
  H --> I[Send check-in]
  I --> J[Text or Kavach Voice response]
  J --> K[Strands AI structured triage]
  K --> L[Backend policy authorisation]
  L --> N[Step Functions escalation]
  N --> O[Caregiver SMS/email notification]
  O --> P{Caregiver acknowledgement?}
  P -->|Acknowledged| Q[Stop or update escalation]
  P -->|Timeout| R[Secondary responder escalation]
  R --> S[Kavach Relay / KavachRoute]
  Q --> T[Incident resolution]
  R --> T
  T --> U[KavachCare morning audit]
  M --> U
```

Not every environmental anomaly creates an incident. Normal incident creation follows the zero-spam correlation policy, while verified dangerous CO and manual SOS have urgent deterministic paths.

## AI and safety architecture

The system separates interpretation from authority:

- **Strands AI** interprets communication and returns Zod-validated structured data.
- **Deterministic backend logic** evaluates thresholds and authorises incident actions.
- **Step Functions** manages check-in, wait, retry, Level 1 and Level 2 workflow stages.
- **SNS and SES** deliver configured caregiver notifications; successful API invocation does not guarantee final SMS/email delivery.
- **DynamoDB** stores users, incidents, environmental readings, check-ins, triage, settings, care reports, telemetry, responder records and audit entries.
- **S3** stores private emergency briefs, voice artifacts and report/audit objects.
- **EventBridge** runs the watchdog and scheduled morning and audit jobs.
- **Open-Meteo** supplies configured outdoor weather and air-quality observations.

Safety boundaries include:

- AI cannot create or resolve incidents.
- AI cannot independently dispatch SNS, SMS, emergency responders or write to the escalation state machine.
- Missing or disconnected sensors are unknown, not safe.
- Simulated, stale, forecast and missing data are labelled separately from verified observations.
- User and linked-caregiver access is enforced with Cognito claims and ownership checks.
- Bedrock, Transcribe, Polly, Open-Meteo and notification failures degrade without pretending live delivery succeeded.

## Technology stack

### Frontend

- React 19
- Vite 8
- TypeScript
- Tailwind CSS 4
- Zustand
- React Router 7
- Recharts
- Radix UI primitives
- Lucide icons
- Sonner

### Backend

- Node.js 22
- TypeScript
- AWS Lambda
- API Gateway HTTP API
- DynamoDB
- S3
- Step Functions
- EventBridge
- SNS
- SES

### AI and voice

- Strands Agents SDK
- Amazon Bedrock
- Amazon Transcribe
- Amazon Polly
- Zod

### Infrastructure

- AWS CDK
- Amazon Cognito JWT authoriser
- CloudWatch
- IAM

### External data

- Open-Meteo weather API
- Open-Meteo air-quality API

## Repository structure

```text
KavachNight/
├── frontend/
│   ├── src/app/                 Router and application layouts
│   ├── src/features/            Dashboard, check-in, environment, incidents,
│   │                            reports, simulation, settings and UI demo
│   ├── src/components/          Brand, common, layout and Radix UI primitives
│   ├── src/services/            API client and typed domain services
│   ├── src/store/               Zustand UI and simulation state
│   ├── src/hooks/               Polling and i18n hooks
│   ├── src/lib/                 Frontend risk approximation and utilities
│   ├── src/mocks/               Typed local demo data
│   ├── src/i18n/                English and Hindi dictionaries
│   └── src/types/               Frontend domain contracts
├── backend/
│   ├── src/handlers/            API, watchdog, Voice, Relay, Route and audit handlers
│   ├── src/services/            Risk, triage, environment, incidents, Voice,
│   │                            KavachCare, Relay, Route, reporting and notification logic
│   ├── src/ai/                  Strands triage and voice intent helpers
│   ├── src/models/              Shared backend domain types
│   ├── src/shared/              DynamoDB/S3/SNS/SES clients, HTTP and environment helpers
│   ├── infrastructure/          AWS CDK stack and app
│   ├── scripts/                 Local dev server and demo data seeding
│   └── tests/                   Vitest backend test suite
├── docs/
│   ├── API_CONTRACT.md
│   ├── STRANDS_TRIAGE.md
│   ├── VOICE_INTEGRATION.md
│   ├── AI_INTEGRATION_HANDOVER.md
│   ├── POLLING_STRATEGY.md
│   ├── DEMO_SCRIPT.md
│   └── RESPONSIVE_AUDIT.md
├── amplify.yml
├── amplify-rewrites.json
└── package.json
```

## Quick start

### Prerequisites

- Node.js 22 or newer
- npm 10 or newer
- AWS CLI and CDK CLI only for deployed AWS work
- An AWS account and Cognito configuration only for live AWS integration

### Install

```bash
npm run frontend:install
npm --prefix backend install
```

### Run the frontend in mock mode

```bash
npm run frontend:dev
```

Open `http://localhost:5173` by default.

```env
VITE_USE_MOCK=true
VITE_API_BASE_URL=/api
VITE_COGNITO_TOKEN_STORAGE_KEY=cognito_access_token
```

### Run the backend locally

```bash
npm --prefix backend run dev
```

The local server uses in-memory DynamoDB/S3/SNS/SES stand-ins and demo data. It does not require live AWS credentials.

```env
VITE_USE_MOCK=false
VITE_API_BASE_URL=http://localhost:4000
```

### Build and test

```bash
npm run frontend:build
npm run frontend:lint
npm --prefix backend run build
npm --prefix backend test
npm --prefix backend run synth
```

Frontend CDK-free preview:

```bash
npm run frontend:preview
```

### AWS environment variables

Deployment-specific values include Cognito issuer/audience, Bedrock model ID,
voice bucket and session settings, Transcribe role ARN, escalation state-machine
ARN, S3/SNS/SES settings and morning-audit configuration.

```env
AWS_REGION=ap-south-1
BEDROCK_MODEL_ID=anthropic.claude-3-5-haiku-20241022-v1:0
AI_TRIAGE_TIMEOUT_MS=8000
VOICE_UPLOAD_EXPIRES_SECONDS=600
VOICE_PLAYBACK_EXPIRES_SECONDS=300
VOICE_MAX_AUDIO_BYTES=10485760
VOICE_RETENTION_DAYS=7
MORNING_AUDIT_HOURS=8
MORNING_AUDIT_TIME=07:00
MORNING_AUDIT_TIMEZONE=Asia/Kolkata
CO_DANGER_THRESHOLD_PPM=9
STALE_TELEMETRY_MINUTES=15
OPEN_METEO_CACHE_SECONDS=300
OPEN_METEO_TIMEOUT_MS=5000
```

Never commit credentials or personal data. The repository uses environment
configuration and CDK context for secrets and deployment values.

## Frontend routes

| Route | Purpose |
| --- | --- |
| `/dashboard` | Caregiver monitoring dashboard |
| `/checkin` | Elderly/user check-in experience |
| `/environment` | Indoor and outdoor environmental conditions |
| `/incidents` | Incident list |
| `/incidents/:id` | Incident details and escalation timeline |
| `/reports` | Emergency report list |
| `/reports/:id` | Emergency Context Brief |
| `/simulation` | Scenario simulator |
| `/settings` | Profile and monitoring settings |
| `/dev/components` | Design-system showcase |

## API categories

Backend routes are organised into:

- Dashboard metrics
- User and emergency-contact profile management
- Environmental readings, anomalies and history
- Deterministic risk assessment
- Check-ins and text triage
- Voice sessions
- Incident lifecycle and manual SOS
- Emergency and KavachCare reports
- Monitoring and notification settings
- Personal safety signal ingestion
- Kavach Relay responder discovery/OTP
- KavachRoute clinic lookup and pre-arrival briefs

See [docs/API_CONTRACT.md](./docs/API_CONTRACT.md). Additional implementation
details are in:

- [Strands triage](./docs/STRANDS_TRIAGE.md)
- [Voice integration](./docs/VOICE_INTEGRATION.md)
- [AI integration handover](./docs/AI_INTEGRATION_HANDOVER.md)
- [Polling strategy](./docs/POLLING_STRATEGY.md)
- [Demo script](./docs/DEMO_SCRIPT.md)

## Live AWS and staging status

The following have been implemented in source and CDK, but require staging or live account verification:

- Bedrock triage and KavachCare recommendation prioritisation
- Amazon Transcribe and Polly voice processing
- SNS caregiver SMS and SES email delivery
- Cognito JWT and linked-caregiver authorization
- Open-Meteo live weather and air-quality polling
- Kavach Relay SMS and OTP confirmation
- Clinic responder and route integration
- Step Functions execution in AWS
- Private S3 presigned brief access

No live AWS deployment or real SMS, emergency notification, responder dispatch or emergency workflow has been claimed or performed during local validation.

## Testing and validation

Latest locally executed results:

| Check | Result |
| --- | --- |
| Backend TypeScript build | Passed |
| Backend Vitest suite | 60 tests passed across 6 test files |
| Frontend Vite/TypeScript build | Passed |
| CDK synthesis | Passed |

CDK synthesis currently emits a deprecation warning for the Lambda `logRetention` convenience option. This is a future CDK migration concern, not a synthesis failure.

Local tests use mocked AWS clients and synthetic data. They validate application logic but do not prove live Bedrock, Transcribe, Polly, Cognito, SNS, SES, Open-Meteo or Step Functions integration.

## 3-minute demo

1. Open `/dashboard` in normal monitoring mode.
2. Open `/environment` and show indoor temperature, heater, CO sensor status, AQI and weather context.
3. Open `/simulation`, select the cold-wave scenario and trigger the 3 AM simulation.
4. Show the risk correlation and explain that an incident requires both danger and vulnerability, unless an urgent rule applies.
5. Open the incident and demonstrate an English or Hindi text/voice response if the local voice mode is available.
6. Show caregiver acknowledgement and escalation stages. Mock acknowledgement is not live SMS delivery.
7. Open the incident's Emergency Context Brief and review known, stale, missing and simulated fields.
8. Show the KavachCare morning audit using the available demo data.
9. Optionally return to the incident and demonstrate false-alarm resolution.

Full demo details: [docs/DEMO_SCRIPT.md](./docs/DEMO_SCRIPT.md).

## Team Contributions

KavachNight is a collaborative monorepo with three clear areas of primary ownership:

### Ritik – Frontend Development & User Experience

**Primary ownership: the complete frontend application and user experience**

- Designed and implemented the React 19, Vite and TypeScript frontend architecture.
- Built the caregiver dashboard and environmental monitoring interface.
- Created the elderly-friendly check-in and safety-confirmation experience.
- Implemented incident listing, incident details and escalation timeline views.
- Built reports and Emergency Context Brief presentation.
- Developed the simulation dashboard and interactive cold-wave scenario flow.
- Implemented profile, settings and notification interfaces.
- Added responsive layouts, accessibility considerations and English/Hindi presentation.
- Created reusable components, Zustand state management and frontend API integration.
- Owns the frontend experience and coordinates its integration with backend APIs.

**Technology:** `React 19` · `Vite` · `TypeScript` · `Tailwind CSS` · `Zustand` · `Recharts` · `React Router`

---

### Shivangi – AI Engineering, Intelligence & Safety Systems

**Primary ownership: the AI intelligence layer and AI reliability**

- Implemented Strands Agents SDK and Amazon Bedrock-based emergency triage.
- Built context-aware interpretation of distress, help and safety messages.
- Designed Zod-validated structured AI outputs.
- Added Hindi, English and Hinglish distress recognition and fallback behavior.
- Integrated bilingual Kavach Voice triage with Amazon Transcribe and Amazon Polly.
- Built KavachSense environmental anomaly detection and indoor/outdoor hazard intelligence.
- Implemented deterministic environmental/personal vulnerability risk correlation.
- Developed KavachCare morning resilience audits and caregiver recommendations.
- Added structured AI-assisted emergency brief context.
- Integrated read-only AI tools for environment, telemetry, incidents and report context.
- Enforced deterministic fallbacks and prevented autonomous AI emergency dispatch.
- Added automated validation for triage, voice, environmental risk and care reports.

**Technology:** `Strands Agents SDK` · `Amazon Bedrock` · `Amazon Transcribe` · `Amazon Polly` · `Zod` · `TypeScript`

---

### Rupesh – Backend Engineering, AWS Infrastructure & Integration

**Primary ownership: backend architecture, cloud infrastructure and system integration**

- Implemented the backend API architecture and Lambda handlers.
- Integrated API Gateway HTTP routes and AWS Lambda services.
- Designed and implemented DynamoDB data models and persistence.
- Integrated private S3 storage for report, voice and audit artifacts.
- Maintained the AWS CDK infrastructure definitions.
- Built Step Functions orchestration for the policy-controlled escalation workflow.
- Added EventBridge schedules for watchdog and scheduled audit processing.
- Integrated SNS and SES notification delivery paths.
- Implemented authentication, authorization and IAM configuration.
- Added caregiver, responder and incident ownership integration.
- Added clinic discovery and KavachRoute emergency routing context.
- Leads backend integration, staging preparation and operational validation.
- Supports CloudWatch logging, retries and infrastructure reliability.

**Technology:** `Node.js` · `TypeScript` · `AWS Lambda` · `API Gateway` · `DynamoDB` · `S3` · `Step Functions` · `AWS CDK`

---

### Responsibility matrix

| Project Area | Ritik | Shivangi | Rupesh |
| --- | --- | --- | --- |
| Frontend and UI/UX | **Primary** | — | — |
| AI and Strands triage | — | **Primary** | Integration |
| Kavach Voice | UI integration | **Primary AI ownership** | AWS service integration |
| KavachSense | UI integration | **Primary intelligence ownership** | Backend integration |
| KavachCare | Report presentation | **Primary intelligence ownership** | Scheduling and infrastructure |
| Backend APIs | Integration | AI API integration | **Primary** |
| AWS infrastructure | — | AI service requirements | **Primary** |
| Emergency workflow | UI integration | AI triage and risk logic | **Primary orchestration** |
| Final integration | Collaboration | Collaboration | Coordination |

Live AWS deployment and real notification delivery remain subject to staging verification and should not be inferred solely from the presence of CDK or AWS SDK code.

## AWS Amplify Hosting

`amplify.yml` installs and builds the frontend and publishes `frontend/dist`.
`amplify-rewrites.json` provides the SPA rewrite required for React Router.

For a mock frontend deployment:

```env
VITE_API_BASE_URL=/api
VITE_USE_MOCK=true
VITE_COGNITO_TOKEN_STORAGE_KEY=cognito_access_token
```

For a real API deployment:

```env
VITE_API_BASE_URL=https://<api-id>.execute-api.<region>.amazonaws.com
VITE_USE_MOCK=false
VITE_COGNITO_TOKEN_STORAGE_KEY=cognito_access_token
```

## Maintainer

Maintained by [RitikOnWork](https://github.com/RitikOnWork).

## License

MIT. See [LICENSE](./LICENSE).

---

<div align="center">

**KavachNight** — Guardian for the coldest hours.

</div>
