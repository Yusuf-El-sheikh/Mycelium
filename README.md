# Mycelium

Mycelium is a social-media backend built with **Express 5**, **TypeScript**, **MongoDB/Mongoose**, **Redis**, and **AWS S3**. It currently covers authentication, user profiles and privacy, following, posts, comments, and media attachments.

## Current status

| Area | Status |
| --- | --- |
| Email/password auth, Google OAuth, OTP verification, password reset | Implemented |
| Refresh-token sessions and logout | Implemented |
| User profiles, privacy, search, suggestions | Implemented |
| Follow / unfollow, private-account requests | Implemented |
| Posts with S3 presigned uploads/downloads | Implemented |
| Comments and one-level replies with attachments | Implemented |
| Profile picture upload and retrieval | Implemented |
| Idempotent create requests (Redis) | Implemented |
| Reaction model | Model only — routes/services pending |
| Push notifications (Firebase) | Provider and FCM token model/repository scaffolded — not wired to a feature yet |
| Reactions, chats, GraphQL, WebSockets, Docker | Planned |

## Technology stack

- **Runtime:** Node.js, Express 5, TypeScript (ESM)
- **Database:** MongoDB with Mongoose
- **Cache / sessions / OTP / idempotency:** Redis (`ioredis`)
- **Object storage:** AWS S3 (uploads, downloads, presigned URLs)
- **Auth:** JWT access/refresh cookies, bcrypt, Google ID token verification
- **Email:** Mailjet (OTP delivery)
- **Push notifications:** Firebase Admin SDK (scaffolded)
- **Validation:** Zod
- **File handling:** Multer + `file-type` magic-number checks

## Getting started

### Prerequisites

- Node.js 22+
- MongoDB
- Redis
- S3 bucket
- Mailjet account
- Google OAuth client ID

### Install and run

```bash
npm install

# development (watch mode)
npm run dev

# type-check
npm run typecheck

# production build
npm run build
npm start
```

The server listens on `PORT` (default `3000`) and expects MongoDB to be reachable before it starts.

### Environment variables

Create a `.env` file in the project root. Required variables:

| Variable | Purpose |
| --- | --- |
| `PORT` | HTTP port (default `3000`) |
| `DB_URL` | MongoDB connection string |
| `APP_NAME` | Sender name / application name |
| `EMAIL` | Mailjet sender email |
| `SECRET_ACCESS_TOKEN_KEY` | JWT signing secret for access tokens |
| `SECRET_REFRESH_TOKEN_KEY` | JWT signing secret for refresh tokens |
| `ACCESS_TOKEN_EXPIRE_IN` | Access token / cookie lifetime in seconds |
| `REFRESH_TOKEN_EXPIRE_IN` | Refresh token / session lifetime in seconds |
| `OTP_TTL` | OTP lifetime in seconds |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID |
| `REDIS_HOST` | Redis host |
| `REDIS_PORT` | Redis port (default `6379`) |
| `REDIS_PASS` | Redis password (optional, defaults to empty) |
| `MAILJET_API_KEY` | Mailjet API key |
| `MAILJET_SECRET` | Mailjet API secret |
| `S3_REGION` | AWS region |
| `S3_BUCKET` | S3 bucket name |
| `S3_ACCESS_KEY_ID` | AWS access key ID |
| `S3_SECRET_ACCESS_KEY` | AWS secret access key |
| `FIREBASE_PROJECT_ID` | Firebase project ID |
| `FIREBASE_CLIENT_EMAIL` | Firebase service account email |
| `FIREBASE_PRIVATE_KEY` | Firebase private key (`\n` escapes are normalized) |

CORS is currently restricted to `http://localhost:4200` with credentials enabled.

## Project structure

```text
src/
├── app/                 # Feature modules (route, controller, service, repository, model, dto, utils)
│   ├── attachment/      # Presigned upload/download + attachment key helpers
│   ├── auth/            # Register, verify, login, OAuth, refresh, reset
│   ├── comment/         # Comments and replies
│   ├── fcm-token/       # FCM device token model + repository (not wired yet)
│   ├── follow/          # Follow model + repository
│   ├── post/            # Posts
│   ├── reaction/        # Reaction model + enum (not wired yet)
│   └── user/            # Profiles, privacy, follow endpoints, search, suggestions
├── lib/                 # App-level wiring and shared helpers
│   ├── auth/            # JWT cookie guard
│   ├── cache/           # Redis init, withCache middleware
│   ├── config/          # Validated environment config
│   ├── db/              # Mongo connection + abstract repository
│   ├── email/           # Mail provider singleton
│   ├── error/           # AppError + global error handler
│   ├── idempotency/     # Idempotency middleware
│   ├── media/           # Multer + magic-number validation
│   ├── storage/         # S3 provider singleton
│   └── validation/      # Zod body validation helper
├── pkg/                 # Infrastructure providers and reusable primitives
│   ├── cache/           # CacheProvider interface + Redis implementation
│   ├── correlation/     # X-Correlation-Id middleware
│   ├── firebase/        # Firebase push provider
│   ├── logger/          # JSON logger
│   ├── mail/            # Mail provider interface
│   ├── mailjet/         # Mailjet implementation
│   ├── notifications/   # Push notification interface
│   └── storage/         # StorageProvider interface + S3 implementation
├── index.ts             # Express app factory
├── route.ts             # Root router
├── server.ts            # HTTP server + graceful shutdown
└── types/               # Express request type augmentation
```

## Documentation

- [API reference](docs/api.md)
- [Database design](docs/db-design.md)
- [Architecture and cross-cutting concerns](docs/architecture.md)
- [Requirements and roadmap](docs/requirements.md)
