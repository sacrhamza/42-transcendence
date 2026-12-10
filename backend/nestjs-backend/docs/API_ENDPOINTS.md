# REST endpoints

[Socket.IO events](WEBSOCKET_EVENTS.md) · [Project files](PROJECT_STRUCTURE.md)

Use the configured backend origin (localhost:4000 in the recorded test environment). JSON requests use `Content-Type: application/json`. Browser requests use `credentials: 'include'`; tokens are HttpOnly cookies, not response JSON or bearer headers. IDs are decimal strings. Unless listed, body, path and query parameters are **none**.

## Shared errors

Errors usually contain `statusCode`, `error` and `message`; validation messages are arrays:

```json
{"statusCode":400,"error":"Bad Request","message":["property extra should not exist"]}
```

| Status | Condition | Exact message or message pattern |
| --- | --- | --- |
| 400 | Extra JSON field | `property <field> should not exist` |
| 400 | Invalid DTO input | Field validation messages; route-specific examples below |
| 401 | Chat request without access cookie | `Missing access token` |
| 401 | Chat request with invalid/expired access token | `Invalid or expired access token` |
| 503 | Handled database failure in auth/chat routes | `Database temporarily unavailable` |
| 500 | Other handled database error | `An unexpected error occurred` |
| 500 | Unhandled runtime failure | `Internal server error` |

`<field>` is replaced by the submitted property name. These shared errors also apply to the relevant routes below.

## Authentication

### POST /api/auth/register

Request account registration and a verification email. The account is not created until verification.

- **Auth:** none.
- **Body:** `{"username":"chatreader","email":"reader@example.com","password":"<strong-password>"}`.
- **202:** `{"message":"check your email"}`. No login cookies.

Username/email are lowercased, not trimmed. Username: 2–50 characters, regex `^[a-zA-Z]+_?[A-Za-z0-9]+$`. Email: valid, max 50. Password: 8–100 characters, uppercase/lowercase/number/symbol, no whitespace or full username substring. The password-length error incorrectly says 50 although the limit is 100.

| Status | Condition | Exact message |
| --- | --- | --- |
| 400 | Invalid username format | `Username must start with letters, followed by letters or numbers, optionally separated by a single underscore` |
| 400 | Username too short/long | `Username must be at least 2 characters` / `Username must be at most 50 characters` |
| 400 | Invalid/oversized email | `Email must be a valid email address` / `Email must be at most 50 characters` |
| 400 | Weak password | `Password must be at least 8 characters and include an uppercase letter, a lowercase letter, a number, and a symbol` |
| 400 | Password whitespace / over 100 characters | `Password must not contain whitespace` / `Password must be at most 50 characters` |
| 400 | Password includes username, ignoring case | `Password must not contain username` |
| 400 | Missing/wrong-type field | `Username is required`, `Email is required`, `Password is required`; or `Username must be a string`, `Email must be a string`, `Password must be a string` |
| 409 | Existing username | `User already registered` or `Username already taken` |
| 409 | Existing email | `Email already registered` |
| 503 | Cannot store pending registration | `Registration service temporarily unavailable` |

### POST /api/auth/verify-email

Verify the emailed token and create a normal account. Login is a separate request.

- **Auth:** none.
- **Body:** `{"token":"<verification-token-from-email>"}`; required nonempty string.
- **201:** `{"msg":"User registered successfully","userId":"101"}`.

| Status | Condition | Exact message |
| --- | --- | --- |
| 400 | Missing/empty or non-string token | `Verification token is required` / `Token must be a string` |
| 400 | Token invalid, expired or already used | `Verification token is invalid or expired` |
| 500 | Competing verification creates a duplicate account | `An unexpected error occurred` |

Tokens expire after 15 minutes and are consumed before account creation succeeds. The email contains a GET link; a frontend landing page must extract the token and make this POST once. There is no GET verification endpoint.

### POST /api/auth/login

Log in a verified normal account and set authentication cookies.

- **Auth:** email/password.
- **Body:** `{"email":"reader@example.com","password":"<registered-password>"}`. Email must be valid; password a nonempty string. Login does not normalize email.
- **200:** `{"message":"Login successful"}`.
- **Cookies:** `access_token`: 5 minutes, path `/`; `refresh_token`: 7 days, path `/api/auth`. Both HttpOnly, Secure, SameSite=Strict.

| Status | Condition | Exact message |
| --- | --- | --- |
| 400 | Invalid/missing fields | `email must be an email`, `email should not be empty`, `password must be a string`, `password should not be empty` |
| 401 | Unknown email, unverified account or wrong password | `Invalid credentials` |
| 403 | Deactivated account | `Account deactivated` |

### POST /api/auth/refresh

Replace both cookies using the current refresh cookie. Refresh retains the original seven-day deadline.

- **Auth:** `refresh_token` cookie; access token may be expired. No body.
- **200:** `{"message":"Tokens is refreshed successful"}`.

| Status | Condition | Exact message |
| --- | --- | --- |
| 401 | Missing refresh cookie | `Missing refresh token` |
| 401 | Invalid/expired/reused token or inactive/mismatched session | `Invalid refresh token` |
| 401 | Another request already rotated the session | `Session expired or already rotated` |
| 401 | Refresh deadline reached before sending cookies | `Session expired` |

Use one shared refresh request for concurrent callers. Failure does not explicitly clear cookies.

### POST /api/auth/logout

Clear auth cookies; with a valid current refresh token, revoke that session and disconnect its existing sockets.

- **Auth:** optional `refresh_token` cookie. No body.
- **200:** `{"message":"Logout successful"}`; includes cookie-clearing headers.

| Status | Condition | Exact message |
| --- | --- | --- |
| 200 | Missing, invalid, expired, already deleted or stale refresh token | `Logout successful`; an active session may not have been deleted |
| 503 | Session deletion fails; cookies are not cleared | `Database temporarily unavailable` |

Other sessions remain active. **MVP limitation:** a retained access token remains usable for HTTP and new Socket.IO connections until its original expiration, at most five minutes after issuance.

### GET /api/auth/42

Start 42 login through browser navigation.

- **Auth:** none; provider authorization follows. No body/path/query parameters needed.
- **302:** redirect to 42 authorization; no JSON success body or application login cookies.
- **Edge cases:** provider denial parameters can produce **401** `Unauthorized`; unhandled provider/runtime failures produce **500** `Internal server error`.

### GET /api/auth/42/callback

Complete provider login and set the same auth cookies as normal login.

- **Auth:** provider flow; no existing application login required.
- **Query:** provider-supplied `code`, or provider error fields. No body/path parameters.
- **303:** redirect to `http://localhost:3001/feed`; no JSON success body.

| Status | Condition | Exact message/result |
| --- | --- | --- |
| 302 | No code or provider error | Redirect back to provider authorization |
| 401 | Provider denies authorization | `Unauthorized` |
| 403 | Existing local account is deactivated | `Account deactivated` |
| 500 | Provider exchange/profile fails | `Internal server error` |
| 500 | Duplicate account creation or other handled database error | `An unexpected error occurred` |

### POST /api/auth/forgot-password

Request an emailed password-reset link for a normal account.

- **Auth:** none.
- **Body:** `{"email":"reader@example.com"}`; required valid email, not normalized.
- **201:** `{"message":"A reset link has been sent to your email if it exists in our system"}`.

| Status | Condition | Exact message |
| --- | --- | --- |
| 400 | Invalid/missing email | `email must be an email` / `email should not be empty` |
| 404 | Email has no normal account | `No account found. Check your email address and try again.` |
| 503 | Cannot store reset token | `Password reset service temporarily unavailable` |

The link expires after 15 minutes. A 201 does not guarantee email delivery.

### POST /api/auth/reset-password

Consume the emailed reset token and set a new password. This does not log in or revoke existing sessions.

- **Auth:** reset token in JSON.
- **Body:** `{"token":"<reset-token-from-email>","newPassword":"<new-strong-password>"}`. Token: nonempty string, max 128. Password: 8–50 characters, uppercase/lowercase/number/symbol, no whitespace.
- **201:** `{"message":"Password has been reset successfully"}`.

| Status | Condition | Exact message |
| --- | --- | --- |
| 400 | Missing/wrong-type input | `<field> should not be empty` / `<field> must be a string`, for token or newPassword |
| 400 | Token too long | `token must be shorter than or equal to 128 characters` |
| 400 | Password too long, weak or contains whitespace | `newPassword must be shorter than or equal to 50 characters` / `newPassword is not strong enough` / `password must not contain whitespace` |
| 400 | Invalid/expired/used reset token | `Reset token is invalid or expired` |
| 400 | New password equals current password | `New password cannot be the same as the old password` |
| 404 | Account no longer exists | `User not found` |

The token is consumed even if a later check/update fails. The emailed GET link needs a frontend form that submits this POST.

## Chat

### GET /api/chat/conversations

List the authenticated user's conversations, newest last-message timestamp first.

- **Auth:** `access_token` cookie. No body/path/query parameters; no list pagination.
- **200:** array; empty result is `[]`.

```json
[
  {
    "conversationId": "201",
    "participant": {"id":"102","username":"chatreader","profileImage":"default_image","deleted":false},
    "lastMessage": {"id":"301","senderId":"101","content":"Hello","createdAt":"2026-12-06T09:00:00.000Z"}
  }
]
```

`participant.username` may be null; `lastMessage` may be null. `default_image` is a marker, not necessarily an image URL. Errors: shared **401/503/500** above.

### GET /api/chat/conversations/:conversation_id/messages

Read one conversation's messages, newest ID first.

- **Auth:** `access_token` cookie; caller must be a participant. No body.

| Parameter | Location | Accepted value |
| --- | --- | --- |
| `conversation_id` | Path, required | Positive decimal ID, no leading zero, max 9223372036854775807 |
| `limit` | Query, optional | 1–99; default 20 |
| `cursor` | Query, optional | Positive decimal message ID in the same BIGINT range; returns IDs strictly below it |

**200**, example with older messages remaining:

```json
{
  "messages": [{"id":"301","senderId":"101","content":"Hello","createdAt":"2026-12-06T09:00:00.000Z"}],
  "hasMore": true,
  "nextCursor": "301"
}
```

Follow `nextCursor` until `hasMore:false` and `nextCursor:null`. Empty history returns `messages:[]` with those final values. A valid cursor above existing IDs returns the newest page; one at/below the smallest ID returns an empty page. IDs may have gaps.

| Status | Condition | Exact message |
| --- | --- | --- |
| 400 | Invalid, zero, negative or overflowing conversation ID | `Invalid conversation ID` |
| 400 | Invalid limit, including 0, -1, 100, abc | `Invalid limit` |
| 400 | Invalid/zero/negative/overflowing cursor | `Invalid cursor` |
| 403 | Caller is not a participant | `Access denied` |
| 404 | Conversation does not exist | `Conversation not found` |

Shared **401/503/500** also apply. Send messages through [Socket.IO](WEBSOCKET_EVENTS.md), including to users who are not peers.

## User

No active User REST endpoints. `/me`, `/api/auth/user` and `/api/auth/users` are not registered.

## Swagger documentation

All are public, with no body/path/query parameters. They return documentation rather than application data.

| Method + URL | Success |
| --- | --- |
| `GET /swagger` | 200 HTML UI |
| `GET /swagger-json` | 200 OpenAPI JSON; excerpt: `{"info":{"version":"1.0"}}` |
| `GET /swagger-yaml` | 200 OpenAPI YAML |
