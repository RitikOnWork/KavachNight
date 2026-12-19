# KavachNight API Contract

This document is the frontend contract for the AWS Lambda/API Gateway backend.
The frontend chooses mock or real API behavior with `VITE_USE_MOCK`.

## Common behavior

- Base URL: `VITE_API_BASE_URL`, default `/api`
- Mock mode: `VITE_USE_MOCK=true`
- Real mode: `VITE_USE_MOCK=false`
- Cognito placeholder header:

```http
Authorization: Bearer <Cognito access token>
```

The token is read from local storage using
`VITE_COGNITO_TOKEN_STORAGE_KEY` (default `cognito_access_token`).

The frontend's `ApiResponse<T>` wrapper is:

```ts
interface ApiResponse<T> {
  data: T | null
  error: {
    code: string
    message: string
    details?: Record<string, unknown>
  } | null
}
```

Backend endpoints should return the raw `T` payload. The frontend wraps it
in `ApiResponse<T>`.

## Endpoints

### Dashboard

#### `GET /dashboard/metrics`

Response:

```ts
interface DashboardMetrics {
  totalUsers: number
  activeIncidents: number
  criticalIncidents: number
  resolvedToday: number
  avgResponseTime: number
  checkInCompliance: number
  usersByRole: Record<'elderly' | 'night_worker', number>
  incidentsByStatus: Record<EscalationStage, number>
  environmentalAlerts: EnvironmentalAlert[]
}
```

### Users

#### `GET /users`

Response: `User[]`

#### `GET /users/{id}`

Response: `User`

#### `PUT /users/{id}/profile`

Request:

```ts
interface ProfileSettings {
  name: string
  phone: string
  address: string
  uiLanguage: 'en' | 'hi'
  checkinLanguage: 'en' | 'hi'
}
```

Response: `ProfileSettings`

#### `PUT /users/{id}/emergency-contacts`

Request:

```ts
{
  contacts: EmergencyContactSettings[]
}
```

Response: `EmergencyContactSettings[]`

### Environment

#### `GET /environment/alerts`

Response: `EnvironmentalAlert[]`

#### `GET /environment/{userId}`

Response: `EnvironmentalReading[]`

`EnvironmentalReading`:

```ts
interface EnvironmentalReading {
  timestamp: string
  outdoorTempC: number
  apparentTempC: number
  windKmh: number
  humidity: number
  aqi: number
  aqiCategory: string
  pm25: number
  visibilityM?: number
  indoorTempC: number
  heaterStatus: 'on' | 'off' | 'faulty'
  coPpm: number
}
```

### Risk

#### `POST /risk/assessment`

Request:

```ts
{
  environment: EnvironmentalReading
  userId: string
  signals: {
    missedCheckIns: number
    heartRateAbnormal: boolean
    gpsStalled: boolean
    manualSos?: boolean
  }
}
```

Response:

```ts
interface RiskAssessment {
  userId: string
  score: number
  level: 'low' | 'medium' | 'high' | 'critical'
  factors: { label: string; weight: number; value: string | number | boolean }[]
  environmentalDanger: boolean
  vulnerabilitySignal: boolean
  computedAt: string
}
```

### Incidents

#### `GET /incidents`

Response: `Incident[]`

#### `GET /incidents/{id}`

Response: `Incident`

#### `POST /incidents/{id}/acknowledge`

Request:

```ts
{
  acknowledgedBy: string
}
```

Response: `Incident`

#### `POST /incidents/{id}/false-alarm`

Request: empty body or `{ reason?: string }`

Response: `Incident`

#### `POST /incidents/{id}/snooze`

Request:

```ts
{
  minutes: number
}
```

Response: `Incident`

#### `POST /incidents/{id}/resolve`

Request:

```ts
{
  resolution: 'resolved' | 'false_alarm' | 'snoozed'
}
```

Response: `Incident`

### Check-in

#### `POST /checkin`

Request:

```ts
interface CheckInRequest {
  userId: string
  incidentId?: string
  channel: 'push' | 'sms' | 'call'
  language: 'en' | 'hi'
}
```

Response:

```ts
interface CheckInResponse {
  id: string
  status: 'sent' | 'delivered' | 'responded'
  response?: 'safe' | 'help' | 'false_alarm'
  sentAt: string
  respondedAt?: string
}
```

### Triage

#### `POST /triage/message`

Request:

```ts
{
  incidentId: string
  message: {
    role: 'user' | 'assistant' | 'system'
    text: string
    lang: 'en' | 'hi'
    at: string
  }
}
```

Response: `TriageMessage`

### Voice triage

The voice endpoints require a Cognito JWT authorizer. The authenticated user ID
is taken from the `custom:userId` JWT claim, or `sub` when that custom claim is
not present; the API does not trust a `userId` supplied by the browser. The
incident must belong to that user.

#### `POST /triage/voice/sessions`

Request:

```json
{
  "userId": "user-delhi-01",
  "incidentId": "incident-123",
  "language": "en",
  "contentType": "audio/webm"
}
```

`userId` is accepted for contract consistency but is replaced by the verified
JWT identity. `language` is `en`, `hi`, or `auto`. Supported content types are
WebM, WAV, MPEG/MP3, MP4/M4A, Ogg, FLAC, and AMR audio.

Response:

```json
{
  "sessionId": "6a267612-15eb-4bc6-9880-2eb08d49a3f6",
  "status": "awaiting_upload",
  "uploadUrl": "https://<private-s3-presigned-put-url>",
  "uploadMethod": "PUT",
  "uploadHeaders": { "Content-Type": "audio/webm" },
  "maxAudioBytes": 10485760,
  "uploadExpiresInSeconds": 600
}
```

Upload the recorded audio directly to `uploadUrl` with the returned method and
all returned headers, including the S3 encryption header. Do not send audio
bytes through API Gateway and do not attach the Cognito bearer token to the S3
request.

#### `POST /triage/voice/sessions/{sessionId}/complete`

No request body. Validates the S3 object and starts asynchronous Amazon
Transcribe processing. Response initially reports `transcribing`.

#### `GET /triage/voice/sessions/{sessionId}`

Poll until the status is `complete`, `repeat_required`, or `failed`. A complete
response includes:

```json
{
  "sessionId": "6a267612-15eb-4bc6-9880-2eb08d49a3f6",
  "status": "complete",
  "result": {
    "transcript": "I need help",
    "detectedLanguage": "en",
    "intent": "help_requested",
    "riskClassification": "distress",
    "explanation": "The transcript indicates that the user is asking for help.",
    "recommendedNextResponse": "I understand. Please stay somewhere safe...",
    "needsClarification": false,
    "urgentWorkflowStatus": "started",
    "playbackUrl": "https://<private-s3-presigned-get-url>",
    "playbackExpiresInSeconds": 300
  },
  "userMessage": "I understand. Please stay somewhere safe...",
  "updatedAt": "2026-12-20T03:34:44.200Z"
}
```

The temporary playback URL is optional; the text response remains available
when Polly is unavailable. The backend preserves the transcript and detected
language. An explicit deterministic SOS/help phrase is sent to the existing
Step Functions emergency workflow; model recommendations alone never start
that workflow. Unclear or empty transcripts are not treated as safe.

### Reports

#### `GET /reports`

Response: `Report[]`

#### `GET /reports/{id}`

Response: `EmergencyReport`

### Notifications

#### `GET /notifications/{userId}/preferences`

Response: `NotificationPreferences`

#### `PUT /notifications/{userId}/preferences`

Request: `NotificationPreferences`

Response: `NotificationPreferences`

### Monitoring settings

#### `GET /settings/{userId}/monitoring`

Response:

```ts
interface MonitoringSettings {
  temperatureThresholdC: number
  aqiThreshold: number
  slaSeconds: number
  checkInScheduleTime: string
}
```

#### `PUT /settings/{userId}/monitoring`

Request: `MonitoringSettings`

Response: `MonitoringSettings`

## Shared domain shapes

```ts
interface User {
  id: string
  name: string
  age: number
  role: 'elderly' | 'night_worker'
  language: 'en' | 'hi'
  city: string
  location: { lat: number; lng: number; address: string }
  medicalConditions: string[]
  medications: string[]
  caregiver: { name: string; phone: string; relation: string }
  lastCheckIn: string
  status: 'safe' | 'attention' | 'critical'
  phone?: string
}

interface Incident {
  id: string
  userId: string
  severity: 'low' | 'medium' | 'high' | 'critical'
  level: 1 | 2
  stage: EscalationStage
  startedAt: string
  lastCheckInAt: string
  slaDeadline: string
  acknowledgedBy?: string
  acknowledgedAt?: string
  resolution?: 'resolved' | 'false_alarm' | 'snoozed'
  timeline: TimelineEvent[]
  reportId?: string
}

type EscalationStage =
  | 'monitoring'
  | 'checkin_sent'
  | 'awaiting_response'
  | 'level1_action'
  | 'level2_escalated'
  | 'acknowledged'
  | 'resolved'
```

## Error contract

```json
{
  "code": "VALIDATION_ERROR",
  "message": "Human-readable message",
  "details": {}
}
```

The API client converts HTTP/network failures into `ApiResponse.error`.
