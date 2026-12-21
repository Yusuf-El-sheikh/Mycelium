# API Reference

## Conventions

- **Base URL:** `http://localhost:3000` (configurable via `PORT`).
- **Content types:** JSON unless noted; profile picture upload uses `multipart/form-data`.
- **Auth:** Protected routes require the `access_token` cookie (set by login, Google login, or refresh).
- **IDs:** MongoDB ObjectIds (24 hex characters). Invalid IDs return `400`.
- **Errors:** `{ "message": "Invalid action: <reason>" }` for client errors; `500` returns `{ "message": "Internal server error" }`.
- **Correlation:** Every response includes an `X-Correlation-Id` header.
- **CORS:** Allowed origin `http://localhost:4200` with credentials.
- **Pagination:** `page` (default `1`, min `1`) and `limit` (default `20`, max `50`). Applied where noted.
- **Idempotency:** `POST /post` and `POST /comment/post/:id` accept an optional `Idempotency-Key` header. A successful (2xx) JSON response is cached in Redis for 300 seconds and replayed on duplicate requests with `X-Cache: HIT` (uncached responses show `X-Cache: MISS`).

### Cookie names

| Cookie | Type | Lifetime |
| --- | --- | --- |
| `access_token` | JWT (`sub` = user ID) | `ACCESS_TOKEN_EXPIRE_IN` seconds |
| `refresh_token` | JWT (`sub`, `jti`) | `REFRESH_TOKEN_EXPIRE_IN` seconds |

Both cookies are `httpOnly`.

---

## Auth — `/auth`

All routes are public.

| Method | Path | Description |
| --- | --- | --- |
| POST | `/register` | Create a local account and send a verification OTP |
| POST | `/verify-email` | Verify email with OTP |
| POST | `/resend-otp` | Resend the verification OTP |
| POST | `/login` | Log in with email and password |
| POST | `/google` | Log in / sign up with a Google ID token |
| POST | `/refresh` | Rotate session using the `refresh_token` cookie |
| POST | `/logout` | Revoke the current session and clear cookies |
| POST | `/forgot-password` | Send a password-reset OTP |
| POST | `/reset-password` | Reset password with OTP |

### `POST /auth/register`

```json
{
  "userName": "alice",
  "email": "alice@example.com",
  "password": "at-least-8-chars"
}
```

- `userName`: trimmed, min 3 chars.
- `email`: normalized lowercase.
- `password`: 8–72 chars, stored as a bcrypt hash.
- **201:** `{ "message": "Registered. Check your email for the verification code." }`
- **409:** email already registered and verified.
- **429:** resend cooldown active (60 seconds).
- If an unverified account already exists, a fresh code is sent instead of creating a duplicate.

### `POST /auth/verify-email`

```json
{ "email": "alice@example.com", "otp": "123456" }
```

- **200:** `{ "message": "Email verified" }`
- OTPs are 6 digits, expire after `OTP_TTL` seconds, and allow at most 5 attempts before requiring a new code.

### `POST /auth/resend-otp`

```json
{ "email": "alice@example.com" }
```

- **200:** `{ "message": "If the email exists, a code was sent." }`
- Response is generic regardless of whether the email exists. Subject to the 60-second cooldown.

### `POST /auth/login`

```json
{ "email": "alice@example.com", "password": "..." }
```

- **200:** `{ "message": "Logged in" }` and sets auth cookies.
- **401:** invalid email or password (same message for unknown user, Google-only account, or wrong password).
- **403:** email not verified (only revealed when the password is correct).

### `POST /auth/google`

```json
{ "idToken": "<google-id-token>" }
```

- Verifies the ID token against `GOOGLE_CLIENT_ID`, requires a verified email.
- Creates a local user if unseen, or links Google to an existing email account. Linking an unverified local account removes its password; linking a verified account keeps it.
- **200:** `{ "message": "Logged in" }` and sets auth cookies.

### `POST /auth/refresh`

- Reads the `refresh_token` cookie.
- Rotates the session: deletes the old token ID and issues a new token pair.
- **200:** `{ "message": "Token refreshed" }` and sets auth cookies.
- **401:** missing, invalid, or expired refresh token (also if the user no longer exists).

### `POST /auth/logout`

- Revokes the refresh session if the cookie is valid, clears both cookies.
- **200:** `{ "message": "Logged out" }`

### `POST /auth/forgot-password`

```json
{ "email": "alice@example.com" }
```

- **200:** `{ "message": "If the email exists, a code was sent." }`
- Generic response; 60-second cooldown per email.

### `POST /auth/reset-password`

```json
{ "email": "alice@example.com", "otp": "123456", "newPassword": "new-password" }
```

- **200:** `{ "message": "Password reset. Please log in." }`
- Revokes all refresh sessions for the user and clears cookies.

---

## Users — `/user`

All routes require authentication (`guard`).

| Method | Path | Description |
| --- | --- | --- |
| GET | `/search` | Search users by username prefix |
| GET | `/suggestions` | Suggested users to follow |
| GET | `/me` | Get own profile |
| PATCH | `/me` | Update own profile |
| PATCH | `/me/picture` | Upload profile picture |
| PATCH | `/me/privacy` | Set account privacy |
| GET | `/me/requests` | List pending follow requests |
| POST | `/me/requests/:id/accept` | Accept a follow request |
| DELETE | `/me/requests/:id` | Decline a follow request |
| GET | `/:id` | Get a public profile |
| GET | `/:id/picture` | Get a user's profile picture |
| POST | `/:id/follow` | Follow a user or request to follow |
| DELETE | `/:id/follow` | Unfollow or cancel a pending request |

> Static paths (`/me`, `/search`, `/suggestions`) are registered before `/:id`.

### `GET /user/search`

Query: `q` (required, 1–50 chars), `page`, `limit`.

- Case-insensitive prefix match on `userName`, excluding the current user, sorted by username.
- **200:** array of `{ id, userName, profilePicPath }`.

### `GET /user/suggestions`

Query: `page`, `limit`.

- Friends-of-friends ranked by mutual connections, excluding self and already-followed users.
- If fewer than `limit` results, pads with the most-followed users.
- **200:** array of `{ id, userName, profilePicPath }`.

### `GET /user/me`

- **200:** own profile: `{ id, userName, email, phoneNumber, gender, dob, profilePicPath, provider, isEmailVerified, isPrivate, followersCount, followingCount, createdAt }`.

### `PATCH /user/me`

Body (at least one field, strict):

```json
{
  "userName": "new-name",
  "phoneNumber": "+123...",
  "gender": "male",
  "dob": "2000-01-01"
}
```

- **200:** updated own profile.

### `PATCH /user/me/picture`

- `multipart/form-data` with field `picture`.
- Only PNG/JPEG, max 5 MB. Client MIME type and magic numbers are both checked.
- Uploads to S3 under `profile/{userId}/{uuid}.{ext}` and deletes the previous picture.
- **200:** updated own profile.

### `PATCH /user/me/privacy`

```json
{ "isPrivate": true }
```

- **200:** updated own profile.
- Switching from private to public automatically accepts all pending follow requests and updates counters.

### `GET /user/me/requests`

Query: `page`, `limit`.

- Pending follow requests newest first.
- **200:** array of `{ id, userName, profilePicPath }`.

### `POST /user/me/requests/:id/accept`

- `:id` is the requester's user ID.
- **204:** accepted (increments follower/following counters).
- **404:** request not found.

### `DELETE /user/me/requests/:id`

- **204:** declined.
- **404:** request not found.

### `GET /user/:id`

- **200:** public profile: `{ id, userName, profilePicPath, isPrivate, followersCount, followingCount, followStatus }`.
- `followStatus` is `pending`, `accepted`, or `null` (viewer doesn't follow or is viewing own profile).
- **404:** user not found.

### `GET /user/:id/picture`

- **200:** image bytes with detected `Content-Type` and `Cache-Control: private, max-age=3600`.
- **404:** user or image not found.

### `POST /user/:id/follow`

- **201:** `{ "status": "accepted" }` for public accounts, `{ "status": "pending" }` for private accounts.
- **400:** cannot follow yourself.
- **409:** already following or requested.
- Counters change only when the follow is accepted.

### `DELETE /user/:id/follow`

- Removes an accepted follow or cancels a pending request.
- **204:** removed (decrements counters if it was accepted).
- **404:** not following.

---

## Posts — `/post`

All routes require authentication.

| Method | Path | Description |
| --- | --- | --- |
| POST | `/` | Create a post (idempotent) |
| GET | `/user/:id` | List a user's posts |
| GET | `/:id` | Get a single post |
| PATCH | `/:id` | Update own post |
| DELETE | `/:id` | Delete own post |

### `POST /post`

Optional header: `Idempotency-Key`.

```json
{
  "content": "Hello world",
  "attachments": [
    { "contentType": "image/jpeg", "size": 123456 }
  ]
}
```

- At least one of `content` (1–5000 chars) or `attachments` is required.
- Up to 10 attachments. Allowed post types: PNG, JPEG, WebP, GIF, MP4, WebM, QuickTime. Declared size max 50 MB each.
- **201:** `{ id, content, allowsComments, commentsCount, reactionsCount, createdAt, uploads: [{ key, uploadUrl }] }`.
- `uploads` are presigned S3 PUT URLs valid for 5 minutes. Upload the file directly to S3 with the declared `Content-Type`, then use the post.

### `GET /post/user/:id`

Query: `page`, `limit`.

- Private accounts are visible only to the owner or accepted followers (**403** otherwise).
- Returns posts newest first.
- **200:** array of post responses including `attachments: [{ key, url }]` (presigned GET URLs valid for 1 hour).

### `GET /post/:id`

- Respects author privacy (same rules as above).
- **200:** post response with presigned attachment URLs.
- **404:** post or active author not found.

### `PATCH /post/:id`

Body (at least one field, strict):

```json
{ "content": "Updated text", "allowsComments": false }
```

- Owner only (**403** otherwise). Attachments cannot be changed via update.
- **200:** updated post response.

### `DELETE /post/:id`

- Owner only (**403** otherwise).
- Deletes the post, all of its comments, and all post/comment attachment objects from S3.
- **204:** deleted.

---

## Comments — `/comment`

All routes require authentication.

| Method | Path | Description |
| --- | --- | --- |
| POST | `/post/:id` | Create a comment or reply (idempotent) |
| GET | `/post/:id` | List comments for a post |
| GET | `/:id` | Get a single comment |
| PATCH | `/:id` | Update own comment |
| DELETE | `/:id` | Delete a comment |

### `POST /comment/post/:id`

Optional header: `Idempotency-Key`. `:id` is the post ID.

```json
{
  "content": "Nice post!",
  "attachments": [{ "contentType": "image/png", "size": 1024 }],
  "parentCommentId": "65f..."
}
```

- At least one of `content` (1–2000 chars) or `attachments` is required.
- Up to 10 attachments. Comments allow images only (PNG, JPEG, WebP, GIF), declared size max 50 MB each.
- Omit `parentCommentId` for a top-level comment. Replies to replies are rejected (**400**).
- Fails with **403** if the post has `allowsComments: false`; inherits post visibility rules.
- **201:** `{ id, postId, parentCommentId, content, createdAt, uploads: [{ key, uploadUrl }] }`.
- Increments the post's `commentsCount`.

### `GET /comment/post/:id`

Query: `page`, `limit`, `parentCommentId` (optional).

- Without `parentCommentId`, lists top-level comments; with it, lists replies to that comment.
- Newest first; inherits post visibility rules.
- **200:** array of `{ id, postId, userId, parentCommentId, content, createdAt, attachments: [{ key, url }] }`.

### `GET /comment/:id`

- **200:** comment response.
- **404:** comment not found; **403** if the parent post isn't visible.

### `PATCH /comment/:id`

```json
{ "content": "Edited text" }
```

- Owner only (**403** otherwise). Content is 1–2000 chars.
- **200:** updated comment response.

### `DELETE /comment/:id`

- Allowed for the comment owner or the post owner (**403** otherwise).
- Deleting a top-level comment also deletes its direct replies and all their attachments, decrementing `commentsCount` accordingly.
- **204:** deleted.

---

## Not implemented yet

- **Reactions:** no routes; only Mongoose model/enums exist.
- **Notifications / FCM tokens:** Firebase push provider plus `FcmToken` model/repository are scaffolded, but no token registration, logout cleanup, or notification endpoints exist yet.
- **GraphQL, WebSocket chat, Docker:** planned for later phases.
