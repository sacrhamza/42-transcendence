# FastAPI Backend — Current API Reference

## Auth & Common Errors
- **Auth:** HS256 JWT (must include `sub` as user ID integer and `exp`), sent via either:
  - Cookie: `access_token=<jwt>`
  - Header: `Authorization: Bearer <jwt>`
- **Common status codes:**
  - `401` Missing/expired/invalid token (or deactivated/nonexistent user on create)
  - `422` Pydantic / query parameter validation failure
  - `409` Database integrity conflict (global `IntegrityError` handler)

---

## Health
- **`GET /health`** *(public)*
  - **Returns `200`:** `{"status": "ok"}`

---

## Friends (`/api/friends`) — *all routes require auth*

### Objects
- **`PeerResponse`:**
  ```json
  {
    "id": 1,
    "username": "string",
    "profile_image": "string",
    "bio": "string",
    "user_join_date": "2026-01-01",
    "friends_since": "2026-01-01T12:00:00Z"
  }
  ```
- **`FriendRequestResponse`:**
  ```json
  {
    "user_id": 2,
    "username": "string",
    "profile_image": "string",
    "sent_at": "2026-01-01T12:00:00Z"
  }
  ```

### Endpoints
- **`GET /api/friends`**
  - **Params:** none
  - **Returns `200`:** `PeerResponse[]`
- **`DELETE /api/friends/{peer_id}`**
  - **Path:** `peer_id: int`
  - **Returns `204`:** empty (`404` if not friends)
- **`POST /api/friends/requests`**
  - **Body:** `{"recipient_id": int}`
  - **Returns `201`:** `{"message": "Friend request sent"}`
  - **Errors:** `400` (self-request), `404` (recipient not found/deleted), `409` (already peers or pending request exists)
- **`GET /api/friends/requests/incoming`**
  - **Params:** none
  - **Returns `200`:** `FriendRequestResponse[]`
- **`GET /api/friends/requests/outgoing`**
  - **Params:** none
  - **Returns `200`:** `FriendRequestResponse[]`
- **`POST /api/friends/requests/{sender_id}/accept`**
  - **Path:** `sender_id: int`
  - **Returns `201`:** `{"message": "Friend request accepted"}` (`404` if request missing, `409` on conflict)
- **`DELETE /api/friends/requests/{other_user_id}`** *(cancels outgoing or declines incoming)*
  - **Path:** `other_user_id: int`
  - **Returns `204`:** empty (`404` if request missing)

---

## Communities (`/api/communities`)

### Objects
- **`CommunityResponse`:**
  ```json
  {
    "id": 1,
    "name": "string",
    "description": "string",
    "image": "string",
    "creation_date": "2026-01-01",
    "post_count": 0,
    "owner": {
      "id": 1,
      "username": "string",
      "profile_image": "string"
    }
  }
  ```
  *(Note: if owner is deleted, `username` is `"[deleted]"` and `profile_image` is `"default_image"`.)*

### Endpoints
- **`POST /api/communities`** *(auth)*
  - **Body:** `{"name": str (3..100, stripped), "description": str = "" (max 2000), "image": str = "something" (max 256)}`
  - **Returns `201`:** `CommunityResponse` (`401`, `409` if name already exists)
- **`GET /api/communities`** *(public)*
  - **Query:** `skip: int = 0` (`>= 0`), `limit: int = 20` (`1..100`), `search: str | None = None` (case-insensitive substring on community name)
  - **Returns `200`:** `CommunityResponse[]`
- **`GET /api/communities/{community_id}`** *(public)*
  - **Path:** `community_id: int`
  - **Returns `200`:** `CommunityResponse` (`404` if not found)
- **`PATCH /api/communities/{community_id}`** *(auth, owner only)*
  - **Path:** `community_id: int`
  - **Body:** `{"name"?: str (3..100), "description"?: str (max 2000), "image"?: str (max 256)}` *(at least 1 field required)*
  - **Returns `200`:** `CommunityResponse` (`400` if all fields null, `403` if not owner, `404`, `409` if name taken)
- **`DELETE /api/communities/{community_id}`** *(auth, owner only)*
  - **Path:** `community_id: int`
  - **Returns `204`:** empty (`403` if not owner, `404`)

---

## Posts (`/api`)

### Objects
- **`DiscussionPostResponse`:**
  ```json
  {
    "id": 1,
    "ugc_id": 10,
    "community_id": 1,
    "community_name": "string",
    "title": "string",
    "body": "string",
    "edited": false,
    "post_time": "2026-01-01T12:00:00Z",
    "update_time": "2026-01-01T12:00:00Z",
    "author": {
      "id": 1,
      "username": "string",
      "profile_image": "string"
    }
  }
  ```

### Endpoints
- **`POST /api/communities/{community_id}/posts`** *(auth)*
  - **Path:** `community_id: int`
  - **Body:** `{"title": str (3..300, stripped), "body": str (3..10000, stripped)}`
  - **Returns `201`:** `DiscussionPostResponse` (`401`, `404` if community not found)
- **`GET /api/communities/{community_id}/posts`** *(public)*
  - **Path:** `community_id: int`
  - **Query:** `skip: int = 0` (`>= 0`), `limit: int = 20` (`1..100`), `search: str | None = None` (case-insensitive substring on `title` or `body`)
  - **Returns `200`:** `DiscussionPostResponse[]` (`404` if community not found)
- **`GET /api/posts/{post_id}`** *(public)*
  - **Path:** `post_id: int`
  - **Returns `200`:** `DiscussionPostResponse` (`404` if not found)
- **`PATCH /api/posts/{post_id}`** *(auth, author only)*
  - **Path:** `post_id: int`
  - **Body:** `{"title"?: str (3..300), "body"?: str (3..10000)}` *(at least 1 field required; sets `edited: true`)*
  - **Returns `200`:** `DiscussionPostResponse` (`400` if empty body, `403` if not author, `404`)
- **`DELETE /api/posts/{post_id}`** *(auth, author only)*
  - **Path:** `post_id: int`
  - **Returns `204`:** empty (`403` if not author, `404`)
