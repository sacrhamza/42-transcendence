# Socket.IO events

[REST endpoints](API_ENDPOINTS.md) · [Project files](PROJECT_STRUCTURE.md)

Use Socket.IO client 4.x, default namespace `/` and path `/api/ws/`. Authentication uses the **access_token cookie**; `auth.token` and bearer headers are not supported. Browsers send permitted cookies automatically and cannot read HttpOnly tokens or set a Cookie header manually.

## sendMessage

**Client → Server.** Send a private message to an existing, active user; a peer relationship is not required.

Payload:

```json
{"receiverId":"102","message":"Hello"}
```

`receiverId`: string, positive decimal, no leading zeros, at most 9223372036854775807. `message`: string, 1–2000 characters, not whitespace-only. Extra fields are rejected; do not send senderId.

Success acknowledgement:

```json
{"success":true,"message":{"id":"301","conversationId":"201","senderId":"101","content":"Hello","createdAt":"2026-12-06T09:00:00.000Z"}}
```

The sender gets the ack; the receiver gets receiveMessage. Offline receivers can retrieve the saved message through REST history. Errors use `exception`, not a guaranteed failure ack. An ack timeout can occur after saving: reconcile history before resending.

## receiveMessage

**Server → Client.** Incoming saved message, delivered to all connected sockets of the receiver. No acknowledgement required; the sender's other sockets do not receive an outgoing echo.

```json
{"id":"301","conversationId":"201","senderId":"101","content":"Hello","createdAt":"2026-12-06T09:00:00.000Z"}
```

Keep IDs as strings, deduplicate by persisted message ID, render content as text and refresh history after reconnecting. There is no missed-event replay or delivery/read receipt.

## presence.snapshot

**Server → Client.** Sent automatically to each newly connected socket with the current online/offline status of its user's non-deleted peers. The payload is an array; users without peers receive `[]`.

```json
[{"userId":"102","online":true},{"userId":"103","online":false}]
```

Replace the local presence map on each snapshot. See the [presence integration guide](WEBSOCKET_FOR_PEERS_EVENTS.md) for lifecycle rules and a frontend example.

## presence.updated

**Server → Client.** Sent to all connected sockets of a user's peers when the first socket connects or the last socket disconnects. Additional tabs/devices do not cause an offline transition while another socket remains connected.

```json
{"userId":"102","online":true}
```

`userId` is a string; `online` is a boolean. Update that user's entry in the local presence map. No acknowledgement is required for either presence event, and no client event exists to set or query status.

## auth_expired

**Server → Client.** The connected socket's access token expired. No acknowledgement required.

```json
{"message":"Access token expired"}
```

The server disconnects immediately afterward. Refresh over HTTP, then explicitly reconnect; HTTP refresh alone does not renew an existing socket. Logout disconnection does not emit auth_expired.

## exception

**Server → Client.** A send/validation/authentication operation failed. No acknowledgement required and no per-message correlation ID is supplied.

Possible payloads:

```json
{"status":"error","message":"Receiver not found"}
```

```json
{"statusCode":400,"message":"You cannot send a message to yourself"}
```

Validation errors instead contain a `message` array of field error objects with `property` and `constraints`. Diagnostic fields such as target/value/cause may also appear. Handle all forms; serialize sends if matching exceptions to pending messages.

| Condition | Exact message / statusCode when supplied |
| --- | --- |
| Missing authenticated socket data | `Unauthorized` |
| Event sent with expired access data | `Access token expired` |
| Invalid receiver format | `Receiver ID must be a positive integer` |
| Non-string receiver/message | `receiverId must be a string` / `message must be a string` |
| Receiver longer than 19 characters | `receiverId must be shorter than or equal to 19 characters` |
| Receiver exceeds BIGINT range | `Invalid receiver ID` |
| Receiver missing or deleted | `Receiver not found` |
| Sending to self | 400: `You cannot send a message to yourself` |
| Empty/whitespace-only content | `message should not be empty` / `Message cannot contain only whitespace` |
| Content exceeds 2000 characters | `message must be shorter than or equal to 2000 characters` |
| Extra field | `property <field> should not exist` |
| Handled database outage | 503: `Database temporarily unavailable` |
| Other handled database failure | 500: `An unexpected error occurred` |

These statusCode values are Socket.IO payload fields, not HTTP responses.

## Connection callbacks and minimal browser setup

| Callback | Meaning / data |
| --- | --- |
| `connect` | Connection accepted; no application payload |
| `connect_error` | Error.message: `Missing access token` or `Invalid or expired access token`; transport errors can also occur |
| `disconnect` | Reason string; `io server disconnect` follows expiration, session logout or account deletion |

After a successful [HTTP login](API_ENDPOINTS.md), connect using cookies. Replace the example origin with the actual API origin; cookie/HTTPS/proxy rules must allow the connection.

```typescript
import { io } from 'socket.io-client';

const API_ORIGIN = 'https://backend.example.test';
const socket = io(API_ORIGIN, {
  path: '/api/ws/',
  withCredentials: true,
  transports: ['websocket'],
  autoConnect: false,
  reconnection: false,
});

let signedOut = false;
let retried = false;
let refreshing: Promise<void> | undefined;

function refreshAndReconnect(): Promise<void> {
  if (signedOut) return Promise.resolve();
  if (refreshing) return refreshing;
  retried = true;
  socket.disconnect();
  refreshing = (async () => {
    const response = await fetch(`${API_ORIGIN}/api/auth/refresh`, {
      method: 'POST', credentials: 'include',
    });
    if (!response.ok) throw new Error(`Refresh failed: HTTP ${response.status}`);
    if (!signedOut) socket.connect();
  })().finally(() => { refreshing = undefined; });
  return refreshing;
}

socket.on('connect', () => { retried = false; });
socket.on('auth_expired', () => { void refreshAndReconnect().catch(console.error); });
socket.on('connect_error', error => {
  const authError = ['Missing access token', 'Invalid or expired access token']
    .includes(error.message);
  if (authError && !retried && !signedOut) {
    void refreshAndReconnect().catch(console.error);
  } else console.error(error.message);
});
socket.on('receiveMessage', message => { /* Upsert message.id in the UI. */ });
socket.on('exception', error => { /* Display string/array/object error safely. */ });
socket.connect();
```

Refresh 401 requires login; other failures need an explicit retry/error state. Share the refresh promise with HTTP callers to avoid competing rotations. Register listeners once. Before logout, set signedOut=true, wait for any refresh, disconnect and call HTTP logout. Do not automatically reconnect on every server disconnect. The access-token-after-logout limitation is documented once in [REST logout](API_ENDPOINTS.md#post-apiauthlogout).

`session.revoked` and `user.deleted` are internal to the backend, not client Socket.IO events. Presence is pushed through `presence.snapshot` and `presence.updated`. No room-join, typing, group-chat or socket-refresh event exists.
