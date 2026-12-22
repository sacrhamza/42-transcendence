# Frontend validation reference

## Common rules

- Required DTO strings must be nonempty. Whitespace-only strings satisfy the nonempty check unless another constraint rejects them.
- Lengths use the backend's `MinLength`/`MaxLength` semantics, counting surrogate pairs and presentation-selector sequences once. Password strength length uses UTF-16 code units; byte limits use UTF-8.
- All listed regexes use **no flags**. Lowercasing uses `toLowerCase()` before validation. Values are never trimmed.
- The auth/user DTO pipes and WebSocket DTO pipe reject undeclared fields. HTTP DTO validation errors use `VALIDATION_ERROR` with a translated message.
- Protected user/chat endpoints and WebSocket events require a valid `access_token` cookie. Refresh requires a string `refresh_token` cookie; logout accepts an optional refresh cookie.

**Strong password policy:** `IsStrongPassword({ minLength: 8, minLowercase: 1, minUppercase: 1, minNumbers: 1, minSymbols: 1 })`.

**Username exclusion:** The backend rejects the entire username appearing in a new password, using `password.toLocaleLowerCase().includes(username.toLocaleLowerCase())`. Partial matches alone are allowed. The error is HTTP 400 with translation key `auth.PASSWORD_CONTAINS_USERNAME`. Registration can check this locally; reset and change use the stored username. Passwords retain their original casing.

## Registration

`POST /api/auth/register`

| Field (type) | Required | Regex | Length | Other constraints | Normalization |
| --- | --- | --- | --- | --- | --- |
| `username` (string) | Yes | `/^[a-zA-Z]+[_-]?[A-Za-z0-9]+$/` | 2–75 | — | Lowercase |
| `email` (string) | Yes | — | Nonempty, max 50 | `IsEmail()` | Lowercase |
| `password` (string) | Yes | `/^\S+$/` | Min 8 (strength), max 72 | Strong password policy; 8–72 UTF-8 bytes; username exclusion | None |

**Backend-only:** Username and email availability are checked against Redis and the normal-user database.

## Login

`POST /api/auth/login`

| Field (type) | Required | Regex | Length | Other constraints | Normalization |
| --- | --- | --- | --- | --- | --- |
| `email` (string) | Yes | — | Nonempty, max 50 | `IsEmail()` | Lowercase |
| `password` (string) | Yes | — | Nonempty, no explicit max | Whitespace allowed | None |

**Backend-only:** Account must exist, be active and have a matching password hash.

## Forgot Password

`POST /api/auth/forgot-password`

| Field (type) | Required | Regex | Length | Other constraints | Normalization |
| --- | --- | --- | --- | --- | --- |
| `email` (string) | Yes | — | Nonempty, max 50 | `IsEmail()` | Lowercase |

**Backend-only:** Only an existing active normal account receives the reset email. Unknown or deleted accounts receive the generic success response.

## Reset Password

`POST /api/auth/reset-password`

| Field (type) | Required | Regex | Length | Other constraints | Normalization |
| --- | --- | --- | --- | --- | --- |
| `token` (string) | Yes | — | Nonempty, max 128 | Whitespace accepted by DTO | None |
| `newPassword` (string) | Yes | `/^\S+$/` | Min 8 (strength), max 72 | Strong password policy; 8–72 UTF-8 bytes | None |

**Backend-only:** Token must be valid, unused and unexpired (15 minutes). Account must be active. The new password must differ from the stored password under bcrypt comparison and pass username exclusion using the stored username. Token consumption occurs before these account and password checks.

## Verify Email

`POST /api/auth/verify-email`

| Field (type) | Required | Regex | Length | Other constraints | Normalization |
| --- | --- | --- | --- | --- | --- |
| `token` (string) | Yes | — | Nonempty, no explicit max | Whitespace accepted by DTO | None |

**Backend-only:** Token must be valid, unused and unexpired (15 minutes). It is consumed before account creation; account creation is subject to database uniqueness constraints.

## Update Profile

`PATCH /api/user/profile/me`

| Field (type) | Required | Regex | Length | Other constraints | Normalization |
| --- | --- | --- | --- | --- | --- |
| `username` (string) | Optional | `/^[a-zA-Z]+[_-]?[A-Za-z0-9]+$/` | 2–75 | Supplied empty value is invalid | Lowercase |
| `bio` (string) | Optional | — | 0–500 | Empty and whitespace-only strings allowed | None |

At least one field must be supplied. Omit unchanged fields; explicit `null` is rejected by the service.

**Backend-only:** Account must be active. A 42 account may update bio only; any supplied username is rejected, even if unchanged. Normal-user username uniqueness is checked.

### Profile lookup

`GET /api/user/profile/:id`

| Field (type) | Required | Regex | Length | Other constraints | Normalization |
| --- | --- | --- | --- | --- | --- |
| `id` (path string) | Yes | `/^[1-9][0-9]{0,18}$/` | 1–19 | 1–9223372036854775807 | Parsed as BigInt |

**Backend-only:** Target user must exist and be active. `GET /api/user/profile/me` and `DELETE /api/user/profile/me` require an authenticated active account and have no validated form fields.

## Search Users

`GET /api/user/profile/search?username=...`

| Field (type) | Required | Regex | Length | Other constraints | Normalization |
| --- | --- | --- | --- | --- | --- |
| `username` (query string) | Yes | `/^[a-zA-Z][a-zA-Z0-9_-]*$/` | 1–75 | Single-character and partial queries allowed | None |

**Backend-only:** Case-insensitive substring search, with literal underscore matching. Excludes the authenticated user and deleted accounts; returns at most 20 results.

## Change Password

`PATCH /api/user/password`

| Field (type) | Required | Regex | Length | Other constraints | Normalization |
| --- | --- | --- | --- | --- | --- |
| `currentPassword` (string) | Yes | — | Nonempty, no explicit max | Whitespace allowed | None |
| `newPassword` (string) | Yes | `/^\S+$/` | Min 8 (strength), max 72 | Strong password policy; 8–72 UTF-8 bytes | None |

**Backend-only:** Active normal account required; 42 accounts cannot change passwords. Current password must match the stored hash. The new password must differ under bcrypt comparison and pass username exclusion using the current stored username. Reset and change requests contain only their documented fields; the username is resolved on the server.

## Avatar Upload

`POST /api/user/profile/me/avatar` — multipart/form-data

| Field (type) | Required | Regex | Size | Other constraints | Normalization |
| --- | --- | --- | --- | --- | --- |
| `file` (file) | Yes | — | Max 2,097,152 bytes (2 MiB) | Exactly one file; MIME: `image/jpeg`, `image/png`, `image/webp` | None |

**Backend-only:** Valid active account required. The detected file-content MIME must be allowed and match the declared MIME. Empty or unrecognized content is rejected.

## Chat and WebSocket

### Conversations

`GET /api/chat/conversations` — no validated request fields. The server returns conversations for the authenticated user.

### Message history

`GET /api/chat/conversations/:conversation_id/messages`

| Field (type) | Required | Regex | Length | Other constraints | Normalization |
| --- | --- | --- | --- | --- | --- |
| `conversation_id` (path string) | Yes | `/^[1-9][0-9]{0,18}$/` | 1–19 | 1–9223372036854775807 | Parsed as BigInt |
| `limit` (query string) | Optional | `/^[1-9][0-9]?$/` | 1–2 | Integer 1–99; default 20 when omitted | Parsed as Number |
| `cursor` (query string) | Optional | `/^[1-9][0-9]{0,18}$/` | 1–19 | 1–9223372036854775807; omitted for initial page | Parsed as BigInt |

**Backend-only:** Conversation must exist and the authenticated user must be a participant. Cursor is an exclusive message-ID upper bound. Omit `limit` and `cursor` to use default behavior.

### WebSocket `sendMessage`

Socket.IO path `/api/ws/`.

| Field (type) | Required | Regex | Length | Other constraints | Normalization |
| --- | --- | --- | --- | --- | --- |
| `receiverId` (string) | Yes | `/^[1-9][0-9]*$/` | 1–19 | 1–9223372036854775807 | Parsed as BigInt |
| `message` (string) | Yes | `/\S/` | 1–2000 | At least one non-whitespace character; other whitespace allowed | None |

**Backend-only:** Receiver must exist and be active. Self-messaging is rejected. No peer relationship is required. Sender and conversation are derived by the server. The socket must have a valid unexpired access token. Validation failures are emitted as WebSocket exceptions.
