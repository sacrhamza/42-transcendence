# REST endpoints

[Chat Socket.IO events](WEBSOCKET_FOR_CHAT_EVENTS.md) · [Peer presence events](WEBSOCKET_FOR_PEERS_EVENTS.md) · [Project files](PROJECT_STRUCTURE.md)

Use the configured backend origin. Nest listens on `NESTJS_PORT`, default 3000; public proxy ports may differ. JSON requests use `Content-Type: application/json`. Browser requests use `credentials: 'include'`; tokens are HttpOnly cookies, not response JSON or bearer headers. IDs are decimal strings. Unless listed, body, path and query parameters are **none**.

Avatar upload uses **multipart/form-data**, not JSON: [POST /api/user/profile/me/avatar](#post-apiuserprofilemeavatar), with one image in the **`file`** field. Display the returned `profileImage` through [GET /uploads/:filename](#get-uploadsfilename), outside `/api`.

For cross-origin browser calls, the backend allows the `FRONTEND_URL` origin (default `https://localhost:8000`) with credentials. The login cookies are Secure and SameSite=Strict; use HTTPS and an origin setup that permits those cookies.

## Endpoint index

The four controllers declare 20 REST routes. Static image serving and Swagger are registered separately in `main.ts` and are included below. There is no global `/api` prefix: each controller declares its own path.

| Method | Path | Authentication | Purpose |
| --- | --- | --- | --- |
| POST | [/api/auth/register](#post-apiauthregister) | None | Request registration email |
| POST | [/api/auth/verify-email](#post-apiauthverify-email) | Verification token in body | Create the verified account |
| POST | [/api/auth/login](#post-apiauthlogin) | Email/password | Set login cookies |
| GET | [/api/auth/me](#get-apiauthme) | Access cookie | Check access-token validity |
| POST | [/api/auth/refresh](#post-apiauthrefresh) | Refresh cookiFe | Rotate tokens |
| POST | [/api/auth/logout](#post-apiauthlogout) | Optional refresh cookie | Log out the current session |
| GET | [/api/auth/42](#get-apiauth42) | None | Start 42 OAuth |
| GET | [/api/auth/42/callback](#get-apiauth42callback) | Provider flow | Complete 42 OAuth |
| POST | [/api/auth/forgot-password](#post-apiauthforgot-password) | None | Request password-reset email |
| POST | [/api/auth/reset-password](#post-apiauthreset-password) | Reset token in body | Set a new password |
| GET | [/api/chat/conversations](#get-apichatconversations) | Access cookie | List conversations |
| GET | [/api/chat/conversations/:conversation_id/messages](#get-apichatconversationsconversation_idmessages) | Access cookie | Read message history |
| GET | [/api/user/profile/me](#get-apiuserprofileme) | Access cookie | Read own profile |
| GET | [/api/user/profile/search](#get-apiuserprofilesearch) | Access cookie | Search users by username |
| GET | [/api/user/profile/:id](#get-apiuserprofileid) | Access cookie | Read a profile by ID |
| POST | [/api/user/profile/me/avatar](#post-apiuserprofilemeavatar) | Access cookie | Upload/replace profile image |
| PATCH | [/api/user/profile/me](#patch-apiuserprofileme) | Access cookie | Update username/bio |
| PATCH | [/api/user/password](#patch-apiuserpassword) | Access cookie | Change password |
| DELETE | [/api/user/profile/me](#delete-apiuserprofileme) | Access cookie | Delete own account |
| GET | [/health](#get-health) | None | Check backend dependencies |
| GET | [/uploads/:filename](#get-uploadsfilename) | None | Read an uploaded image |
| GET | [/swagger](#swagger-documentation) | None | Open Swagger UI |
| GET | [/swagger-json](#swagger-documentation) | None | Read OpenAPI JSON |
| GET | [/swagger-yaml](#swagger-documentation) | None | Read OpenAPI YAML |

## Shared errors

Authentication and user DTO validation errors return `status_code`, `code` and a translated `message` string. Other NestJS HTTP exceptions usually contain `statusCode`, `error` and `message`.

```json
{"status_code":400,"code":"VALIDATION_ERROR","message":"property extra should not exist"}
```

| Status | Condition | Exact message or message pattern |
| --- | --- | --- |
| 400 | Extra JSON field | `property <field> should not exist` |
| 400 | Invalid DTO input | Field validation messages; route-specific examples below |
| 401 | Protected request without access cookie | `Missing access token` |
| 401 | Protected request with invalid/expired access token | `Invalid or expired access token` |
| 503 | Handled database failure | `Database temporarily unavailable` |
| 500 | Other handled database error | `An unexpected error occurred` |
| 500 | Unhandled runtime failure | `Internal server error` |

`<field>` is replaced by the submitted property name. These shared errors also apply to the relevant routes below.

## Authentication

### POST /api/auth/register

Request account registration and a verification email. The account is not created until verification.

- **Auth:** none.
- **Body:** `{"username":"chatreader","email":"reader@example.com","password":"<strong-password>"}`.
- **202:** `{"message":"check your email"}`. No login cookies.

Username/email are lowercased, not trimmed. Username: 2–75 characters, regex `^[a-zA-Z]+[_-]?[A-Za-z0-9]+$`. Email: valid, max 50. Password: 8–72 characters and 8–72 UTF-8 bytes, uppercase/lowercase/number/symbol, no whitespace or full username substring. The DTO's character-length error is `Password must be at most 72 characters`; byte-length validation runs first and rejects oversized passwords.

| Status | Condition | Exact message |
| --- | --- | --- |
| 400 | Invalid username format | `Username must start with one or more ASCII letters, optionally followed by a single underscore or hyphen, then one or more ASCII letters or digits (0–9)` |
| 400 | Username too short/long | `Username must be at least 2 characters` / `Username must be at most 75 characters` |
| 400 | Invalid/oversized email | `Email must be a valid email address` / `Email must be at most 50 characters` |
| 400 | Weak password | `Password must be at least 8 characters and include an uppercase letter, a lowercase letter, a number, and a symbol` |
| 400 | Password whitespace (within the byte limit) | `Password must not contain whitespace` |
| 400 | Password outside 8–72 UTF-8 bytes | `Password must be between 8 and 72 bytes` |
| 400 | Password includes the entire registration username, ignoring case | `Password must not contain username` (`auth.PASSWORD_CONTAINS_USERNAME`) |
| 400 | Missing/wrong-type field | `Username is required`, `Email is required`, `Password is required`; or `Username must be a string`, `Email must be a string`, `Password must be a string` |
| 409 | Existing username | `User already registered` or `Username already taken` |
| 409 | Existing email | `Email already registered` |
| 503 | Cannot store pending registration | `Registration service temporarily unavailable` |

The registration form can check password inclusion against its username field locally. The service repeats the check with the shared case-insensitive substring helper; the original password is preserved for hashing. Reset and change-password use the same helper with the account username from the database.

### POST /api/auth/verify-email

Verify the emailed token and create a normal account. Login is a separate request.

- **Auth:** none.
- **Body:** `{"token":"<verification-token-from-email>"}`; required nonempty string.
- **201:** `{"message":"User registered successfully","userId":"101"}`.

| Status | Condition | Exact message |
| --- | --- | --- |
| 400 | Missing/empty or non-string token | `Verification token is required` / `Token must be a string` |
| 400 | Token invalid, expired or already used | `Verification token is invalid or expired` |
| 500 | Competing verification creates a duplicate account | `An unexpected error occurred` |

Tokens expire after 15 minutes and are consumed before account creation succeeds. The email contains a GET link; a frontend landing page must extract the token and make this POST once. There is no GET verification endpoint.

### POST /api/auth/login

Log in a verified normal account and set authentication cookies.

- **Auth:** email/password.
- **Body:** `{"email":"reader@example.com","password":"<registered-password>"}`. Email is required, lowercased before `IsEmail()` and limited to 50 characters, matching registration. Password is a nonempty string and retains its original value.
- **200:** `{"message":"Login successful"}`.
- **Cookies:** `access_token`: 5 minutes, path `/`; `refresh_token`: 7 days, path `/api/auth`. Both HttpOnly, Secure, SameSite=Strict.

| Status | Condition | Exact message |
| --- | --- | --- |
| 400 | Invalid/missing or non-string email | `Email must be a valid email address` / `Email is required` / `Email must be a string` |
| 400 | Email exceeds 50 characters | `Email must be at most 50 characters` |
| 400 | Invalid/missing password | `Password must be a string` / `Password is required` |
| 401 | Unknown email, unverified account or wrong password | `Invalid credentials` |
| 403 | Deactivated account | `Account deactivated` |

### GET /api/auth/me

Check whether the access token is valid. This does not return a profile or check current account/session state.

- **Auth:** `access_token` cookie. No body/path/query parameters.
- **200:** `{"message":"user authenticated !"}`.
- **401:** `Missing access token` / `Invalid or expired access token`.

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
- **303:** redirect to `/home` on the required `FRONTEND_URL` origin; no JSON success body.

| Status | Condition | Exact message/result |
| --- | --- | --- |
| 302 | No code or provider error | Redirect back to provider authorization |
| 401 | Provider denies authorization | `Unauthorized` |
| 403 | Existing local account is deactivated | `Account deactivated` |
| 500 | Missing/invalid `FRONTEND_URL` or provider exchange/profile fails | `Internal server error` |
| 500 | Duplicate account creation or other handled database error | `An unexpected error occurred` |

### POST /api/auth/forgot-password

Request an emailed password-reset link for an active normal account.

- **Auth:** none.
- **Body:** `{"email":"reader@example.com"}`; required email, lowercased before `IsEmail()` and limited to 50 characters, matching registration and login.
- **201:** `{"message":"A reset link has been sent to your email if it exists in our system"}`.

| Status | Condition | Exact message |
| --- | --- | --- |
| 400 | Invalid/missing or non-string email | `Email must be a valid email address` / `Email is required` / `Email must be a string` |
| 400 | Email exceeds 50 characters | `Email must be at most 50 characters` |
| 404 | Email has no normal account or the account is deleted | `No account found. Check your email address and try again.` |
| 503 | Cannot store reset token | `Password reset service temporarily unavailable` |

The link expires after 15 minutes. Deleted accounts receive no reset email. A 201 does not guarantee email delivery.

### POST /api/auth/reset-password

Consume the emailed reset token and set a new password. This does not log in or revoke existing sessions.

- **Auth:** reset token in JSON.
- **Body:** `{"token":"<reset-token-from-email>","newPassword":"<new-strong-password>"}`. Token: nonempty string, max 128. Password: 8–72 characters and 8–72 UTF-8 bytes, uppercase/lowercase/number/symbol, no whitespace. It must also exclude the account's complete username, ignoring case.
- **201:** `{"message":"Password has been reset successfully"}`.

| Status | Condition | Exact message |
| --- | --- | --- |
| 400 | Missing, null, non-string or oversized token | `token must be shorter than or equal to 128 characters` |
| 400 | Empty token | `token should not be empty` |
| 400 | Missing, null, non-string or empty password | `Password is required` / `Password must be a string` |
| 400 | Password whitespace | `Password must not contain whitespace` |
| 400 | Password too long or weak | `Password must be at most 72 characters` / `Password must be at least 8 characters and include an uppercase letter, a lowercase letter, a number, and a symbol` |
| 400 | Password outside 8–72 UTF-8 bytes | `Password must be between 8 and 72 bytes` |
| 400 | Invalid/expired/used reset token | `Reset token is invalid or expired` |
| 400 | New password equals current password | `New password cannot be the same as the old password` |
| 400 | New password includes the entire stored username, ignoring case | `Password must not contain username` (`auth.PASSWORD_CONTAINS_USERNAME`) |
| 404 | Account no longer exists or is deleted, including after token issuance | `User not found` |

Validation reports the first error per field. The server consumes the reset token, retrieves the normal account and checks password reuse before checking the stored username. The frontend validates password strength, length and whitespace locally; the username-inclusion check is backend-only and requires no username field. The new check returns the same translated NestJS HTTP 400 exception as registration. The token is consumed even if a later check/update fails, including deleted-account, same-password or username-inclusion rejection. A fresh token is needed for another attempt. The emailed GET link needs a frontend form that submits this POST.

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

`participant.username` may be null; `lastMessage` may be null. `default_image` is a marker, not necessarily an image URL. Errors: shared **401/503/500** above; missing authenticated request data returns **401** `Unauthorized`.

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

Shared **401/503/500** also apply. Send messages through [Socket.IO](WEBSOCKET_FOR_CHAT_EVENTS.md), including to users who are not peers.

## User

Shared **401/503/500** errors above also apply to these routes. PATCH bodies reject extra fields and report the first validation error per field.

### GET /api/user/profile/me

Read the authenticated normal or 42 account's profile.

- **Auth:** `access_token` cookie. No body/path/query parameters.
- **200:** `{"id":"101","username":"chatreader","profileImage":"default_image","bio":""}`.

`id` is a string; `username` may be null. `profileImage` and `bio` are strings. For `default_image`, display a frontend fallback; for `/uploads/<filename>`, resolve the path against the backend origin; a 42 account may initially have an absolute provider image URL. Change the image through [avatar upload](#post-apiuserprofilemeavatar), separately from the JSON profile update.

| Status | Condition | Exact message |
| --- | --- | --- |
| 401 | Verified token has no user ID | `User not authenticated` |
| 404 | Account does not exist or is deleted | `User not found` |

### GET /api/user/profile/search

Search normal and 42 accounts by username substring.

- **Auth:** `access_token` cookie. No body/path parameters.
- **200:** array containing only `id`, `username` and `profileImage`; no matches returns `[]`.

| Parameter | Location | Accepted value |
| --- | --- | --- |
| `username` | Query, required | String, 1–75 characters, regex `^[a-zA-Z][a-zA-Z0-9_-]*$` |

Start with an ASCII letter, followed by zero or more ASCII letters, digits, underscores or hyphens. Single-character searches and partial queries with repeated or trailing separators are accepted. Leading separators, whitespace and other symbols are rejected. Input is not trimmed or lowercased.

Search uses case-insensitive `contains` matching across both account types. The authenticated user and deleted accounts are excluded. Underscores are escaped for PostgreSQL and matched literally, not as single-character wildcards. Results contain at most 20 users, ordered by user ID ascending. There is no pagination; extra query parameters, including `limit` and `cursor`, are rejected.

Example request:

```http
GET /api/user/profile/search?username=ay HTTP/1.1
Cookie: access_token=<access-token>
```

**200**, example response:

```json
[
  {"id":"102","username":"Ayoub","profileImage":"default_image"},
  {"id":"105","username":"ay_ben","profileImage":"https://example.com/avatar.png"}
]
```

`id` is a string; `username` may be null according to the response type. `profileImage` is a string; `default_image` is a marker, not necessarily an image URL. An empty result is **200 OK** with `[]`, not 404.

For a literal underscore substring, use:

```http
GET /api/user/profile/search?username=ay_b HTTP/1.1
Cookie: access_token=<access-token>
```

This can match `ay_ben`, but not `ayxben`.

| Status | Condition | Exact message |
| --- | --- | --- |
| 400 | Missing or empty username | `Username is required` |
| 400 | Non-string username | `Username must be a string` |
| 400 | Invalid username format | `Username must start with a letter and contain only letters, numbers, underscores, or hyphens` |
| 400 | Username exceeds 75 characters | `Username must be at most 75 characters` |
| 400 | Extra query parameter | `property <field> should not exist` |
| 401 | Missing access cookie | `Missing access token` |
| 401 | Invalid/expired access token | `Invalid or expired access token` |
| 401 | Verified token has no user ID | `User not authenticated` |
| 503 | Database unreachable (handled Prisma P1001 error) | `Database temporarily unavailable` |
| 500 | Other handled search failure | `An unexpected error occurred` |
| 500 | Unhandled runtime failure | `Internal server error` |

Validation reports the first error per field. A single-letter query (`username=a`) is valid. Queries of 74 or 75 ASCII letters are valid; a query of 76 ASCII letters returns **400**:

```json
{"status_code":400,"code":"VALIDATION_ERROR","message":"Username must be at most 75 characters"}
```

### GET /api/user/profile/:id

Read another normal or 42 account's profile by ID; the caller may also request their own ID.

- **Auth:** `access_token` cookie. No body/query parameters.
- **200:** `{"id":"102","username":"chatreader","profileImage":"default_image","bio":""}`. Same field types as GET My Profile.

| Parameter | Location | Accepted value |
| --- | --- | --- |
| `id` | Path, required | Positive decimal ID, no leading zero, max 9223372036854775807 |

| Status | Condition | Exact message |
| --- | --- | --- |
| 400 | Invalid, zero, negative, leading-zero or overflowing ID | `Invalid user ID` |
| 404 | Target account does not exist or is deleted | `User not found` |

### POST /api/user/profile/me/avatar

Upload or replace the authenticated normal or 42 account's profile image.

- **Auth:** `access_token` cookie.
- **Body:** `multipart/form-data`, one file in the `file` field. No path/query parameters. Other form fields are not used.
- **201:** `{"profileImage":"/uploads/550e8400-e29b-41d4-a716-446655440000.png"}`. Only the image path is returned.

Accepted MIME types: `image/jpeg`, `image/png`, `image/webp`. The file size limit is 2 MiB (2,097,152 bytes). Multer buffers the file in memory; the service detects its binary signature with `file-type` and requires an allowed detected MIME type that matches the submitted MIME type. Renaming a file is insufficient; the original filename is not used for storage. This is signature detection, not a full image decode or re-encode.

Files are saved under `UPLOAD_DIR`, default `./uploads` relative to the process working directory, using a random UUID and the detected extension. The database stores `/uploads/<filename>`. After the database update succeeds, the previous local image is deleted when its path starts with `/uploads/` and contains a single filename. External images and default markers are not deleted. Old-image cleanup is best effort; failure does not fail the upload. A failed database update attempts to remove the new file.

```sh
curl -i -b 'access_token=<access-token>' -F 'file=@avatar.png;type=image/png' https://backend.example.test/api/user/profile/me/avatar
```

Browsers should send `FormData` with `credentials: 'include'` and let the browser set the multipart boundary. Do not set `Content-Type: application/json` or manually set `Content-Type: multipart/form-data` for this request. The field name must be `file`, not `avatar` or `profileImage`.

Browser upload example (call with a file selected from `<input type="file" accept="image/jpeg,image/png,image/webp">`):

```typescript
async function uploadAvatar(file: File, backendOrigin: string): Promise<string> {
  const form = new FormData();
  form.append('file', file);

  const response = await fetch(new URL('/api/user/profile/me/avatar', backendOrigin), {
    method: 'POST',
    credentials: 'include',
    body: form,
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(`Avatar upload failed (${response.status}): ${JSON.stringify(result.message ?? result)}`);
  }

  // Use this URL as the profile <img> src and update cached profile state.
  return new URL(result.profileImage, backendOrigin).href;
}
```

With Angular `HttpClient`, send the same `FormData` using `http.post<{ profileImage: string }>(url, form, { withCredentials: true })` and subscribe to the returned Observable. Any interceptor that sets JSON headers must skip `FormData` bodies. If the page and backend share a public origin, pass `window.location.origin` as `backendOrigin`; otherwise use the backend's public origin.

The upload response contains only `profileImage`, not the complete profile. Update the displayed image from that value, or reload [GET /api/user/profile/me](#get-apiuserprofileme). A **401** requires refreshing authentication or logging in before retrying. A **400** or **413** should show the returned validation error.

| Status | Condition | Exact message |
| --- | --- | --- |
| 400 | No file supplied | `Image is required` |
| 400 | Submitted MIME type is not allowed | `Avatar must be a JPEG, PNG, or WebP image` |
| 400 | Unrecognized/disallowed signature or MIME mismatch | `Invalid image format` |
| 400 | More than one file | `Too many files` |
| 400 | Wrong file field | `Unexpected file field - <field>` |
| 413 | File size limit reached | `File too large` |
| 401 | Missing/invalid/expired access cookie | `Missing access token` / `Invalid or expired access token` |
| 401 | Verified token has no user ID | `User not authenticated` |
| 404 | Account missing/deleted, including during update | `User not found` |
| 500 | Directory creation or file write fails | `Failed to save profile image` |
| 503 | Handled database P1001 error | `Database temporarily unavailable` |
| 500 | Other handled database error | `An unexpected error occurred` |

Malformed multipart requests may also return 400 parser errors, such as `Multipart: Boundary not found`.

### GET /uploads/:filename

Read an uploaded file publicly. Registered as static file middleware in `main.ts`, outside `/api`.

- **Auth:** none. No body/query parameters required.
- **Path:** `filename` is the stored filename returned by avatar upload.
- **200:** file bytes with the static server's content type, not JSON.
- **404:** file does not exist; normal Nest error response such as `{"statusCode":404,"error":"Not Found","message":"Cannot GET /uploads/missing.png"}`.

Resolve relative `profileImage` paths against the backend origin. For example, `/uploads/550e8400-e29b-41d4-a716-446655440000.png` becomes `https://backend.example.test/uploads/550e8400-e29b-41d4-a716-446655440000.png`, with no `/api` segment. When using a reverse proxy, route `/uploads/` to the backend as well as `/api/`; a successful upload does not itself verify that the public image URL is reachable.

Uploaded files are public to anyone with their URL. Preserve `UPLOAD_DIR` with writable persistent storage in deployment and make it available to every backend instance serving those URLs. This is a deployment requirement; the upload code does not configure Docker volumes. Database persistence alone does not preserve image files.

### PATCH /api/user/profile/me

Update the authenticated account's profile. Only normal accounts can change their username.

- **Auth:** `access_token` cookie.
- **Body:** `{"username":"chatreader2","bio":"Hello"}`; all fields optional, but at least one is required.
- **200:** `{"id":"101","username":"chatreader2","profileImage":"/uploads/550e8400-e29b-41d4-a716-446655440000.png","bio":"Hello"}`. Same field types as GET My Profile.

Omitted fields remain unchanged; explicit null is rejected. Username: string, 2–75 characters, regex `^[a-zA-Z]+[_-]?[A-Za-z0-9]+$`, lowercased before validation and storage, not trimmed. Normal accounts may submit their current username. Bio: string, max 500; `""` clears it. `profileImage` is response-only here; upload images through the avatar endpoint. 42 accounts may update bio, but submitting any valid username is rejected even if unchanged.

| Status | Condition | Exact message |
| --- | --- | --- |
| 400 | Empty body | `No fields provided for update` |
| 400 | Any profile field is null | `Profile fields cannot be null` |
| 400 | Empty or too-short username | `Username must be at least 2 characters` |
| 400 | Non-string username | `Username must be a string` |
| 400 | Invalid username format | `Username must start with one or more ASCII letters, optionally followed by a single underscore or hyphen, then one or more ASCII letters or digits (0–9)` |
| 400 | Username exceeds 75 characters | `Username must be at most 75 characters` |
| 400 | Bio exceeds 500 characters or is not a string | `bio must be shorter than or equal to 500 characters` |
| 400 | Submitted `profileImage` or another extra field | `property <field> should not exist` |
| 401 | Verified token has no user ID | `User not authenticated` |
| 403 | 42 account submits a username | `42 users cannot change their username` |
| 404 | Account does not exist or is deleted | `User not found` |
| 409 | Another normal account already has the username | `Username already in use` |

The username uniqueness check/update also handles competing claims. Redis username-cache updates are best effort; a cache failure does not undo a successful database update.

### PATCH /api/user/password

Change the authenticated normal account's password using its current password.

- **Auth:** `access_token` cookie.
- **Body:** `{"currentPassword":"<current-password>","newPassword":"<new-strong-password>"}`; both required strings.
- **200:** `{"message":"Password updated successfully"}`.

Current password: nonempty string, with no length/strength validation. New password: 8–72 characters and 8–72 UTF-8 bytes, uppercase/lowercase/number/symbol, and no whitespace. After body validation and current-password verification, the service checks password reuse, then rejects any new password containing the authenticated account's entire stored username ignoring case. It hashes the original new password if these checks pass. The frontend validates the password fields locally; the username check is backend-only and uses the database record. The request requires no username field. No authentication cookies are changed and existing sessions are not revoked.

| Status | Condition | Exact message |
| --- | --- | --- |
| 400 | Missing, null or empty current password | `Current password is required` |
| 400 | Non-string current password | `Current password must be a string` |
| 400 | Missing, null, non-string or empty new password | `New password is required` / `New password must be a string` |
| 400 | New password length or byte-length violation | `Password must be at most 72 characters` / `Password must be between 8 and 72 bytes` |
| 400 | New password whitespace | `Password must not contain whitespace` |
| 400 | Weak new password | `Password must be at least 8 characters and include an uppercase letter, a lowercase letter, a number, and a symbol` |
| 400 | New password equals current password | `New password cannot be the same as the old password` |
| 400 | New password includes the entire stored username, ignoring case | `Password must not contain username` (`auth.PASSWORD_CONTAINS_USERNAME`) |
| 401 | Missing user ID / wrong current password | `User not authenticated` / `Current password is incorrect` |
| 403 | 42 account attempts a password change | `42 users cannot change their password` |
| 404 | Account does not exist or is deleted | `User not found` |

### DELETE /api/user/profile/me

Soft-delete the authenticated normal or 42 account and remove its refresh sessions in one transaction. The user record, identity/profile fields and existing content remain stored. Existing sockets for that user are disconnected after the transaction succeeds.

- **Auth:** `access_token` cookie. No body/path/query parameters required; body/query IDs are ignored and cannot select another account.
- **200:** `{"message":"Account deleted successfully"}`.
- **Cookies:** clears `access_token` at path `/` and `refresh_token` at path `/api/auth`.

| Status | Condition | Exact message |
| --- | --- | --- |
| 401 | Verified token has no user ID | `User not authenticated` |
| 404 | Account does not exist, is already deleted or another deletion wins | `User not found` |

Only `users.deleted` changes to true; credentials, username, email, bio and image remain unchanged. Repeating deletion returns 404. Concurrent deletion requests allow one success; losing requests return 404.

**MVP limitations:** cookie clearing and session deletion do not revoke retained access JWTs before their original expiry, at most five minutes after issuance. The HTTP/Socket.IO guards do not check current user/session state; retained tokens can still read chat/other profiles, reconnect and send to active users. Deletion is not serialized with login, refresh, password changes/resets or chat writes: in-flight operations may finish afterward. A concurrent login can create a session after cleanup, and refresh does not check whether the account is deleted.

## Health Check

### GET /health

Check backend readiness for DevOps. PostgreSQL runs `SELECT 1` and Redis runs `PING`; both checks run concurrently. NestJS reports `up` when it serves the response.

- **Auth:** none. No body/path/query parameters.
- **200:** both dependencies respond successfully.

```json
{"status":"healthy","services":{"nestjs":"up","postgresql":"up","redis":"up"}}
```

**503**, example when PostgreSQL is unavailable:

```json
{"status":"unhealthy","services":{"nestjs":"up","postgresql":"down","redis":"up"}}
```

Each failed dependency reports `down`; a successful dependency reports `up`. Redis-only failure returns:

```json
{"status":"unhealthy","services":{"nestjs":"up","postgresql":"up","redis":"down"}}
```

If both fail, the same **503** response contains `postgresql:"down"` and `redis:"down"`. These responses use the health object directly, without the shared error envelope.

Use the configured backend origin:

```sh
curl -i https://backend.example.test/health
```

## Swagger documentation

All are public, with no body/path/query parameters. They return documentation rather than application data.

| Method + URL | Success |
| --- | --- |
| `GET /swagger` | 200 HTML UI |
| `GET /swagger-json` | 200 OpenAPI JSON; excerpt: `{"info":{"version":"1.0"}}` |
| `GET /swagger-yaml` | 200 OpenAPI YAML |
