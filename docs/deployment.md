# Deployment

| Field      | Value                                                    |
| ---------- | -------------------------------------------------------- |
| **Status** | Draft 0.1                                                |
| **Flow**   | `feat/*` (local Docker DB) -> `staging` -> `main`        |
| **Ships**  | A Docker image on GHCR, deployed by Render, data on Neon |

## 1. The pipeline

```text
feat/*  ──PR──►  staging  ──PR──►  main
local Docker DB   │                 │
                  ▼                 ▼
          build image :staging   build image :production (+ :latest)
          push to GHCR           push to GHCR
                  ▼                 ▼
          migrate Neon staging   migrate Neon production
                  ▼                 ▼
          Render staging         Render production
          (deploy hook + digest) (deploy hook + digest)
                  ▼                 ▼
          wait for /health to report the new commit SHA
```

| Environment | Git branch | Image tag (plus `sha-<short>`) | Render service         | Neon branch  | API URL                        |
| ----------- | ---------- | ------------------------------ | ---------------------- | ------------ | ------------------------------ |
| Local       | `feat/*`   | `hazri-api:local` (optional)   | none                   | Docker       | `http://localhost:4000`        |
| Staging     | `staging`  | `staging`                      | `hazri-api-staging`    | `staging`    | `https://api.staging.hazri.io` |
| Production  | `main`     | `production`, `latest`         | `hazri-api-production` | `production` | `https://api.hazri.io`         |

Render never builds code and never watches Git. It only runs images that the pipeline built, tested and pushed, which means staging and production run byte-for-byte the image that passed CI.

## 2. Workflows

### `.github/workflows/ci.yml` (every pull request into `staging` or `main`)

| Job          | Checks                                                                                                                                                                         |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Branch flow  | Into `staging`: only `feat/*`, `fix/*`, `chore/*`, `refactor/*`, `perf/*`, `test/*`, `docs/*`, `build/*`, `ci/*`. Into `main`: only `staging` or `hotfix/*`                    |
| Quality      | `npm ci` (generates Prisma client), format, lint (no `any`, no Prisma outside repositories), typecheck, unit tests, migrations against a Postgres 18 service, e2e tests, build |
| Docker build | Builds the production image for `linux/amd64` without pushing, so a broken Dockerfile is caught before merge                                                                   |

### `.github/workflows/deploy.yml` (every push to `staging` or `main`, i.e. after a merge)

1. **Build and push image:** builds for `linux/amd64` (Render requires it), bakes the commit SHA in as `APP_VERSION`, pushes to `ghcr.io/<owner>/hazri-api` with the environment tag and `sha-<short>`.
2. **Migrate database:** runs `prisma migrate deploy` with the environment's `DATABASE_URL_UNPOOLED` secret. If it fails, nothing is deployed.
3. **Deploy to Render:** calls the environment's deploy hook with `imgURL=ghcr.io/<owner>/hazri-api@sha256:<digest>`, so Render deploys exactly the image that was just built, not whatever the tag points to later.
4. **Verify:** polls `<API_URL>/health` until it returns the new commit SHA (up to 10 minutes) and fails the run otherwise.

Runs on the same branch never overlap (`concurrency`), so two merges deploy in order.

## 3. One-time setup

### 3.1 GitHub

1. **Rulesets** (Settings, Rules, Rulesets), for `main` and for `staging`: require a pull request, require the status checks **Branch flow**, **Quality** and **Docker build**, block force pushes and deletions. Merge strategy: squash for `feat/*` into `staging`, merge commit for `staging` into `main`.
2. **Environments** (Settings, Environments): create `staging` and `production`.

   | Name                     | Type     | Staging value                                  | Production value                                  |
   | ------------------------ | -------- | ---------------------------------------------- | ------------------------------------------------- |
   | `DATABASE_URL_UNPOOLED`  | secret   | Neon `staging` branch, direct host, owner role | Neon `production` branch, direct host, owner role |
   | `RENDER_DEPLOY_HOOK_URL` | secret   | Deploy hook of `hazri-api-staging`             | Deploy hook of `hazri-api-production`             |
   | `API_URL`                | variable | `https://api.staging.hazri.io`                 | `https://api.hazri.io`                            |

   For `production`, add yourself and Abdullah as **required reviewers** if you want a manual approval before migrations and deploy, and restrict deployments to the `main` branch.

3. **Package visibility:** after the first deploy run, open the `hazri-api` package (your profile or organisation, Packages). Because the repository is public, the simplest option is to make the image **public**; it contains only compiled code that is already public and no secrets (all secrets are runtime environment variables). If you keep it private, add a registry credential in Render (3.2, step 2).

### 3.2 Render

Create the two services **after** the first image exists in GHCR (merge something into `staging` first; the deploy job will fail at the Render step the first time, which is expected).

1. **New, Web Service, Existing Image.** Image URL `ghcr.io/<owner>/hazri-api:staging` (and later `:production` for the production service).
2. Private image only: **Credential, Add credential**, registry GitHub, your GitHub username and a classic personal access token with only the `read:packages` scope.
3. Name `hazri-api-staging` / `hazri-api-production`, region **Singapore** (next to the Neon project).
4. Instance type: Free is fine for staging (it sleeps when idle, so the first request after a pause is slow and the deploy verification waits for it). Use a paid, always-on instance for production.
5. **Health check path:** `/health`.
6. **Environment variables:**

   | Variable       | Value                                                                                                   |
   | -------------- | ------------------------------------------------------------------------------------------------------- |
   | `NODE_ENV`     | `production`                                                                                            |
   | `DATABASE_URL` | Neon branch, **pooled** host, restricted app role, `sslmode=require`                                    |
   | `CORS_ORIGINS` | Staging: `https://staging.hazri.io`. Production: `https://hazri.io`. Also better-auth's trusted origins |

   Do not set `PORT` (Render provides it) or `APP_VERSION` (baked into the image). Storage and email variables are added when those features land.

7. Settings, **Deploy Hook**: copy the URL into the matching GitHub environment secret `RENDER_DEPLOY_HOOK_URL`. Treat it as a password.
8. Settings, **Custom Domains**: add `api.hazri.io` (production) and `api.staging.hazri.io` (staging), then add the CNAME records Render shows in Hostinger's DNS zone. Keep the existing email records untouched.

### 3.3 Neon

See `docs/database.md` §7: one project on Postgres 18 in Singapore, branches `production` and `staging`, a restricted app role per branch.

## 4. Environment variables

The app validates these at startup (`src/config/env.schema.ts`) and refuses to start if one is missing or invalid.

| Variable                | Where                      | Notes                                                                           |
| ----------------------- | -------------------------- | ------------------------------------------------------------------------------- |
| `NODE_ENV`              | Render, `.env`             | `production` on Render                                                          |
| `PORT`                  | Render sets it             | Default 4000 locally and in the image                                           |
| `DATABASE_URL`          | Render, `.env`, CI         | Pooled connection used by the app                                               |
| `DATABASE_URL_UNPOOLED` | GitHub environment secrets | Direct connection, used only by `prisma migrate deploy`                         |
| `CORS_ORIGINS`          | Render, `.env`             | Comma-separated exact origins. No wildcards                                     |
| `APP_VERSION`           | Docker build argument      | Commit SHA, reported by `/health`                                               |
| `BETTER_AUTH_SECRET`    | Render, `.env`             | Session signing key, 32+ bytes (`openssl rand -base64 32`). One per environment |
| `BETTER_AUTH_URL`       | Render, `.env`             | Public API URL, e.g. `https://api.hazri.io`                                     |
| `GOOGLE_CLIENT_ID`      | Render, `.env`             | Google OAuth client. Redirect URI: `<BETTER_AUTH_URL>/api/auth/callback/google` |
| `GOOGLE_CLIENT_SECRET`  | Render, `.env`             | Google OAuth client secret                                                      |
| `RESEND_API_KEY`        | Render, `.env`             | Sends the welcome email (Resend template `welcome-school`)                      |
| `ARCJET_KEY`            | Render, `.env`             | Arcjet actor key (`ajkey_`), site `hazri-api`. Rate limits and Shield           |
| `ARCJET_ENV`            | `.env` only                | `development` locally so Arcjet accepts localhost. Never set on Render          |

## 5. Rollback

- **Code:** in Render, open the service, **Deploys**, choose the previous successful deploy and **Rollback**. Or redeploy a known image: call the deploy hook with `imgURL=ghcr.io/<owner>/hazri-api:sha-<short>` (URL-encoded). Every image stays in GHCR under its `sha-` tag.
- **Database:** migrations are not rolled back automatically. Because every migration is backward compatible (expand and contract, `docs/database.md` §4), the previous image runs fine on the new schema. For a data accident, use Neon's point-in-time restore on the affected branch.
- **Hotfix:** branch `hotfix/<name>` from `main`, open a PR into `main`, then merge `main` back into `staging`.

## 6. Running the image locally

```bash
npm run docker:build      # build hazri-api:local
npm run docker:up         # Postgres + the production image on http://localhost:4000
```

Apply migrations to the local database first (`npm run db:migrate`), because the production image does not contain the Prisma CLI.

## 7. Change log

| Date       | Change        |
| ---------- | ------------- |
| 2026-12-05 | First version |
