# Architecture

## Overview

Mycelium is a modular Express 5 + TypeScript (ESM) backend. Each feature under `src/app` follows a layered structure:

```text
route.ts → controller → service → repository → model
                ↓          ↓
               DTOs     providers (storage, mail, cache, push)
```

- **Route** wires middleware and endpoints. Module dependencies are currently wired manually here with a comment noting this will be replaced by a DI library.
- **Controller** validates request input with Zod DTOs, calls the service, sets cookies/headers, and formats HTTP responses.
- **Service** contains business rules, ownership/privacy checks, and orchestration across repositories/providers.
- **Repository** extends `AbstractRepository<T>` for generic Mongo operations and adds feature-specific queries.
- **Model** defines the Mongoose schema, indexes, and fields.
- **Utils** hold pure helpers such as response mappers (`toOwnProfile`, `toPostResponse`, ...).

## Startup lifecycle

1. `src/server.ts` imports environment config (validated and parsed by Zod at load time).
2. `connectDB()` connects to MongoDB; failure prevents startup.
3. `createApp()` builds the Express app:
   - `correlationId` middleware (UUID per request, echoed in `X-Correlation-Id` and logs)
   - `express.json()`
   - `cookie-parser`
   - CORS restricted to `http://localhost:4200`, credentials enabled
   - Root router mounted at `/auth`, `/user`, `/post`, `/comment`
   - `globalErrorHandler`
4. HTTP server listens on `env.port`.
5. `SIGINT`/`SIGTERM` close the HTTP server and disconnect Mongoose before exiting.

Redis connects lazily in the background; cache failures are logged and degrade gracefully where cache is optional (idempotency/cache middleware). Auth OTP/session operations rely on Redis being available.

## Request pipeline

### Authentication guard

`src/lib/auth/guard.ts` reads the `access_token` cookie, verifies it with `SECRET_ACCESS_TOKEN_KEY`, attaches the JWT payload to `req.user` (`sub` = user ID), and rejects missing/invalid/expired tokens with `401`. It is applied to all `/user`, `/post`, and `/comment` routes.

Refresh tokens are separate JWTs carrying `sub` and `jti`. Only a SHA-256 hash is stored in Redis per session. Refresh rotates sessions; password reset wipes all sessions for the user.

### Validation

`validateBody(schema, input)` parses with Zod and throws `AppError(400, "Invalid action: ...")` with joined issue paths and messages on failure. Used for request bodies, route params, and query strings. DTOs live next to each module (`dto/*.dto.ts`).

All services convert response documents through mapper functions to whitelist exposed fields and prevent internal fields (e.g., `password`) from leaking.

### Error handling

- Expected client errors throw `AppError(message, status)`.
- `globalErrorHandler` logs the error (with stack and correlation ID) and returns `{ message }` for `AppError`.
- Unknown errors return a generic `500` response without leaking internals.

### Idempotency

`idempotency(ttl)` middleware:
- Only activates when an `Idempotency-Key` header string is present.
- Key format: `{METHOD}:{originalUrl}:{idempotencyKey}`.
- On hit: responds with the cached body and `X-Cache: HIT`.
- On miss: intercepts `res.json`, caches any 2xx JSON body in Redis for `ttl` seconds, and sets `X-Cache: MISS`.
- Cache read/write failures are logged and do not fail the request.

Currently applied to `POST /post` and `POST /comment/post/:id` with a 300-second TTL.

### `withCache`

`src/lib/cache/withCache.ts` provides a generic response cache keyed by `METHOD:originalUrl` (no user awareness). It is available but not applied to any route; the header warns not to use it on user-specific routes.

## Providers and infrastructure

### Storage (`StorageProvider` / `S3StorageProvider`)

Abstracts object storage with: `upload`, `download`, `delete`, `presignedUpload`, `presignedDownload`.

- **Attachments (posts/comments):** the client declares attachment metadata; the server generates object keys (`attachments/{userId}/{uuid}.{ext}`) and returns presigned PUT URLs (5-minute expiry). Reads return presigned GET URLs (1-hour expiry). Delete failures are logged per key without aborting cleanup (`Promise.allSettled`).
- **Profile pictures:** uploaded through the server (`multipart/form-data`, memory storage, max 5 MB) after magic-number validation, stored at `profile/{userId}/{uuid}.{ext}`; retrieval downloads bytes from S3. The old picture is deleted after a successful update (best effort).
- Shared constants define MIME→extension mapping and expiry durations. Attachment DTOs restrict allowed types per context (posts: images + video; comments: images only; message DTO defined for future use).

### Cache (`CacheProvider` / `RedisCacheProvider`)

Abstracts string get/set/delete, set operations (`smembers`, `sadd`, `srem`), and `incr` with TTL. `sadd` uses a Redis transaction to set a TTL on the set. Used for:
- OTP values, attempt counters, resend cooldowns (auth)
- Refresh sessions and per-user session sets (auth)
- Idempotency cache

### Mail (`IMailProvider` / `MailjetProvider`)

Sends OTP emails through Mailjet v3.1. Sender email/name come from environment config.

### Push notifications (`INotificationProvider` / `FirebaseProvider`)

Firebase Admin wrapper that sends notification messages and returns `false` for dead/invalid registration tokens while rethrowing other errors. Initialized in `src/lib/firebase/init.ts`. The `src/app/fcm-token` module provides the `FcmToken` model and repository (unique token, multiple tokens per user) for future push notifications, but no feature uses them yet.

### Logging

`Logger` outputs structured JSON lines with `level`, `message`, `timestamp`, and `metadata`. Exported as a singleton because Node caches modules.

## Media upload middleware

- `uploadSingleImage(field)`: Multer memory storage, PNG/JPEG MIME filter, 5 MB limit, single file.
- `memoryValidation(allowedTypes)`: verifies the actual file signature with `file-type` after streaming into memory (defaults to PNG/JPEG).
- Disk-based helpers (`uploadSingleFile`, `uploadArrayFiles`, `uploadFields`) exist with UUID-based filenames under `uploads/`, but are not currently used by any route.

## Current limitations / known gaps

- Manual dependency wiring in route files instead of a DI container.
- Reactions are modeled but not implemented.
- Push notifications and FCM token storage are not wired: `FcmToken` (model + repository) and `FirebaseProvider` exist, but no auth/service/route code registers, deletes, or sends to tokens.
- `withCache` is unused and unsafe for personalized responses as written.
- Delete operations for posts/comments are hard deletes; `isDeleted` exists but is not used for them.
- CORS origin and profile-picture upload types (PNG/JPEG only) are fixed constants.
- No Docker configuration yet; MongoDB, Redis, S3, Mailjet, and Google OAuth must be provided externally.
