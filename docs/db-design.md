# Database Design

MongoDB is accessed through Mongoose. All documents use `timestamps: true` (`createdAt`, `updatedAt`) unless noted. Soft-delete flags (`isDeleted`) exist on `User`, `Post`, and `Comment`; users and reads respect the flag, while post/comment deletion currently removes documents outright.

## Relationships overview

```text
User ──< Post ──< Comment ──< Comment (replies, parentCommentId)
 │        │
 │        └──< Reaction (polymorphic via refModel/refId)
 ├──< Comment
 ├──< Follow (followerId / followingId)
 ├──< FcmToken (device push tokens)
 └──< Reaction
```

## Collections

### User

| Field | Type | Notes |
| --- | --- | --- |
| `_id` | ObjectId | Primary key |
| `userName` | String | Required, trimmed |
| `email` | String | Required, unique, lowercase, trimmed |
| `password` | String | `select: false`; required for local accounts; bcrypt hash |
| `googleId` | String | Unique sparse index |
| `phoneNumber` | String | Optional, trimmed |
| `gender` | String enum | `male`, `female` |
| `dob` | Date | Optional |
| `profilePicPath` | String | S3 object key |
| `provider` | String enum | `local` (default), `google` |
| `isEmailVerified` | Boolean | Default `false` |
| `isPrivate` | Boolean | Default `false` |
| `followersCount` | Number | Default `0`, min `0` (accepted follows only) |
| `followingCount` | Number | Default `0`, min `0` (accepted follows only) |
| `passwordChangedAt` | Date | Set on password reset |
| `isDeleted` | Boolean | Default `false` |
| `createdAt` / `updatedAt` | Date | Automatic timestamps |

### Post

| Field | Type | Notes |
| --- | --- | --- |
| `_id` | ObjectId | Primary key |
| `content` | String | Optional, trimmed |
| `attachmentsPaths` | [String] | S3 object keys, default `[]` |
| `userId` | ObjectId → User | Required |
| `commentsCount` | Number | Default `0`, min `0` |
| `reactionsCount` | Number | Default `0`, min `0` |
| `allowsComments` | Boolean | Default `true` |
| `isDeleted` | Boolean | Default `false` |
| `createdAt` / `updatedAt` | Date | Automatic timestamps |

**Indexes**

- `{ userId: 1, createdAt: -1 }` — a user's posts, newest first.

### Comment

| Field | Type | Notes |
| --- | --- | --- |
| `_id` | ObjectId | Primary key |
| `content` | String | Optional, trimmed |
| `attachmentsPaths` | [String] | S3 object keys, default `[]` |
| `userId` | ObjectId → User | Required |
| `postId` | ObjectId → Post | Required |
| `parentCommentId` | ObjectId → Comment | Null/absent for top-level comments |
| `mentions` | [ObjectId] → User | Default `[]` (reserved) |
| `isDeleted` | Boolean | Default `false` |
| `createdAt` / `updatedAt` | Date | Automatic timestamps |

**Indexes**

- `{ postId: 1, parentCommentId: 1, createdAt: -1 }` — comments of a post and replies of a comment.

**Rules**

- Replies are one level deep: a comment cannot be a reply to another reply.
- Deleting a top-level comment also deletes its direct replies and their attachments.

### Follow

| Field | Type | Notes |
| --- | --- | --- |
| `_id` | ObjectId | Primary key |
| `followerId` | ObjectId → User | Required |
| `followingId` | ObjectId → User | Required |
| `status` | String enum | `pending` (default), `accepted` |
| `createdAt` / `updatedAt` | Date | Automatic timestamps |

**Indexes**

- `{ followerId: 1, followingId: 1 }` unique — one follow relationship per pair.
- `{ followingId: 1, status: 1 }` — listing followers filtered by status.

### FcmToken

> Model, interface, and repository are defined, but no routes or services use them yet.

| Field | Type | Notes |
| --- | --- | --- |
| `_id` | ObjectId | Primary key |
| `userId` | ObjectId → User | Required; token owner |
| `token` | String | Required; Firebase Cloud Messaging device token |
| `createdAt` / `updatedAt` | Date | Automatic timestamps |

**Indexes**

- `{ token: 1 }` unique — a device token can belong to only one user; registering an existing token reassigns it to the current user.
- `{ userId: 1 }` — listing a user's device tokens for push delivery and logout cleanup.

Tokens live in their own collection rather than on the `User` document, allowing multiple devices per user.

### Reaction

> Model and enums are defined, but no routes or services use them yet.

| Field | Type | Notes |
| --- | --- | --- |
| `_id` | ObjectId | Primary key |
| `userId` | ObjectId → User | Required |
| `refId` | ObjectId | Polymorphic target (`refPath: "refModel"`) |
| `refModel` | String enum | `Post`, `Comment` |
| `reactionType` | String enum | `like`, `love`, `care`, `angry` |
| `createdAt` / `updatedAt` | Date | Automatic timestamps |

**Indexes**

- `{ userId: 1, refId: 1, refModel: 1 }` unique — one reaction per user per target.
- `{ refId: 1, refModel: 1 }` — counting/listing reactions of a target.

## Redis keys

Redis stores ephemeral state that is not persisted in MongoDB:

| Key pattern | Purpose |
| --- | --- |
| `otp:{purpose}:{email}` | Hashed OTP (`purpose`: `verify` or `reset`) |
| `otp:attempts:{purpose}:{email}` | OTP attempt counter |
| `otp:cooldown:{purpose}:{email}` | Resend cooldown marker |
| `refresh:{userId}:{tokenId}` | Hashed refresh token for an active session |
| `sessions:{userId}` | Set of active refresh token IDs per user |
| `{method}:{originalUrl}:{idempotencyKey}` | Cached 2xx JSON response for idempotent create calls |
