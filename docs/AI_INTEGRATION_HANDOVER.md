# KavachNight AI Integration Handover

Owner: Shivangi  
Scope: Strands triage, Kavach Voice, KavachSense, KavachCare, and emergency briefs

## Architecture

### Strands AI triage

`POST /triage/message` loads incident context and uses the existing Strands
`Agent` with an Amazon Bedrock model. It has read-only tools for:

- `fetch_microclimate_risk`
- `check_user_safety_telemetry`
- `get_relevant_incident`
- `generate_emergency_brief`

Strands returns Zod-validated triage JSON. The deterministic backend remains
authoritative for incident creation, notification, escalation, false alarms,
and resolution. AI escalation recommendations never dispatch notifications or
change incident state.

Failure behavior is deterministic:

- Local mode uses fallback classification.
- Bedrock timeout or model failure uses fallback classification.
- Malformed structured output is rejected and falls back.
- The default timeout is 8000 ms.

### Kavach Voice

The voice flow is:

1. Authenticated `POST /triage/voice/sessions` creates a session and signed S3
   upload URL.
2. The browser validates and uploads supported audio.
3. `POST /triage/voice/sessions/{sessionId}/complete` validates size and content
   type and starts Amazon Transcribe.
4. `GET /triage/voice/sessions/{sessionId}` polls the transcription job.
5. Transcript text is passed to the existing Strands triage service.
6. Amazon Polly creates an optional MP3; text response remains available.
7. Only deterministic explicit-SOS logic starts the existing Step Functions
   emergency workflow.

Voice triage does not infer emotion or health from voice tone.

### KavachSense

KavachSense combines:

- Open-Meteo weather and air-quality observations
- Indoor telemetry from actual or simulated sensors
- Previous environmental readings
- Configurable thresholds
- The deterministic risk engine
- Check-ins and personal vulnerability signals

Missing/disconnected sensors are unknown, never safe. Outdoor AQI is never
interpreted as indoor CO. Simulated readings are explicitly labelled.

### KavachCare

KavachCare gathers the configured audit-period data for one user:

- Environmental readings and anomalies
- Check-ins
- Incidents and timelines
- Voice/triage interactions
- Sensor health
- Caregiver acknowledgement

It creates a deterministic factual report and optional Strands explanation.
Bedrock failure retains the factual report. The report ID is
`care-{userId}-{periodStart}`, preventing duplicate scheduled/manual reports
for the same period.

## Environment variables

Core AI:

```env
AWS_REGION=ap-south-1
BEDROCK_MODEL_ID=anthropic.claude-3-5-haiku-20241022-v1:0
AI_TRIAGE_TIMEOUT_MS=8000
```

Voice:

```env
VOICE_SESSIONS_TABLE=KavachNight-VoiceSessions
VOICE_BUCKET=kavachnight-voice
VOICE_TRANSCRIBE_ROLE_ARN=arn:aws:iam::<account>:role/<transcribe-role>
VOICE_UPLOAD_EXPIRES_SECONDS=600
VOICE_PLAYBACK_EXPIRES_SECONDS=300
VOICE_MAX_AUDIO_BYTES=10485760
VOICE_RETENTION_DAYS=7
ESCALATION_STATE_MACHINE_ARN=arn:aws:states:<region>:<account>:stateMachine/<name>
```

KavachSense:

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

KavachCare:

```env
CARE_REPORTS_TABLE=KavachNight-CareReports
MORNING_AUDIT_HOURS=8
MORNING_AUDIT_TIME=07:00
MORNING_AUDIT_TIMEZONE=Asia/Kolkata
```

## AWS permissions

Rupesh should verify these Lambda permissions:

- `bedrock:InvokeModel` for the configured Bedrock model.
- `transcribe:StartTranscriptionJob`
- `transcribe:GetTranscriptionJob`
- `iam:PassRole` only for the Transcribe access role
- `polly:SynthesizeSpeech`
- `states:StartExecution` for the existing escalation state machine
- DynamoDB access for users, incidents, check-ins, triage, voice sessions,
  environmental readings/alerts, care reports, settings, and reports
- S3 `PutObject`, `GetObject`, and `HeadObject` for private voice/report
  objects
- SNS publish, only from the policy-controlled escalation tasks

## Bedrock configuration

The CDK default model is:

```text
anthropic.claude-3-5-haiku-20241022-v1:0
```

Staging must verify model access, regional availability, inference permissions,
and timeout behavior. Override through `BEDROCK_MODEL_ID` if an approved staging
model is available. Do not grant unconstrained responder or incident actions to
the Bedrock role or agent tools.

## Transcribe and Polly settings

Accepted audio formats:

```text
audio/webm, audio/wav, audio/x-wav, audio/mpeg, audio/mp3,
audio/mp4, audio/x-m4a, audio/ogg, audio/flac, audio/amr
```

Default maximum upload: 10 MiB.

Transcribe:

- `en-IN` for English
- `hi-IN` for Hindi
- `IdentifyLanguage=true` with `en-IN` and `hi-IN` for auto mode
- Output language code is used for the response language

Polly:

- Voice: `Kajal`
- Engine: `neural`
- Output: `mp3`
- English language code: `en-IN`
- Hindi language code: `hi-IN`

Polly failure must not block the text response.

## Caregiver authorization

Cognito JWT claims must provide:

```text
custom:userId
cognito:groups
custom:linkedUserIds
```

Authorization behavior:

- A normal user can access only its own linked records.
- An `admin` group member can access administrator routes.
- A `caregiver` can access a user only when that user ID appears in
  `custom:linkedUserIds` or `linkedUserIds`.
- Voice session ownership always verifies the incident's `userId`.
- S3 emergency briefs require the private bucket and short-lived signed access.

Example Cognito custom-attribute value:

```text
user-delhi-01,user-ghaziabad-02
```

## Local testing status

Verified locally with mocked/injected AWS adapters:

- 60 backend tests pass
- English, Hindi, and Hinglish triage fallback
- Malformed Zod output fallback
- Voice upload validation and ownership
- Transcribe and Polly failure paths
- Verified/missing/disconnected CO distinctions
- AQI versus indoor CO separation
- Environmental anomaly correlation
- Safe confirmation behavior
- KavachCare period/timezone validation
- Duplicate care report identity

Not claimed as locally verified:

- Live Bedrock execution
- Live Transcribe jobs
- Live Polly playback
- Live S3 signed object access
- Live SNS delivery
- Live Cognito claims
- Live Step Functions execution
- Live Open-Meteo availability

## Required staging smoke tests

Use synthetic users and never send real alerts or SMS.

1. Cognito user login; verify `custom:userId` matches the DynamoDB user ID.
2. Caregiver login with a linked user ID in `custom:linkedUserIds`.
3. Caregiver login with no matching linked ID; verify 404, not a record leak.
4. Cross-user incident, report, voice, and environment access; verify denial.
5. English text triage: `I need help now`.
6. Hindi text triage: `मुझे मदद चाहिए`.
7. Hinglish triage: `Please help me, mujhe madad chahiye`.
8. False alarm: `I am safe and warm`.
9. Contradictory response: `I am safe but cannot breathe`.
10. Voice session create/completion with Hindi or English audio.
11. Empty, unsupported, oversized, and mismatched voice uploads.
12. Bedrock unavailable: verify deterministic text triage fallback.
13. Transcribe unavailable: verify repeat/failure status.
14. Polly unavailable: verify text reply and `audioUnavailable=true`.
15. Verified CO reading: verify urgent deterministic escalation.
16. Missing CO reading: verify no confirmed CO alarm.
17. Outdoor AQI-only condition: verify outdoor pollution risk, not indoor CO.
18. Simulated temperature/heater/CO readings: verify simulated labels.
19. Disconnected/stale telemetry: verify missing is not safe.
20. Morning audit at a user's IANA timezone.
21. Re-run the same audit period; verify one report ID and no duplicate record.
22. Open-Meteo failure: verify cache or stale fallback handling.
23. Emergency brief: verify concise language, known hazards, missing/stale
    fields, and no unsupported medical or responder assertions.

## Failure-triage checklist

If a staging AI flow fails:

- Confirm the Lambda environment has the correct table and model IDs.
- Confirm Bedrock model access and regional availability.
- Check CloudWatch for fallback events, without logging raw transcripts.
- Confirm Cognito issuer, audience, `custom:userId`, and group claims.
- Confirm linked caregiver IDs match the exact Kavach user ID.
- Confirm Transcribe output bucket and pass-role configuration.
- Confirm Polly neural voice availability for `hi-IN` and `en-IN`.
- Confirm the voice bucket is private and signed URLs are not bypassed.
- Confirm the Step Functions execution ARN and duplicate execution naming.
- Confirm S3 report bucket permissions and signed-URL timeout.
- Confirm no real SNS phone target is used during smoke tests.
