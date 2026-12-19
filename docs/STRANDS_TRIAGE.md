# KavachNight Strands Triage Integration

## Existing flow

`POST /triage/message` receives `incidentId` and a `TriageMessage`. The
handler calls `triageService.triageReply`, which loads triage history, runs
the Strands agent, persists the user and assistant messages, and adds an
AI-agent timeline event to the incident.

The existing request and response contract is unchanged:

```json
{
  "incidentId": "incident-123",
  "message": {
    "role": "user",
    "text": "I need help",
    "lang": "en",
    "at": "2026-12-20T03:34:44.161Z"
  }
}
```

```json
{
  "role": "assistant",
  "text": "Understood. Please remain in a safe place and wait for the approved safety process.",
  "lang": "en",
  "at": "2026-12-20T03:34:44.200Z"
}
```

## Architecture

`strandsTriage.ts` creates a Strands `Agent` backed by `BedrockModel`. The agent
has four controlled read-only tools:

- `get_environmental_risk_assessment`
- `check_user_safety_telemetry`
- `get_relevant_incident`
- `generate_emergency_brief`

The last tool only creates an in-memory context summary. It does not write S3,
call SNS, notify caregivers, or start the escalation workflow.

Strands returns a Zod-validated result containing classification, explicit-help
status, follow-up question, reply, optional emergency summary, and an
AI escalation *recommendation*. That recommendation is not a command.

## Safety boundary

The deterministic backend remains authoritative:

- incident opening uses the zero-spam risk policy;
- the Step Functions workflow controls each escalation stage;
- caregivers and responders are notified only by existing policy tasks;
- false-alarm and snooze updates short-circuit escalation;
- incident resolution remains controlled by backend handlers or policy tasks.

AI code must not gain DynamoDB, SNS, S3, or Step Functions execution authority.

## Failure behavior

- local mode uses deterministic classification;
- Bedrock access failure falls back deterministically;
- malformed or unvalidated agent output falls back deterministically;
- an eight-second default timeout prevents unbounded triage waits;
- failures are logged and the existing triage API remains available.
