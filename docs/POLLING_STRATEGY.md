# Polling and realtime strategy

## Current strategy

`usePolling(fn, intervalMs)` is the current frontend strategy.

- Dashboard: 5 seconds
- Sidebar live incident count: 5 seconds
- Environment: 5 seconds
- Reports: 5 seconds
- It preserves the latest data while refreshing.
- It exposes `loading`, `error`, `data`, and `refresh`.

Use polling for demo/mock mode and for low-frequency operational data. Avoid
polling below 5 seconds unless the backend explicitly supports it.

## WebSocket/SSE replacement

For production live incident operations, replace polling with one event stream:

### Recommended: SSE

- Endpoint: `GET /events/stream`
- Events:
  - `incident.created`
  - `incident.updated`
  - `incident.acknowledged`
  - `environment.updated`
  - `checkin.responded`
- Keep `usePolling` as fallback for reconnects and degraded networks.

### Alternative: WebSocket

- URL: `wss://<api-host>/events`
- Subscribe by `userId`, `caregiverId`, and `region`.
- Send a client acknowledgement for critical incident updates.
- Preserve a REST refresh after reconnect to close missed-event gaps.

The frontend should keep the existing service functions and only replace the
transport adapter, so pages continue to receive the same typed domain data.
