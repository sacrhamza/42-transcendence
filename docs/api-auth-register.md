# POST /api/auth/register — frontend integration

This guide describes the current source code for registration, including validation, success, errors, and retry behavior. Registration requests a verification email; the account is created later when the email is verified.

## Request

```http
POST /api/auth/register
Content-Type: application/json
```

```json
{
  "username": "alice",
  "email": "alice@example.com",
  "password": "SecurePass123!"
}
```

Authentication is not required. Submit only these three fields. Keep password confirmation in the frontend: sending `confirmPassword`, a role, or any other extra property causes `400`.

Use your configured backend origin. The default Nest port is `3000`, overridden by `NESTJS_PORT`. The controller already includes `/api`; the path is `/api/auth/register`.

## Field rules

| Field | Required type | Rules | Backend normalization |
| --- | --- | --- | --- |
| `username` | Nonempty string | 2–50 characters; only ASCII letters, numbers, and `_`, matching `/^[a-zA-Z0-9_]+$/` | Lowercased before validation and lookups; not trimmed |
| `email` | Nonempty string | Valid email according to `@IsEmail()`; maximum 50 characters | Lowercased before validation and lookups; not trimmed |
| `password` | Nonempty string | 8–50 characters; at least one lowercase letter, uppercase letter, number, and symbol; no whitespace; must not contain the full username, ignoring case | Preserved exactly |

- Missing fields, `null`, empty strings, numbers, arrays, and objects fail field validation. An empty/non-object request cannot substitute for the three required fields.
- Username spaces, tabs, line breaks, hyphens, dots, emoji, and accented letters fail the allowlist. All-numeric usernames and usernames containing only underscores are allowed if their length is valid.
- Leading/trailing email whitespace fails email validation. Any trimming done by the frontend must happen before submission.
- Password spaces, tabs, and line breaks fail even when the password is otherwise strong. Never silently trim or lowercase a password.
- Password strength is enforced by `@IsStrongPassword()` with `minLength: 8`, `minLowercase: 1`, `minUppercase: 1`, `minNumbers: 1`, and `minSymbols: 1`. Use ordinary examples such as `SecurePass123!` when communicating the requirements.
- The additional password check matches the **entire username as a substring**, ignoring case. For username `Alice`, `SuperALICE123!` fails. For username `ab`, `ZabCdef123!` also fails. It does not check the email address.
- DTO validation runs first. A password that is weak and contains the username returns DTO errors first; the custom username-in-password error is reached only after all fields pass DTO validation.

## Success: 202 Accepted

The exact response is:

```json
{
  "message": "check your email"
}
```

The key is **`message`**, and the status is **`202`**. At this point:

- A pending registration has been stored in Redis for **900 seconds / 15 minutes**, and the awaited verification-email send has completed without throwing.
- The account has not yet been created in PostgreSQL.
- The response contains no user ID, token, verification URL, or expiration timestamp.
- Registration creates no login session and sets no authentication cookies.
- SMTP acceptance does not guarantee inbox delivery. Show a “Check your email” screen and suggest checking spam.

The 15-minute lifetime starts when the pending record is stored, before the email send completes.

## Error response shapes

DTO validation returns an array in `message`, potentially containing several errors:

```json
{
  "message": [
    "username must be longer than or equal to 2 characters",
    "password is not strong enough"
  ],
  "error": "Bad Request",
  "statusCode": 400
}
```

Explicit service exceptions return a string in `message`:

```json
{
  "message": "Username already taken",
  "error": "Conflict",
  "statusCode": 409
}
```

Unhandled exceptions normally return:

```json
{
  "statusCode": 500,
  "message": "Internal server error"
}
```

Support both `string` and `string[]` for `message`; `error` is not always present. There are no custom machine-readable business error codes. Do not rely on the order of validation messages or assume that each field produces only one message.

## All DTO validation messages: 400 Bad Request

These are the current decorator messages. Multiple messages can describe the same invalid value. For example, a missing field can fail its type, length, format, and nonempty checks together.

| Field / condition | Exact message |
| --- | --- |
| Username missing, `null`, or empty | `username should not be empty` |
| Username is not a string | `username must be a string` |
| Username shorter than 2 characters | `username must be longer than or equal to 2 characters` |
| Username longer than 50 characters | `username must be shorter than or equal to 50 characters` |
| Username fails the allowlist | `Username must contain only letters, numbers, and underscores, without spaces` |
| Email missing, `null`, or empty | `email should not be empty` |
| Email is not a string | `email must be a string` |
| Email longer than 50 characters | `email must be shorter than or equal to 50 characters` |
| Email fails email validation | `email must be an email` |
| Password missing, `null`, or empty | `password should not be empty` |
| Password is not a string | `password must be a string` |
| Password longer than 50 characters | `password must be shorter than or equal to 50 characters` |
| Password fails any strength requirement, including minimum length | `password is not strong enough` |
| Password fails `/^\S+$/`, including an empty string | `password must not contain whitespace` |
| Any unsupported property, e.g. `confirmPassword` | `property confirmPassword should not exist` (property name varies) |

The whitespace message can appear for empty or non-string passwords as well. Read it together with the other validation messages.

## All explicit service errors

| HTTP status | Exact `message` | When it happens | Frontend handling |
| --- | --- | --- | --- |
| `400 Bad Request` | `Password must not contain username` | Validated password contains the full normalized username, ignoring case | Show a password error |
| `409 Conflict` | `User already registered` | Username exists in Redis set `names` | Show a username error |
| `409 Conflict` | `Username already taken` | Username exists in PostgreSQL `normal_users` | Show a username error |
| `409 Conflict` | `Email already registered` | Email exists in Redis set `mails` or PostgreSQL `normal_users` | Show an email error and offer login |
| `503 Service Unavailable` | `Database temporarily unavailable` | A username/email lookup catches `PrismaClientKnownRequestError` with code `P1001` | Show a temporary failure and allow a deliberate retry |
| `503 Service Unavailable` | `Registration service temporarily unavailable` | Writing the pending registration to Redis throws | Show a temporary failure and allow a deliberate retry |
| `500 Internal Server Error` | `An unexpected error occurred` | A username/email lookup throws any error outside its recognized `P1001` mapping | Show a general failure |
| `500 Internal Server Error` | Normally `Internal server error` | An uncaught exception, including token generation/hashing, password hashing, invalid/missing verification URL configuration, or verification-email sending | Show a general failure; a pending registration may already exist |

Only a `P1001` error recognized by the lookup handlers maps to the database `503`. Other errors, including a connection error not matching that class/code, map to the explicit `500` above. Do not assume all database outages produce `503`.

## Check order and conflicting inputs

The first reached failing stage determines the response:

1. Controller `ValidationPipe`: lowercase username/email, validate all fields, reject extra properties.
2. Reject password containing username.
3. If Redis is ready, read username membership from `names`, then email membership from `mails`. Each read error is caught independently and ignored. After the reads, report a username hit before an email hit.
4. Look up username in PostgreSQL; a match or lookup failure stops processing.
5. Look up email in PostgreSQL; a match or lookup failure stops processing.
6. Generate the verification token and hash the password.
7. Save pending data in Redis with its 15-minute TTL.
8. Build the verification URL and await sending the email.
9. Return `202` with `{ "message": "check your email" }`.

Consequences for the UI:

- Invalid input takes precedence over duplicate-account errors.
- A cache username hit returns `User already registered`; a database username hit returns `Username already taken`. Treat both as the same username conflict.
- If both cache entries match, the username error wins.
- A cache email hit can win before a database username conflict is checked.
- If both database values match and neither cache entry matches, the username error wins.
- One conflict response does not prove that the other field is available. Correcting one field can reveal another error on the next request.

## Other registration edge cases

| Situation | Current behavior / frontend implication |
| --- | --- |
| Username/email use different casing | Both are lowercased before duplicate checks and pending storage. Password casing stays significant. |
| Same request submitted again before verification | Pending records do not reserve a username/email. If the account is still absent, another request can return `202` and send another email. |
| Multiple verification emails exist | Every request has its own token and TTL. A new request does not invalidate previous tokens. Do not claim only the latest link works. |
| Concurrent requests use the same username/email | Several registration calls can succeed because creation happens later. Database uniqueness is enforced during verification. |
| Redis duplicate cache is unavailable or its read fails | Database checks still run. Registration still requires Redis for the pending write; a failed write produces `503`. |
| Redis cache has stale membership | A cache hit returns `409` without confirming the match in PostgreSQL. The response does not distinguish stale entries. |
| Verification-email sending fails after Redis storage | The request normally returns `500`; pending data remains until consumed or expired. There is no rollback. An ambiguous SMTP failure may still have delivered an email. |
| Browser times out, loses connection, or aborts the request | The backend may continue processing. The UI cannot infer whether an email was sent. Retrying can send another email. |
| Login attempted immediately after `202` | The pending registration is not an account. The user must verify before logging in. |
| Existing account is deactivated | Registration duplicate checks do not filter on the user's `deleted` flag; the existing normal-account username/email still conflicts. |
| Username belongs only to a 42 account | These database duplicate checks query `normal_users`; 42 usernames are in a separate table. They do not enforce cross-provider username uniqueness. A Redis `names` hit still takes precedence if present. |
| User wants another verification email | There is no dedicated resend endpoint in the auth controller. Repeating registration can generate another token while the username/email remain available. |
| User submits repeatedly | There is no registration-specific rate limiter in the current Nest controller/module. Disable the submit button while a request is in progress. |
| Browser cannot read the response | A network/CORS failure is a transport failure, not a structured registration error. Nest allows the configured `FRONTEND_URL` origin, defaulting to `http://localhost:5173`, with credentials enabled. |
| Body is malformed JSON or too large | The HTTP parser can reject the request before DTO validation (typically `400` for malformed JSON or `413` for a size limit). These are framework/infrastructure responses; do not depend on a field-error array or exact parser text. |
| Proxy is unavailable or returns HTML | Handle unknown statuses, non-JSON bodies, and unavailable responses with a general fallback. These are outside the explicit service error contract. |

## Completing registration: email verification

The email contains a link constructed from `NEST_URL` with this path:

```text
/api/auth/verify-email?token=<token-from-email>
```

`NEST_URL` must point to an origin reachable by the user. Nest's verification endpoint returns JSON directly; it does not redirect to a frontend page.

| Result of `GET /api/auth/verify-email?token=...` | Response / meaning |
| --- | --- |
| `201 Created` | `{ "msg": "User registered successfully", "userId": "1" }`; the account is now created. `userId` is a string. Verification uses `msg`, whereas registration uses `message`. Login remains a separate step. |
| `400` | `Verification token is required` for a missing/empty token |
| `400` | `Verification token is invalid or expired` for an unknown, expired, modified, or already consumed token |
| `409` | `Username or email already registered` when creation recognizes a database uniqueness conflict, for example after competing pending registrations |
| `503` | `Database temporarily unavailable` for a creation error recognized as Prisma `P1001` or `P1002` |
| `500` | `An unexpected error occurred` for other mapped database-creation errors; normally `Internal server error` for unhandled errors such as Redis read/delete failure |

Verification atomically reads and deletes the pending token **before** trying to create the account. A later database failure does not restore the token. Duplicate requests, automatic retries, and email scanners following the real API link can consume it. A lost verification response can mean the account was created even if a later request says the token is invalid. Offer login or a deliberate fresh registration as appropriate.

## Frontend handoff checklist

- Submit only `username`, `email`, and `password` as JSON, and prevent duplicate in-flight submissions.
- On `202`, show the email-verification screen; read `body.message`.
- On `400`, accept an array of validation messages or a single custom password message.
- On `409`, map both username messages to the username field and the email message to the email field.
- On `503`, show a temporary service failure with a deliberate retry action.
- On `500`, unknown statuses, non-JSON responses, or network failures, show a fallback without assuming the email was not sent.
- Keep the user unauthenticated until they verify and then log in.

## Sources and verification

This guide was checked against the current working-tree implementation. The DTO was exercised locally with the actual controller `ValidationPipe` options for valid input, lowercasing, missing/null/wrong-type/empty fields, field lengths, username punctuation/whitespace, invalid/spaced email, weak/spaced password, extra properties, and an array body. Database, Redis, SMTP, and full HTTP integration cases above were traced from source; they were not exercised against running services.

- [Route, status, and controller validation pipe](../backend/business-logic/src/auth/auth.controller.ts)
- [Registration flow and duplicate checks](../backend/business-logic/src/auth/auth.service.ts)
- [Field validation and transformations](../backend/business-logic/src/dto/RegisterDto.ts)
- [Username-in-password check](../backend/business-logic/src/auth/custom-func/lib.ts)
- [Pending registration and verification](../backend/business-logic/src/email-verification/email-verification.service.ts)
- [Database lookups, creation, and exception mapping](../backend/business-logic/src/users/user.service.ts)
- [Verification URL and mail sending](../backend/business-logic/src/mail/mail.service.ts)
- [Redis operations](../backend/business-logic/src/redis/redis.service.ts)
- [Bootstrap, port, and CORS](../backend/business-logic/src/main.ts)
- [Database uniqueness constraints](../backend/business-logic/prisma/schema.prisma)

The older [backend registration guide](../backend/business-logic/docs/api-auth-register.md) contains outdated details about the registration response key and username rules. Use the source-backed contract in this root-level guide for this handoff.
