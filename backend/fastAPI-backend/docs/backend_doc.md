# FastAPI Backend — Frontend Integration Guide

This service handles **Friends, Communities, Community Membership, Posts, Comments, and Votes**.
*(Auth, user profiles, avatar uploads, and chat/WebSockets are handled by the NestJS backend.)*

---

## 1. Key Integration Notes for Angular

1. **Auth & Cookies (`withCredentials: true`):**
   - Pass `{ withCredentials: true }` on **all** requests (or at least all protected ones), just like `FriendsService` already does.
   - FastAPI reads the same `access_token` HttpOnly cookie set by NestJS (or `Authorization: Bearer <token>`).
   - **Rule of thumb:** `GET` endpoints for communities, members, posts, and comments are **public**; all writes (`POST`, `PATCH`, `PUT`, `DELETE`) and **all** `/api/friends*` endpoints require auth (`401` if missing/expired).
   - If you get `401`, call NestJS `POST /api/auth/refresh` and retry once (same pattern as `Auth.checkAuth()`).

2. **Error Shape Differs from NestJS (`detail` vs `message`):**
   - NestJS returns `{ message: "..." }`.
   - **FastAPI returns `{ detail: "..." }`** for `400`, `401`, `403`, `404`, `409`.
   - For `422` validation errors, FastAPI returns `{ detail: [{ loc: [...], msg: "...", type: "..." }] }`.
   - In your toast/error handler, read `err.error?.detail` (checking `typeof detail === 'string'` vs array for `422`).

3. **Two IDs on Posts & Comments (`id` vs `ugc_id`):**
   - Posts and comments have **both** `id` and `ugc_id`.
   - Use **`id`** for `/api/posts/{post_id}`, `/api/posts/{post_id}/comments`, `/api/comments/{comment_id}`.
   - Use **`ugc_id`** for voting: `PUT /api/ugc/{ugc_id}/vote` and `DELETE /api/ugc/{ugc_id}/vote`.

4. **User IDs & Deleted Users:**
   - **Type difference:** NestJS `UserService.userData()?.id` is a `string`, while FastAPI returns user IDs as `number` (`owner.id`, `author.id`, `user.id`). Compare with `Number(userService.userData()?.id) === post.author.id` to show Edit/Delete buttons.
   - **Deleted users:** When a user deletes their account, their communities/posts/comments stay visible with `username: "[deleted]"` and `profile_image: "default_image"`.
   - **Image fallbacks:** Handle `profile_image === "default_image"` (e.g., Dicebear/default avatar) and community `image === "something"` (default placeholder) in the UI.

5. **Membership Rules:**
   - Creating a community automatically makes the creator a member (`member_count` starts at `1`).
   - A community owner **cannot** leave their own community (`400`); they can only delete it.
   - A user **must be a member** of a community to create a post or comment in it (`403` otherwise — good cue to prompt them to click **Join**).

6. **Swagger & Proxy Note:**
   - Interactive Swagger UI is at `/api/docs` (or `/docs` directly on the FastAPI container).
   - **Nginx heads-up:** Verify Nginx proxies `/api/ugc/` alongside `/api/(friends|communities|posts|votes|comments)` so vote requests reach FastAPI.

---

## 2. TypeScript Interfaces (Ready for Angular)

```ts
export interface UserSummary {
  id: number;
  username: string;
  profile_image: string;
}

export interface Community {
  id: number;
  name: string;
  description: string;
  image: string;
  creation_date: string; // YYYY-MM-DD
  post_count: number;
  member_count: number;
  owner: UserSummary;
}

export interface CommunityMember {
  user: UserSummary;
  members_since: string; // ISO 8601 datetime
}

export interface DiscussionPost {
  id: number;
  ugc_id: number; // use this for /api/ugc/{ugc_id}/vote
  community_id: number;
  community_name: string;
  title: string;
  body: string;
  edited: boolean;
  post_time: string;   // ISO 8601 datetime
  update_time: string; // ISO 8601 datetime
  upvotes: number;
  downvotes: number;
  score: number;
  author: UserSummary;
}

export interface PostComment {
  id: number;
  ugc_id: number; // use this for /api/ugc/{ugc_id}/vote
  post_id: number;
  body: string;
  edited: boolean;
  post_time: string;   // ISO 8601 datetime
  update_time: string; // ISO 8601 datetime
  upvotes: number;
  downvotes: number;
  score: number;
  author: UserSummary;
}

export interface VoteSummary {
  ugc_id: number;
  upvotes: number;
  downvotes: number;
  score: number;
  user_vote: boolean | null; // true = upvoted, false = downvoted, null = no vote
}

export interface Peer {
  id: number;
  username: string;
  profile_image: string;
  bio: string;
  user_join_date: string; // YYYY-MM-DD
  friends_since: string;  // ISO 8601 datetime
}

export interface FriendRequest {
  user_id: number;
  username: string;
  profile_image: string;
  sent_at: string; // ISO 8601 datetime
}
```

---

## 3. Endpoints

### Health
| Method & Path | Auth | Response |
| --- | --- | --- |
| `GET /health` | Public | `200` `{"status": "ok"}` |

---

### Communities (`/api/communities`)
Sorted newest first (`creation_date DESC, id DESC`).

| Method & Path | Auth | Params / Body | Response & Status | Errors |
| --- | --- | --- | --- | --- |
| `POST /api/communities` | Auth | Body: `{ name: string (3..100, trimmed), description?: string (max 2000, default ""), image?: string (max 256, default "something") }` | `201` `Community` (`member_count: 1`) | `401`, `409` duplicate name, `422` |
| `GET /api/communities` | Public | Query: `skip=0` (`>=0`), `limit=20` (`1..100`), `search?: string` (case-insensitive substring on `name`) | `200` `Community[]` | `422` |
| `GET /api/communities/{community_id}` | Public | Path: `community_id: number` | `200` `Community` | `404` |
| `PATCH /api/communities/{community_id}` | Auth (Owner) | Path: `community_id`; Body: `{ name?, description?, image? }` (at least 1 field) | `200` `Community` | `400` empty body, `403`, `404`, `409` duplicate name, `422` |
| `DELETE /api/communities/{community_id}` | Auth (Owner) | Path: `community_id` (deletes all posts, comments, votes, members) | `204` empty | `403`, `404` |
| `POST /api/communities/{community_id}/join` | Auth | Path: `community_id` | `201` `{"message": "Joined community"}` | `401`, `404`, `409` already a member |
| `DELETE /api/communities/{community_id}/leave` | Auth | Path: `community_id` | `204` empty | `400` owner cannot leave, `404` community or membership missing |
| `GET /api/communities/{community_id}/members` | Public | Path: `community_id`; Query: `skip=0`, `limit=20` (`1..100`), sorted oldest member first | `200` `CommunityMember[]` | `404`, `422` |

---

### Posts (`/api`)
Sorted newest first (`post_time DESC, id DESC`).

| Method & Path | Auth | Params / Body | Response & Status | Errors |
| --- | --- | --- | --- | --- |
| `POST /api/communities/{community_id}/posts` | Auth (Member) | Path: `community_id`; Body: `{ title: string (3..300, trimmed), body: string (3..10000, trimmed) }` | `201` `DiscussionPost` | `401`, `403` not a member, `404` community missing, `422` |
| `GET /api/communities/{community_id}/posts` | Public | Path: `community_id`; Query: `skip=0`, `limit=20` (`1..100`), `search?: string` (matches `title` or `body`) | `200` `DiscussionPost[]` | `404` community missing, `422` |
| `GET /api/posts/{post_id}` | Public | Path: `post_id: number` | `200` `DiscussionPost` | `404` |
| `PATCH /api/posts/{post_id}` | Auth (Author) | Path: `post_id`; Body: `{ title?, body? }` (at least 1 field; sets `edited: true`) | `200` `DiscussionPost` | `400` empty body, `403`, `404`, `422` |
| `DELETE /api/posts/{post_id}` | Auth (Author) | Path: `post_id` (deletes post + its comments + votes) | `204` empty | `403`, `404` |

---

### Comments (`/api`)
Flat comments (no nesting), sorted chronologically (`post_time ASC, id ASC`).

| Method & Path | Auth | Params / Body | Response & Status | Errors |
| --- | --- | --- | --- | --- |
| `POST /api/posts/{post_id}/comments` | Auth (Member of post's community) | Path: `post_id`; Body: `{ body: string (1..5000, trimmed) }` | `201` `PostComment` | `401`, `403` not a member, `404` post missing, `422` |
| `GET /api/posts/{post_id}/comments` | Public | Path: `post_id`; Query: `skip=0`, `limit=20` (`1..100`) | `200` `PostComment[]` | `404` post missing, `422` |
| `PATCH /api/comments/{comment_id}` | Auth (Author) | Path: `comment_id`; Body: `{ body: string (1..5000, trimmed) }` (sets `edited: true`) | `200` `PostComment` | `403`, `404`, `422` |
| `DELETE /api/comments/{comment_id}` | Auth (Author) | Path: `comment_id` (deletes comment + its votes) | `204` empty | `403`, `404` |

---

### Votes (`/api/ugc`)
One pair of endpoints works for **both** posts and comments — pass `post.ugc_id` or `comment.ugc_id`.

| Method & Path | Auth | Params / Body | Response & Status | Errors |
| --- | --- | --- | --- | --- |
| `PUT /api/ugc/{ugc_id}/vote` | Auth | Path: `ugc_id`; Body: `{ up?: boolean }` (default `true`; `true` = upvote, `false` = downvote; idempotent & supports flipping) | `200` `VoteSummary` | `401`, `404` target `ugc_id` missing, `422` |
| `DELETE /api/ugc/{ugc_id}/vote` | Auth | Path: `ugc_id` | `200` `VoteSummary` (`user_vote: null`) | `401`, `404` target `ugc_id` or vote missing |

**Suggested UI flow:** When a user clicks upvote/downvote, call `PUT` (or `DELETE` if they clicked the currently active vote again to undo it) and update that post/comment's `upvotes`, `downvotes`, and `score` directly from the returned `VoteSummary`.

---

### Friends (`/api/friends`) — *all routes require auth*
Already wrapped in `FriendsService` (`src/app/services/friends-service.ts`).

| Method & Path | Params / Body | Response & Status | Errors |
| --- | --- | --- | --- |
| `GET /api/friends` | none | `200` `Peer[]` | `401` |
| `DELETE /api/friends/{peer_id}` | Path: `peer_id` | `204` empty | `401`, `404` not friends |
| `POST /api/friends/requests` | Body: `{ recipient_id: number }` | `201` `{"message": "Friend request sent"}` | `400` self-request, `401`, `404` user missing/deleted, `409` already friends or pending |
| `GET /api/friends/requests/incoming` | none | `200` `FriendRequest[]` | `401` |
| `GET /api/friends/requests/outgoing` | none | `200` `FriendRequest[]` | `401` |
| `POST /api/friends/requests/{sender_id}/accept` | Path: `sender_id` | `201` `{"message": "Friend request accepted"}` | `401`, `404` request missing, `409` |
| `DELETE /api/friends/requests/{other_user_id}` | Path: `other_user_id` (cancels outgoing or declines incoming) | `204` empty | `401`, `404` request missing |
