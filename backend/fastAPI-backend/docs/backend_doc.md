# FastAPI Backend — API Reference

REST API for **Friends, Communities, Membership, Posts, Comments, and Votes**.
Interactive Swagger UI: `/api/docs`

---

## Authentication & Errors

- **Auth:** HS256 JWT (requires `sub` and `exp`) sent via `access_token` cookie or `Authorization: Bearer <token>`.
- **Access model:**
  - `GET /health` is public.
  - All `/api/*` endpoints require authentication (`401` otherwise).
  - **Discovery:** any authenticated user can list/search/view communities (`GET /api/communities*`) and join them.
  - **Member-only content:** viewing community members, reading/creating posts, reading/creating comments, and voting all require membership in that community (`403` otherwise).
- **Error format:** `{"detail": "<message>"}` (or `422` validation array).
  - Common statuses: `400` bad request, `401` unauthorized/inactive user, `403` forbidden, `404` not found, `409` conflict, `422` validation error, `503` database unavailable.
- **Localization (`lang` cookie):** error `detail` strings and action `message` strings are localized to English (`en`, default), French (`fr`), or Arabic (`ar`) based on the `lang` cookie.
- **Deleted users:** Retained content from deleted accounts exposes `username: "[deleted]"` and `profile_image: "default_image"`.

---

## Endpoints

### Health
| Method & Path | Auth | Summary | Response |
| --- | --- | --- | --- |
| `GET /health` | Public | Service + PostgreSQL health check | `200` `{"status": "ok"}` · `503` `{"status": "unhealthy"}` |

---

### Communities (`/api/communities`)
All routes require auth. Creating a community auto-adds the owner as a member (`member_count: 1`, `is_member: true`).

- **`name` rule:** `^[A-Za-z0-9][A-Za-z0-9_]{2,99}$` (3–100 chars, starts with letter/digit, letters/digits/`_` only).
- **`image` rule:** accepts a default/path (`<= 256` chars, default `"something"`) or a base64 `data:image/...;base64,...` URI (PNG, JPEG, or WebP, max 2 MiB decoded), saved to `COMMUNITY_IMAGES_DIR` and stored as `/imgs/communities/icons/{id}.{ext}`.

| Method & Path | Auth | Parameters / Body | Response & Errors |
| --- | --- | --- | --- |
| `POST /api/communities` | Auth | Body: `name`, `description` (`""`, max 2000), `image` (`"something"` or base64 data URI) | `201` `Community` · `400`, `401`, `409`, `422` |
| `GET /api/communities` | Auth | Query: `skip` (`0`), `limit` (`20`, `1..100`), `search` (substring on `name`); newest first | `200` `Community[]` · `401`, `422` |
| `GET /api/communities/created` | Auth | Query: `skip` (`0`), `limit` (`20`, `1..100`); communities owned by current user, newest first | `200` `Community[]` · `401`, `422` |
| `GET /api/communities/subscribed` | Auth | Query: `skip` (`0`), `limit` (`20`, `1..100`); communities joined by current user, recently joined first | `200` `Community[]` · `401`, `422` |
| `GET /api/communities/popular` | Auth | Query: `skip` (`0`), `limit` (`20`, `1..100`); recommended communities user is not a member of, sorted by `member_count DESC, post_count DESC` | `200` `Community[]` · `401`, `422` |
| `GET /api/communities/{community_id}` | Auth | Path: `community_id` | `200` `Community` · `401`, `404` |
| `PATCH /api/communities/{community_id}` | Owner | Path: `community_id`; Body: `name?`, `description?`, `image?` (at least 1 field) | `200` `Community` · `400`, `401`, `403`, `404`, `409`, `422` |
| `DELETE /api/communities/{community_id}` | Owner | Path: `community_id` (deletes posts, comments, votes, members, and saved image) | `204` · `401`, `403`, `404` |
| `POST /api/communities/{community_id}/join` | Auth | Path: `community_id` | `201` `{"message": "Joined community"}` · `401`, `404`, `409` |
| `DELETE /api/communities/{community_id}/leave` | Auth | Path: `community_id` (owner blocked) | `204` · `400`, `401`, `404` |
| `GET /api/communities/{community_id}/members` | Member | Path: `community_id`; Query: `skip` (`0`), `limit` (`20`, `1..100`), oldest first | `200` `CommunityMember[]` · `401`, `403`, `404`, `422` |

---

### Posts (`/api`)
Sorted newest first (`post_time DESC, id DESC`). Reading or creating posts requires community membership.

| Method & Path | Auth | Parameters / Body | Response & Errors |
| --- | --- | --- | --- |
| `POST /api/communities/{community_id}/posts` | Member | Path: `community_id`; Body: `title` (3–300 chars, single-line), `body` (3–10000 chars), trimmed | `201` `DiscussionPost` · `401`, `403`, `404`, `422` |
| `GET /api/communities/{community_id}/posts` | Member | Path: `community_id`; Query: `skip` (`0`), `limit` (`20`, `1..100`), `search` (`title` or `body`) | `200` `DiscussionPost[]` · `401`, `403`, `404`, `422` |
| `GET /api/posts/latest` | Auth | Query: `skip` (`0`), `limit` (`20`, `1..100`), `search` (`title` or `body`); latest posts by other users across joined communities | `200` `DiscussionPost[]` · `401`, `422` |
| `GET /api/posts/{post_id}` | Member | Path: `post_id` | `200` `DiscussionPost` · `401`, `403`, `404` |
| `PATCH /api/posts/{post_id}` | Author | Path: `post_id`; Body: `title?`, `body?` (at least 1 field; sets `edited: true`) | `200` `DiscussionPost` · `400`, `401`, `403`, `404`, `422` |
| `DELETE /api/posts/{post_id}` | Author | Path: `post_id` (deletes post, comments, votes) | `204` · `401`, `403`, `404` |

---

### Comments (`/api`)
Flat comments ordered oldest first (`post_time ASC, id ASC`). Reading or creating comments requires membership in the post's community.

| Method & Path | Auth | Parameters / Body | Response & Errors |
| --- | --- | --- | --- |
| `POST /api/posts/{post_id}/comments` | Member | Path: `post_id`; Body: `body` (1–5000 chars, trimmed) | `201` `Comment` · `401`, `403`, `404`, `422` |
| `GET /api/posts/{post_id}/comments` | Member | Path: `post_id`; Query: `skip` (`0`), `limit` (`20`, `1..100`) | `200` `Comment[]` · `401`, `403`, `404`, `422` |
| `PATCH /api/comments/{comment_id}` | Author | Path: `comment_id`; Body: `body` (1–5000 chars, trimmed; sets `edited: true`) | `200` `Comment` · `401`, `403`, `404`, `422` |
| `DELETE /api/comments/{comment_id}` | Author | Path: `comment_id` (deletes comment and its votes) | `204` · `401`, `403`, `404` |

---

### Votes (`/api/ugc`)
Polymorphic voting for both posts and comments via their `ugc_id`. Requires membership in the post/comment's community.

| Method & Path | Auth | Parameters / Body | Response & Errors |
| --- | --- | --- | --- |
| `PUT /api/ugc/{ugc_id}/vote` | Member | Path: `ugc_id`; Body: `{"up": true}` (`true` = upvote, `false` = downvote; idempotent & supports flipping) | `200` `VoteSummary` · `401`, `403`, `404`, `422` |
| `DELETE /api/ugc/{ugc_id}/vote` | Member | Path: `ugc_id` | `200` `VoteSummary` (`user_vote: null`) · `401`, `403`, `404` |

---

### Friends (`/api/friends`)
All routes require authentication.

| Method & Path | Parameters / Body | Response & Errors |
| --- | --- | --- |
| `GET /api/friends` | none | `200` `Peer[]` · `401` |
| `DELETE /api/friends/{peer_id}` | Path: `peer_id` | `204` · `401`, `404` |
| `POST /api/friends/requests` | Body: `{"recipient_id": int}` | `201` `{"message": "Friend request sent"}` · `400`, `401`, `404`, `409` |
| `GET /api/friends/requests/incoming` | none | `200` `FriendRequest[]` · `401` |
| `GET /api/friends/requests/outgoing` | none | `200` `FriendRequest[]` · `401` |
| `POST /api/friends/requests/{sender_id}/accept` | Path: `sender_id` | `201` `{"message": "Friend request accepted"}` · `401`, `404`, `409` |
| `DELETE /api/friends/requests/{other_user_id}` | Path: `other_user_id` (cancels outgoing or declines incoming) | `204` · `401`, `404` |

---

## Response Objects

### `Community`
```json
{
  "id": 1,
  "name": "general",
  "description": "General discussion",
  "image": "/imgs/communities/icons/1.png",
  "creation_date": "2026-12-21",
  "post_count": 12,
  "member_count": 5,
  "is_member": true,
  "owner": { "id": 1, "username": "alice", "profile_image": "default_image" }
}
```

### `CommunityMember`
```json
{
  "user": { "id": 1, "username": "alice", "profile_image": "default_image" },
  "members_since": "2026-12-21T12:00:00Z"
}
```

### `DiscussionPost`
```json
{
  "id": 10,
  "ugc_id": 42,
  "community_id": 1,
  "community_name": "general",
  "title": "Post title",
  "body": "Post body",
  "edited": false,
  "post_time": "2026-12-21T12:00:00Z",
  "update_time": "2026-12-21T12:00:00Z",
  "upvotes": 4,
  "downvotes": 1,
  "score": 3,
  "user_vote": true,
  "author": { "id": 1, "username": "alice", "profile_image": "default_image" }
}
```

### `Comment`
```json
{
  "id": 25,
  "ugc_id": 57,
  "post_id": 10,
  "body": "Comment body",
  "edited": false,
  "post_time": "2026-12-21T12:05:00Z",
  "update_time": "2026-12-21T12:05:00Z",
  "upvotes": 2,
  "downvotes": 0,
  "score": 2,
  "user_vote": null,
  "author": { "id": 2, "username": "bob", "profile_image": "default_image" }
}
```

### `VoteSummary`
```json
{
  "ugc_id": 42,
  "upvotes": 5,
  "downvotes": 1,
  "score": 4,
  "user_vote": true
}
```

### `Peer`
```json
{
  "id": 2,
  "username": "bob",
  "profile_image": "default_image",
  "bio": "Hello",
  "user_join_date": "2026-01-15",
  "friends_since": "2026-12-21T10:00:00Z"
}
```

### `FriendRequest`
```json
{
  "user_id": 3,
  "username": "carol",
  "profile_image": "default_image",
  "sent_at": "2026-12-21T11:30:00Z"
}
```
