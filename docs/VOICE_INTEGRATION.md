# Kavach Voice integration

## Architecture

1. The check-in UI records a short browser audio clip with `MediaRecorder`.
   Mock mode keeps the existing browser SpeechRecognition and speechSynthesis
   behavior.
2. The authenticated client creates a voice session. The API verifies that the
   requested incident belongs to the identity in the Cognito JWT, creates a
   check-in record, and returns a short-lived S3 presigned PUT URL.
3. The browser uploads the audio directly to S3, then calls the completion
   endpoint. The backend checks the object's content type and size before
   starting asynchronous Amazon Transcribe.
4. The status endpoint polls Transcribe, preserves its transcript and detected
   language, and passes the words to the existing Strands-backed triage service.
   The existing deterministic triage fallback remains active if Bedrock fails.
5. Amazon Polly creates an MP3 reply in Hindi or English. Text remains
   available if speech generation fails; otherwise the API returns a
   time-limited playback URL.
6. Only a deterministic explicit SOS/help check starts the existing authorized
   Step Functions workflow. AI recommendations do not authorize escalation.
   The existing policy tasks retain control over caregiver notifications,
   responder escalation, false alarms, and incident resolution.

Voice triage does not infer emotion from voice tone. It uses the transcript and
existing backend context only.

## HTTP contract

See the **Voice triage** section in [`API_CONTRACT.md`](./API_CONTRACT.md) for
requests and response examples. The endpoints are:

| Method | Path | Purpose |
| --- | --- | --- |
| `POST` | `/triage/voice/sessions` | Create session and signed S3 upload URL |
| `POST` | `/triage/voice/sessions/{sessionId}/complete` | Validate upload and start Transcribe |
| `GET` | `/triage/voice/sessions/{sessionId}` | Poll status and retrieve transcript/triage result |

Audio formats accepted by the service: `audio/webm`, `audio/wav`, `audio/x-wav`,
`audio/mpeg`, `audio/mp3`, `audio/mp4`, `audio/x-m4a`, `audio/ogg`,
`audio/flac`, and `audio/amr`. Maximum upload size defaults to 10 MiB.

## Authentication and ownership

Set both CDK context values when synthesizing/deploying:

```powershell
npm run synth -- -c cognitoJwtIssuer=https://cognito-idp.ap-south-1.amazonaws.com/ap-south-1_example `
  -c cognitoJwtAudience=your-cognito-app-client-id
npm run deploy -- -c cognitoJwtIssuer=https://cognito-idp.ap-south-1.amazonaws.com/ap-south-1_example `
  -c cognitoJwtAudience=your-cognito-app-client-id
```

Use the actual Cognito User Pool issuer and app-client audience for the deployed
region. The voice API maps `custom:userId` from the verified JWT to the Kavach
user record, falling back to JWT `sub` if that custom claim is not present.
Configure the user mapping so this value matches the user's ID in the
`KavachNight-Users` table. If the access token does not include `custom:userId`,
configure a Cognito pre-token-generation trigger to add it, or use `sub` only
when it already matches the Kavach user ID. The user ID in the JSON request is
not trusted.
Session reads/completion also verify ownership; other users receive 404.

When the authorizer is not configured, voice requests have no verified JWT
claims and the handler rejects them with 401. Other existing API routes are
outside this voice-specific authorizer change and still need their own
production authentication review.

## AWS resources, permissions, and configuration

The CDK stack provisions:

- A private, S3-managed encrypted, TLS-only voice bucket with public access
  blocked and a seven-day object-expiration lifecycle.
- A `KavachNight-VoiceSessions` DynamoDB table with TTL enabled.
- A Transcribe service role restricted to the voice bucket.
- The voice Lambda, API routes, and existing escalation state machine branch.

The voice Lambda needs these least-scope actions on the resources created by
the stack:

- `s3:PutObject`, `s3:GetObject`, `s3:HeadObject` on voice objects
  (plus bucket access required by the AWS SDK/CDK grant).
- `dynamodb:GetItem`, `dynamodb:PutItem`, `dynamodb:UpdateItem` on the voice
  session, user, incident, check-in, triage, and related existing tables.
- `transcribe:StartTranscriptionJob` and `transcribe:GetTranscriptionJob` for
  the `kn-voice-*` job name prefix.
- `iam:PassRole` only for the Transcribe access role, constrained to
  `transcribe.amazonaws.com`.
- `polly:SynthesizeSpeech`, `bedrock:InvokeModel`, and
  `states:StartExecution` for the existing escalation state machine.

The CDK voice Lambda role grants these actions; scope Bedrock/Polly resources
more narrowly where supported and required by the deployed account's policies.
Do not grant public bucket access or expose AWS credentials to the browser.

CDK populates the Lambda configuration. For SAM/local deployments, the
voice-related environment names are:

```env
AWS_REGION=ap-south-1
VOICE_SESSIONS_TABLE=KavachNight-VoiceSessions
VOICE_BUCKET=kavachnight-voice
VOICE_TRANSCRIBE_ROLE_ARN=arn:aws:iam::<account>:role/<transcribe-role>
VOICE_UPLOAD_EXPIRES_SECONDS=600
VOICE_PLAYBACK_EXPIRES_SECONDS=300
VOICE_MAX_AUDIO_BYTES=10485760
VOICE_RETENTION_DAYS=7
BEDROCK_MODEL_ID=anthropic.claude-3-5-haiku-20241022-v1:0
AI_TRIAGE_TIMEOUT_MS=8000
ESCALATION_STATE_MACHINE_ARN=arn:aws:states:<region>:<account>:stateMachine:<name>
```

## Audio privacy and retention

The source recording, Transcribe JSON, and Polly MP3 are private S3 objects.
S3 lifecycle expiration is seven days. The DynamoDB voice session uses a
seven-day TTL; DynamoDB TTL deletion is asynchronous and is not an exact-time
deletion guarantee. The transcript is stored with the voice-session result in
DynamoDB until that record expires. The service does not log raw audio or
transcript content. Upload URLs are valid for ten minutes and playback URLs for
five minutes by default.

Restrict the voice bucket's browser CORS `allowedOrigins` to the actual frontend
origin before production deployment. CORS is not an access-control substitute;
the bucket remains private and each upload/download is signed.
The retention period can be set consistently for both S3 and session TTL with
CDK context `-c voiceRetentionDays=<1-30>`; the default is seven days.

## Frontend steps

1. Deploy the backend with the Cognito issuer/audience configured and make sure
   the frontend stores the valid access token under
   `VITE_COGNITO_TOKEN_STORAGE_KEY` (default `cognito_access_token`).
2. Set `VITE_USE_MOCK=false` and `VITE_API_BASE_URL` to the deployed HTTP API.
3. Open an active check-in incident. The current demo `CheckinPage` still passes
   the hardcoded `user-delhi-01` and the check-in store's pending incident ID.
   The frontend owner must replace these demo values with the authenticated
   user's Kavach ID and that user's active incident before enabling real voice
   in production. The API replaces the supplied user ID with the verified JWT
   identity and verifies incident ownership.
4. Allow microphone access, record, and stop. The UI requests a session, uploads
   the Blob to the signed URL, submits it, and polls the session endpoint.
5. Display the original transcript and triage response. Render the returned
   `playbackUrl` in an audio control when present. Keep the text response and
   emergency-call option available when transcription or Polly fails.

The local backend returns 503 for deployed-AWS voice endpoints. Use
`VITE_USE_MOCK=true` for the existing browser speech demo; this does not
simulate Amazon Transcribe or Polly.

## Verification

From the repository root:

```powershell
npm --prefix backend run build
npm --prefix backend test
npm --prefix backend run synth
npm --prefix frontend run build
npm --prefix frontend run lint
```

Automated voice tests use injected/mocked AWS adapters and do not need live AWS
credentials.
