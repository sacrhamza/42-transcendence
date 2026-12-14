# User presence events (Socket.IO)

The chat gateway sends peer online/offline status through `presence.snapshot` and `presence.updated`. Both are **Server → Client** events: listen with `socket.on(...)`; no client request or acknowledgement is required.

Use the default namespace `/`, Socket.IO path `/api/ws/`, and the `access_token` cookie for authentication. For messaging events, authentication errors, and token refresh/reconnection, see the [full Socket.IO reference](WEBSOCKET_FOR_CHAT_EVENTS.md).

## Payload type

```typescript
type PresenceResponse = {
  userId: string;
  online: boolean;
};
```

| Field | Meaning |
| --- | --- |
| `userId` | User ID serialized as a decimal string. Keep it as a string to preserve BIGINT precision. |
| `online` | `true` when the user's `user:<userId>` room contains at least one socket; otherwise `false`. |

Presence describes socket connectivity. There are no `idle`, `away`, `in-game`, or last-seen fields.

## `presence.snapshot`

Sent automatically to **the newly connected socket** after it joins its user and session rooms. Each new tab/device and each successful reconnection receives its own snapshot.

The payload is a plain `PresenceResponse[]`, without a wrapper:

```json
[
  { "userId": "102", "online": true },
  { "userId": "103", "online": false }
]
```

It contains the current status of the connecting user's peers from the `peers` table, in either side of the relationship. Deleted peer accounts are excluded. Pending peer requests and unrelated users are not included. A user without peers receives `[]`.

Replace the UI's peer-presence map with this snapshot. It is not broadcast to the user's other sockets.

## `presence.updated`

Sent to **all connected sockets of each peer** when a user's socket presence changes. The payload is one `PresenceResponse` object, without an array or wrapper.

Going online:

```json
{ "userId": "102", "online": true }
```

Going offline:

```json
{ "userId": "102", "online": false }
```

| Trigger | Peer notification |
| --- | --- |
| First socket connects | `online: true` after joining the user room. |
| Another tab/device connects while already online | No additional online notification; the new socket still receives its snapshot. |
| One socket disconnects while another remains | No offline notification. |
| Last socket disconnects | `online: false`. |

Token expiry, session revocation, and account deletion can disconnect sockets. The same last-socket rule applies; revoking one session does not mark the user offline if another session still has a socket connected.

## Frontend example

After HTTP login, register listeners **before** connecting so the initial snapshot is received. This example connects to the current page's origin; use the actual API origin if it differs, with cookies and CORS configured accordingly.

```typescript
import { io } from 'socket.io-client';

type PresenceResponse = { userId: string; online: boolean };

const socket = io(window.location.origin, {
  path: '/api/ws/',
  withCredentials: true,
  autoConnect: false,
});

// Missing entries mean unknown status, not necessarily offline.
const peerPresence = new Map<string, boolean>();

socket.on('presence.snapshot', (snapshot: PresenceResponse[]) => {
  peerPresence.clear();
  for (const peer of snapshot) {
    peerPresence.set(peer.userId, peer.online);
  }
  // Update UI state from peerPresence.
});

socket.on('presence.updated', (presence: PresenceResponse) => {
  peerPresence.set(presence.userId, presence.online);
  // Update UI state for presence.userId.
});

socket.on('disconnect', () => {
  peerPresence.clear();
  // Show unknown status until a fresh snapshot arrives.
});

socket.connect();
```

Register these listeners once, outside the `connect` handler. Missed updates are not replayed; a fresh snapshot rebuilds presence after reconnecting. Server-forced disconnections need an explicit reconnect; follow the [authentication lifecycle](WEBSOCKET_FOR_CHAT_EVENTS.md#connection-callbacks-and-minimal-browser-setup) for token refresh.

## Current behavior and limits

- There is no client event to set status, request another snapshot, subscribe to an arbitrary user, or manually join a room.
- Peer relationships are queried when snapshots/notifications are produced. Changing the peer list alone does not trigger a presence event.
- Presence lookup/notification failures are logged on the server. They do not emit a dedicated client error or retry the snapshot automatically.
- Presence is read from the current server's Socket.IO adapter rooms; no separate persisted status or cross-server lookup is implemented here.

Implementation: [ChatGateway](../src/chat/chat.gateway.ts), [PresenceService](../src/chat/presence.service.ts), and [PresenceResponse](../src/common/types/presence-response.type.ts).
