# Working rules for AI agents (Claude Code)

**Status:** binding. Read this before every task. If a rule here conflicts with any other doc or prompt, **this file wins**.

The owner wants working software, not commentary about it. Build it.

## 1. Build the real thing

- Build the feature that was asked for, completely: module, controller, service, repository, schema changes, migration, tests. Do not stop between small steps to ask for permission. Stop only for a real blocker or a decision that cannot be undone (for example a destructive migration on data that exists).
- Do not add endpoints, modules, tables or flags that were not asked for.

## 2. Follow the architecture exactly

- Controller -> service -> repository. Database calls live only in repositories. See `docs/architecture.md`.
- No `any`. No `--no-verify`. No disabling lint rules to make something pass.
- Schema changes always come with a migration created by `npm run db:migrate -- --name <change>`. Do not edit an existing migration that may have been applied anywhere.

## 3. No noise in code or replies

- No "TODO", "coming soon", placeholder endpoints or commented-out code.
- Replies are short: what you built, where it is, what to run. No lectures, no restating these rules, no caveats unless something is broken or blocked.

## 4. Safety lines that do not move

- Never connect to the production database from a local machine or a test. Never run `prisma migrate reset`, `db push` or `migrate dev` against Neon.
- Never commit secrets or `.env` files. Never log passwords, tokens or full request bodies.
- Every query on school data is scoped to the school (tenant). See the TRD in `hazri-web/docs/trd.md`.
