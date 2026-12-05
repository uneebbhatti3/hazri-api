# Database

| Field      | Value                                                       |
| ---------- | ----------------------------------------------------------- |
| **Status** | Draft 0.1                                                   |
| **Engine** | PostgreSQL 18 (local Docker and Neon)                       |
| **ORM**    | Prisma 7.10.1 (pinned) with the `@prisma/adapter-pg` driver |

## 1. Environments

| Environment | Branch    | Database                                      | Who runs migrations                      |
| ----------- | --------- | --------------------------------------------- | ---------------------------------------- |
| Local       | `feat/*`  | Docker `postgres:18-alpine` (`npm run db:up`) | You: `npm run db:migrate`                |
| CI          | PRs       | Postgres service container in GitHub Actions  | CI: `npm run db:deploy` (fresh each run) |
| Staging     | `staging` | Neon project `hazri`, branch `staging`        | Deploy workflow: `prisma migrate deploy` |
| Production  | `main`    | Neon project `hazri`, branch `production`     | Deploy workflow: `prisma migrate deploy` |

**Why Postgres 18 locally:** Neon's default major version is 18, and local, CI and Neon must run the same major version so migrations behave the same everywhere. Postgres 19 is out, but create the Neon project on 18 and only move both together later (a major upgrade on Neon means a new project and a data migration).

**Why `-alpine`:** it is the smallest official image. Note that Postgres 18+ images keep data in `/var/lib/postgresql/18/docker`, so `docker-compose.yml` mounts the volume at `/var/lib/postgresql`.

## 2. Prisma 7 setup

- `prisma/schema.prisma` has the models and the generator. In Prisma 7 the datasource has **no `url`**.
- `prisma.config.ts` (project root) gives the CLI its schema path, migrations path and connection URL.
- The generator is `prisma-client` with `output = "../src/generated/prisma"`, ESM output and `.js` import extensions. The generated client is git-ignored and rebuilt by `prisma generate`, which runs on `npm install` (postinstall), before `npm run build` (prebuild), and in the Docker build.
- The app connects through `PrismaService`, which passes a `PrismaPg` adapter to `PrismaClient` (driver adapters are mandatory in Prisma 7).
- **Install exact versions only.** `npm install prisma` would currently install a Prisma 8 release candidate, because npm's `latest` tag points there. Use `npm install -D -E prisma@7.10.1` and `npm install -E @prisma/client@7.10.1 @prisma/adapter-pg@7.10.1`, and upgrade all three together.

### Two connection strings

| Variable                | Used by                                | Neon value                                                                   |
| ----------------------- | -------------------------------------- | ---------------------------------------------------------------------------- |
| `DATABASE_URL`          | The running API (`PrismaService`)      | **Pooled** host (contains `-pooler`), restricted app role, `sslmode=require` |
| `DATABASE_URL_UNPOOLED` | Prisma CLI (`migrate deploy`) in CI/CD | **Direct** host, owner role, `sslmode=require`                               |

Locally only `DATABASE_URL` is set; `prisma.config.ts` falls back to it.

## 3. Daily workflow

```bash
npm run db:up                               # start Postgres in Docker
npm run db:migrate -- --name add_students   # change schema.prisma first, then create + apply a migration
npm run db:studio                           # browse data
npm run db:reset                            # wipe local data and re-apply all migrations (local only)
```

- Commit the generated folder in `prisma/migrations/` together with the schema change.
- Never edit a migration after it has been merged to `staging`. Fix forward with a new migration.
- `migrate dev`, `migrate reset` and `db push` are **local only**. Staging and production only ever receive `migrate deploy`.

## 4. Safe migrations (expand and contract)

The deploy workflow runs migrations **before** the new image goes live, so for a short time the old code runs against the new schema. Every migration must therefore work with the code currently in production:

1. **Expand:** add new tables, nullable columns or columns with defaults. Deploy.
2. **Migrate code:** ship code that writes to both old and new, then reads from new. Backfill data in a separate step if needed.
3. **Contract:** drop the old column or table in a later release, once no running code uses it.

Never rename or drop a column in the same release that stops using it. Large backfills and index builds on big tables run as separate, reviewed steps (`CREATE INDEX CONCURRENTLY` needs a migration without a transaction).

## 5. Conventions

- Tables and columns in `snake_case` (`@@map`, `@map`); Prisma models in PascalCase, fields in camelCase.
- Primary keys: `String @id @default(uuid(7)) @db.Uuid`.
- Every table has `created_at` and `updated_at` as `timestamptz(3)`.
- Every school-owned table has `school_id`, is covered by row-level security, and its composite indexes start with `school_id` (TRD §5).
- Money as integer paisa (`BigInt` or `Int`) or `Decimal`, never `Float`.
- Fee ledger rows are append-only: corrections are reversal rows, never updates or deletes (TRD).
- Enums for small, stable sets (attendance status). Lookup tables for anything a school can customise.

## 6. Multi-tenancy (summary)

Hazri uses one shared database where every school-owned row carries `school_id`, enforced by PostgreSQL row-level security (`FORCE ROW LEVEL SECURITY`) and a restricted `hazri_app` role with `NOBYPASSRLS`. Each request sets `app.school_id` inside a transaction (`set_config(..., true)`), and policies compare against it. The full design, policies and the `withTenant` helper are in `hazri-web/docs/trd.md` §5. Implement it before the first school-owned table, and add the isolation tests at the same time.

## 7. Neon setup

1. Create one Neon project, **Postgres 18**, region **AWS Asia Pacific (Singapore)** (closest Neon region to Pakistan, and Render also has a Singapore region).
2. Rename the default branch to `production`. Create a branch `staging` from it while it is still empty. After real schools are on production, refresh staging only as a **schema-only branch** (Neon supports this) so real student data never reaches staging.
3. On each branch, create the restricted app role with SQL (TRD §5) and note both connection strings: pooled (app role) and direct (owner).
4. Put the direct string in the GitHub environment secret `DATABASE_URL_UNPOOLED` and the pooled string in Render's `DATABASE_URL` (see `docs/deployment.md`).
5. Check your plan's point-in-time restore window and keep the nightly off-platform `pg_dump` backup described in `hazri-web/docs/deployment.md`.

## 8. Change log

| Date       | Change        |
| ---------- | ------------- |
| 2026-12-05 | First version |
