# API security

| Field      | Value                                                                                             |
| ---------- | ------------------------------------------------------------------------------------------------- |
| **Status** | Draft 0.1                                                                                         |
| **Scope**  | `hazri-api`. Platform-wide policy (data protection, incidents) is in `hazri-web/docs/security.md` |

## 1. In place now

- **Validated configuration:** the app refuses to start with missing or malformed environment variables.
- **Validated input:** every body, query and route parameter is checked by a Zod schema. Unknown shapes return `400`.
- **No database details in errors:** `PrismaExceptionFilter` maps known Prisma errors to clean `404`/`409`/`400`/`500` responses.
- **HTTP headers:** `helmet` (HSTS, `nosniff`, frame protection and others).
- **CORS:** exact allow-list from `CORS_ORIGINS`, never `*`.
- **Database access in one layer:** only repositories reach Prisma, which makes tenant scoping reviewable in one kind of file.
- **Container:** small Alpine image, runs as the non-root `node` user, no dev dependencies or Prisma CLI, `tini` for signal handling, secrets only as runtime environment variables.
- **Supply chain:** exact Prisma versions, lockfile installs (`npm ci`), images built only in CI and deployed by digest.
- **Code quality gates:** no `any`, no unsafe type operations, no floating promises; enforced locally and in CI.

## 2. To build with the first real features

| Area             | Requirement                                                                                                                                               |
| ---------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Tenant isolation | Postgres RLS with `FORCE`, restricted `hazri_app` role, `withTenant` per request, permanent isolation tests (TRD §5)                                      |
| Authentication   | Short-lived access token plus rotating refresh token; web uses a host-only `__Host-` cookie through the same-origin proxy; passwords hashed with Argon2id |
| Authorisation    | Role and permission guards on every controller; deny by default                                                                                           |
| Rate limiting    | `@nestjs/throttler`, stricter on login, password reset and OTP endpoints                                                                                  |
| Audit trail      | Append-only audit rows for attendance edits, fee changes and role changes                                                                                 |
| Files            | Private S3 buckets, presigned URLs only, tenant-prefixed keys (`docs/storage.md`)                                                                         |
| Logging          | Structured logs with a request ID; never log passwords, tokens, CNICs, phone numbers or request bodies                                                    |
| Dependencies     | Dependabot (or Renovate) for npm, GitHub Actions and the Docker base image                                                                                |

## 3. Secrets

- Never committed. `.env` is git-ignored; only `.env.example` is tracked.
- Production values live in Render (runtime) and GitHub environment secrets (migrations, deploy hook). Staging and production never share a secret.
- Rotate the Render deploy hook, database passwords and any registry token immediately if one is exposed.

## 4. Reporting a vulnerability

See `SECURITY.md` in the repository root.
