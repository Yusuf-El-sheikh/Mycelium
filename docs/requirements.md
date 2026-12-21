# Mycelium — Requirements & Roadmap

## Vision

A social-media backend focused on profiles, posts, comments, and social graph features, built with clean abstractions (repositories, provider interfaces) so external services and infrastructure can be swapped later.

## Top-level engineering goals

- **Singleton providers** for infrastructure clients (cache, storage, mail, push).
- **Dependency inversion** through interfaces (`CacheProvider`, `StorageProvider`, `IMailProvider`, `INotificationProvider`) with concrete implementations in `src/pkg`.
- **Repository pattern** with a shared `AbstractRepository` base class.
- **DI-ready modules:** controllers/services/repositories are constructed with dependencies injected in constructors; route files currently use manual temporary wiring until a DI container is introduced.
- **Validation at boundaries:** all request bodies, params, and queries are parsed with Zod DTOs.
- **Consistent errors and logging:** `AppError` with HTTP status codes, a global error handler, structured JSON logs, and request correlation IDs.

## Technology stack

- Express 5 (TypeScript, ESM)
- MongoDB / Mongoose
- Redis (`ioredis`)
- Zod validation
- JWT auth + bcrypt + Google OAuth
- Mailjet for transactional email
- AWS S3 for media storage
- Firebase Admin for push notifications
- Multer + `file-type` for uploads
- Planned: DI container, GraphQL, Socket.IO, Docker

## Roadmap

### Phase 1 — Core social features

| Feature | Status | Notes |
| --- | --- | --- |
| App setup (Express, error handling, validation, logging, correlation ID) | Done | |
| Authentication | Done | Email/password, Google OAuth, email OTP verification, refresh-token rotation, logout, forgot/reset password |
| Users and profiles | Done | Own/public profile views, update profile, private accounts, search, suggestions |
| Profile picture | Done | Multipart upload to S3, magic-number validation, retrieval |
| Follow system | Done | Follow/unfollow, private follow requests, accept/decline, counters |
| Posts | Done | Create/read/update/delete, attachments via presigned S3 URLs, privacy checks, cascade cleanup |
| Comments | Done | Create/list/get/update/delete, one-level replies, attachments, comment counters, cascade cleanup |
| Reactions | Partial | Mongoose model + enums exist; routes/services not implemented |
| Push notifications / FCM tokens | Partial | Firebase provider, `FcmToken` model, and repository scaffolded; no routes/services wired yet |

### Phase 2 — Extended social features

- Share posts
- Collections of posts (liked, saved, etc.)
- Close friends
- Friend suggestions *(basic friends-of-friends + popular fallback already implemented)*
- Accept / decline / block
- Chat and messages
- WebSockets / Socket.IO
- GraphQL

### Phase 3 — Platform features

- Notifications (Firebase push provider scaffolded, not yet wired)
- Docker / containerized deployment
- Further friend suggestions

## Open todos

- Wire Firebase push notifications into a notification feature.
- Store FCM tokens during login/logout (separate `FcmToken` model + repository exist, not yet wired into auth or routes).
- Implement reaction routes/services and `reactionsCount` updates.
- Add block support to user/follow flows.
- Review post editing/deletion behavior and ownership rules.
- Decide whether `isDeleted` should be used for soft deletes consistently (posts/comments are currently hard-deleted on delete).
- Introduce a DI container to replace manual wiring in route files.
