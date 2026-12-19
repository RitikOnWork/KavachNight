<div align="center">

<picture>
  <source media="(prefers-reduced-motion: no-preference)" srcset="./docs/kavachnight-hero.svg">
  <img alt="KavachNight - Guardian for the coldest hours" src="./public/favicon.svg" width="100%">
</picture>

# KavachNight

### Guardian for the coldest hours

An autonomous cold-wave and night-shift incident guardian for elderly people
living alone and gig workers across North India.

[![React](https://img.shields.io/badge/React-19-2F6BFF?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)](https://www.typescript.org/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-22D3EE?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![License](https://img.shields.io/badge/License-MIT-22C55E)](#license)

</div>

---

## Why KavachNight

KavachNight turns environmental danger and personal vulnerability signals into
one actionable incident. It is designed around a strict **zero-spam rule**:

> An incident is created only when environmental danger **and** a vulnerability
> signal coincide.

The frontend currently runs entirely on typed mock data and can switch to the
real AWS-backed API with one environment flag. AI output is labeled as
**AI triage**; dispatch authorization remains with the **Policy engine**.

## Highlights

| Area                | What it delivers                                                                               |
| ------------------- | ---------------------------------------------------------------------------------------------- |
| War-room dashboard  | Animated metrics, 24-hour Recharts trends, live risk gauge, urgent SLA, environmental summary  |
| Incident operations | Severity, escalation stage, quick acknowledge, false-alarm/snooze confirmation, actor timeline |
| Simulation lab      | Cold wave, dense smog, and lone-worker presets with a 2.5-second animated scenario             |
| User mode           | Touch-friendly `/checkin` phone layout with no caregiver sidebar                               |
| Bilingual UI        | English and Hindi, with bundled Inter, Space Grotesk, and Noto Sans Devanagari                 |
| Mock-to-real API    | Typed domain services with `VITE_USE_MOCK` switching and endpoint TODOs                        |
| Design system       | Glassy navy surfaces, electric-blue/cyan glow, status colors, reduced-motion support           |

## Product flow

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

## Screens and routes

| Route             | Purpose                                          |
| ----------------- | ------------------------------------------------ |
| `/dashboard`      | Live caregiver war-room and selected-user detail |
| `/checkin`        | Minimal elderly/user phone layout                |
| `/environment`    | Environmental alerts and city conditions         |
| `/incidents`      | Incident list and escalation controls            |
| `/incidents/:id`  | Incident detail and timeline                     |
| `/reports`        | Emergency report list                            |
| `/reports/:id`    | Generated report detail                          |
| `/simulation`     | Global scenario simulator                        |
| `/settings`       | Language and API-mode settings                   |
| `/dev/components` | Interactive design-system showcase               |

## Tech stack

- React 19 + TypeScript 6
- Vite 8
- Tailwind CSS 4 + shadcn-style Radix primitives
- React Router 7
- Zustand global state
- Recharts
- Lucide React
- Sonner notifications
- ESLint + Prettier

## Quick start

### Requirements

- Node.js 22.12 or newer
- npm 10 or newer

### Install and run

```bash
npm install
cp .env.example .env
npm run dev
```

Open the URL printed by Vite, usually `http://localhost:5173`.

### Quality checks

```bash
npm run build
npm run lint
npm run format:check
```

## Environment

`.env.example`:

```env
VITE_API_BASE_URL=/api
VITE_USE_MOCK=true
```

| Variable                         | Behavior                                                                       |
| -------------------------------- | ------------------------------------------------------------------------------ |
| `VITE_USE_MOCK=true`             | Uses typed realistic mock users, incidents, environmental history, and reports |
| `VITE_USE_MOCK=false`            | Sends domain requests to `VITE_API_BASE_URL`                                   |
| `VITE_COGNITO_TOKEN_STORAGE_KEY` | Local-storage key containing the Cognito access token                          |

Required Amplify Hosting environment variables:

```env
VITE_API_BASE_URL=/api
VITE_USE_MOCK=true
VITE_COGNITO_TOKEN_STORAGE_KEY=cognito_access_token
```

For a real backend, set `VITE_USE_MOCK=false` and point
`VITE_API_BASE_URL` to the API Gateway stage URL.

The real API client lives in `src/services/apiClient.ts`. Domain services in
`src/services/` contain mock implementations and clear endpoint TODO comments.

## Architecture

```text
src/
  app/              Router, providers, caregiver shell, user-mode shell
  components/
    brand/          SVG logo
    common/         Reusable dashboard/design-system primitives
    layout/         Sidebar, topbar, mobile drawer
    ui/             shadcn-style Radix components
  features/         Dashboard, check-in, environment, incidents, reports,
                    simulation, settings, component demo
  services/         Fetch wrapper + per-domain mock/real services
  store/            Zustand UI and simulation stores
  hooks/            usePolling and i18n hook
  lib/              Pure risk engine, formatters, constants
  mocks/            Six Indian users, incidents, history, emergency report
  types/            Strict domain contracts
  i18n/             English and Hindi dictionaries
```

## Check-in experience

- `/checkin` uses a minimal elderly/user-mode layout with giant touch targets.
- English/Hindi switching updates the page and triage replies instantly.
- Buttons, chat, and Web Speech API voice modes are available.
- Safe responses update the local check-in state and resolve the pending mock incident.
- Need Help opens a quick triage sheet and confirms the family-alert action.
- Amazon Transcribe and Polly integration points are marked as TODOs.

## Environment page

- `/environment` selects a monitored user/city and polls mock environment history every five seconds.
- Outdoor, indoor, AQI, wind, humidity, visibility, heater, and CO readings react to the global simulation store.
- Recharts show 24-hour temperature/apparent-temperature, AQI category bars, and indoor/outdoor comparisons.
- Cold-wave, dense-fog, severe-smog, heater-fault, and high-CO flags feed the Danger Summary.

## Incident operations

- `/incidents` provides filter chips, user search, severity/time sorting, desktop table, and mobile cards.
- `/incidents/:id` includes live SLA, responsive escalation stepper, actor timeline, context snapshot,
  and caregiver/location details.
- Acknowledge, false-alarm, and 15/30/60-minute snooze actions use optimistic mock updates with toast feedback.

## Simulation demo

1. Open `/simulation`.
2. Choose a preset or adjust the controls.
3. Select **Trigger 3 AM Cold-Wave Scenario**.
4. Watch the values animate over 2.5 seconds.
5. When environmental danger and vulnerability coincide, a shared simulated
   incident is created with a configurable demo SLA.
6. Open `/dashboard` or `/incidents` to see the incident and countdown.

The frontend risk engine is explicitly a **demo approximation**. Backend
scoring and policy authorization remain authoritative.

## Accessibility and motion

- Keyboard-accessible Radix dialogs, menus, tabs, and switches
- Large touch targets in user/check-in mode
- Accessible labels and status text
- `prefers-reduced-motion` support for transitions and animations
- English/Hindi text support

## Deployment

The app is built for static hosting on AWS Amplify Hosting:

```bash
npm run build
```

Deploy the `dist/` directory. Configure SPA rewrites so all application routes
fall back to `index.html`.

- `amplify.yml` defines the Amplify build and artifact settings.
- `amplify-rewrites.json` contains the SPA rewrite rule:
  `/<*> -> /index.html` with status `200`.
- Import the rewrite rule in Amplify Hosting console if it is not managed
  automatically by the repository configuration.

## Backend handoff

- [API contract](./docs/API_CONTRACT.md)
- [Polling and realtime strategy](./docs/POLLING_STRATEGY.md)
- [3-minute demo script](./docs/DEMO_SCRIPT.md)
- [Responsive audit](./docs/RESPONSIVE_AUDIT.md)

## License

MIT. See [LICENSE](./LICENSE) if a license file is added to the repository.

## Maintainer

Maintained by [RitikOnWork](https://github.com/RitikOnWork).

---

<div align="center">

**KavachNight** — monitoring the coldest hours, one safe check-in at a time.

</div>
