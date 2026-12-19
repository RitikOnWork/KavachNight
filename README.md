<div align="center">

<picture>
  <source media="(prefers-reduced-motion: no-preference)" srcset="./docs/kavachnight-hero.svg">
  <img alt="KavachNight animated shield and crescent banner" src="./frontend/public/favicon.svg" width="100%">
</picture>

# KavachNight

### Guardian for the coldest hours

**A frontend/backend monorepo for autonomous cold-wave and night-shift incident
guardians across North India.**

[![Frontend](https://img.shields.io/badge/Frontend-React%20%2B%20Vite-2F6BFF?logo=react&logoColor=white)](./frontend)
[![Backend](https://img.shields.io/badge/Backend-AWS%20Ready-22D3EE?logo=amazonaws&logoColor=white)](./backend)
[![TypeScript](https://img.shields.io/badge/TypeScript-Strict-3178C6?logo=typescript&logoColor=white)](./frontend)
[![License](https://img.shields.io/badge/License-MIT-22C55E)](./LICENSE)
[![GitHub](https://img.shields.io/badge/GitHub-RitikOnWork%2FKavachNight-181717?logo=github&logoColor=white)](https://github.com/RitikOnWork/KavachNight)

</div>

---

## The mission

KavachNight protects elderly people living alone and night-shift or gig workers
when environmental danger and personal vulnerability coincide.

> **Zero-spam rule:** an incident exists only when environmental danger
> **and** a vulnerability signal are both present.

The frontend is complete and mock-first. The AWS backend can be added in
`backend/` without changing the frontend contract.

## Animated product flow

```mermaid
flowchart LR
  ENV[Environmental danger] --> CORR{Zero-spam correlation}
  USER[Vulnerability signal] --> CORR
  CORR -->|Both true| INCIDENT[Incident created]
  CORR -->|Either false| MONITOR[Monitoring only]
  INCIDENT --> AI[AI triage]
  AI --> POLICY[Policy engine]
  POLICY -->|Authorized action| ESC[Escalation ladder]
  ESC --> ACK[Acknowledged]
  ACK --> RESOLVE[Resolved / False alarm]
```

The escalation ladder is:

`Monitoring → Check-in Sent → Awaiting Response → Level 1 → Level 2 → Acknowledged → Resolved / False Alarm`

## Monorepo map

```text
KavachNight/
├── frontend/                    React + Vite + TypeScript
│   ├── src/features/            Dashboard, check-in, environment,
│   │                            incidents, reports, simulation, settings
│   ├── src/services/            Mock/real API service layer
│   ├── src/store/               Zustand simulation and UI state
│   ├── src/i18n/                English + Hindi dictionaries
│   └── src/components/          Brand, common, layout, and UI primitives
├── backend/                     AWS backend implementation (planned)
│   ├── src/handlers/            API Gateway / event handlers
│   ├── src/services/            Domain and policy services
│   ├── src/models/              Typed domain models
│   ├── src/shared/              Shared utilities and constants
│   ├── infrastructure/          SAM / CDK / Terraform
│   └── tests/                   Unit and integration tests
├── docs/                        API contract, polling, demo, responsive audit
├── amplify.yml                  Amplify Hosting build
├── amplify-rewrites.json        React Router SPA rewrite
└── package.json                 Root monorepo scripts
```

## Frontend highlights

| Area               | Experience                                                                |
| ------------------ | ------------------------------------------------------------------------- |
| War-room dashboard | Animated metrics, 24-hour Recharts trends, live risk/SLA rings            |
| Environment        | Outdoor/indoor conditions, AQI scale, fog, heater and CO danger flags     |
| Incidents          | Filters, search, severity/time sort, responsive table/cards and timeline  |
| Reports            | Print-friendly Emergency Context Brief, copy summary and share link       |
| Simulation         | Four presets and a 2.5-second animated 3 AM cold-wave trigger             |
| Check-in           | Giant elderly-friendly buttons, chat, voice, and emergency call           |
| Settings           | Profile, notifications, language, monitoring and OTP contact verification |
| Bilingual UI       | English and Hindi with local Inter, Space Grotesk and Devanagari fonts    |

## Quick start

### Requirements

- Node.js 22.12 or newer
- npm 10 or newer

### Install and run the frontend

```bash
npm run frontend:install
npm run frontend:dev
```

Open the URL printed by Vite, usually `http://localhost:5173`.

### Root scripts

```bash
npm run frontend:build
npm run frontend:lint
npm run frontend:format
npm run frontend:format:check
npm run frontend:preview
```

## Frontend routes

| Route             | Purpose                                         |
| ----------------- | ----------------------------------------------- |
| `/dashboard`      | Live caregiver war-room                         |
| `/checkin`        | Minimal elderly/user phone layout               |
| `/environment`    | Environmental conditions and danger flags       |
| `/incidents`      | Incident list and controls                      |
| `/incidents/:id`  | Incident detail and escalation timeline         |
| `/reports`        | Emergency report list                           |
| `/reports/:id`    | Printable Emergency Context Brief               |
| `/simulation`     | Global scenario simulator                       |
| `/settings`       | Profile, notifications, language and monitoring |
| `/dev/components` | Interactive design-system showcase              |

## Mock-to-real API switch

The frontend uses typed mock data by default.

```env
VITE_API_BASE_URL=/api
VITE_USE_MOCK=true
VITE_COGNITO_TOKEN_STORAGE_KEY=cognito_access_token
```

Set `VITE_USE_MOCK=false` and point `VITE_API_BASE_URL` to the API Gateway
stage URL for the real AWS backend. The API client adds a Cognito bearer token
placeholder from local storage.

## Backend handoff

The backend folder is ready for implementation. Shared contracts are documented
for the frontend/backend teams:

- [API contract](./docs/API_CONTRACT.md)
- [Polling and realtime strategy](./docs/POLLING_STRATEGY.md)
- [3-minute demo script](./docs/DEMO_SCRIPT.md)
- [Responsive audit](./docs/RESPONSIVE_AUDIT.md)

## AWS Amplify Hosting

`amplify.yml` runs `npm --prefix frontend ci`, builds the frontend, and publishes
`frontend/dist`.

`amplify-rewrites.json` contains the SPA rewrite:

```text
/ <*> -> /index.html  (status 200)
```

Configure these Amplify environment variables:

```env
VITE_API_BASE_URL=/api
VITE_USE_MOCK=true
VITE_COGNITO_TOKEN_STORAGE_KEY=cognito_access_token
```

## 3-minute demo

1. Open `/dashboard` in the normal-night state.
2. Open `/simulation` and trigger **3 AM Cold-Wave Scenario**.
3. Show missed check-ins and the zero-spam rule.
4. Open `/incidents` to show Level 1 and Level 2 escalation.
5. Open `/reports/:id` and show the Emergency Context Brief.
6. Return to the incident and let the caregiver tap **False Alarm**.

Full script: [docs/DEMO_SCRIPT.md](./docs/DEMO_SCRIPT.md)

## Accessibility and motion

- Keyboard-accessible controls and dialogs
- Visible focus rings
- Large check-in touch targets
- English/Hindi text support
- `prefers-reduced-motion` handling
- Responsive layouts at 375 px, 768 px, and 1280 px

## Maintainer

Maintained by [RitikOnWork](https://github.com/RitikOnWork).

## License

MIT. See [LICENSE](./LICENSE).

---

<div align="center">

**KavachNight** — monitoring the coldest hours, one safe check-in at a time.

</div>
