# Architecture

| Field      | Value                                      |
| ---------- | ------------------------------------------ |
| **Status** | Draft 0.1                                  |
| **Scope**  | `hazri-api` code structure and conventions |
| **Stack**  | NestJS 12 (ESM), Prisma 7, PostgreSQL 18   |

## 1. Principles

1. **Default NestJS structure.** One module per feature, the way the Nest CLI generates it. No custom framework on top.
2. **Three layers, one direction.** Controller -> service -> repository -> Prisma. A layer only calls the layer below it.
3. **The database is touched in one place.** Only repositories import `PrismaService`. The linter enforces it.
4. **Validate at the edge, decide in the service.** Request shape is checked by Zod schemas in the controller. Business rules live in the service.
5. **Type safety end to end.** No `any`. Prisma generates the database types; Zod infers request types.

## 2. Folder structure

```text
hazri-api/
├── prisma/
│   ├── schema.prisma          # models (no connection URL in Prisma 7)
│   └── migrations/            # created by `npm run db:migrate`, committed
├── prisma.config.ts           # Prisma CLI config: schema path, migrations, URL
├── src/
│   ├── main.ts                # bootstrap: create app, setupApp, listen
│   ├── setup-app.ts           # helmet, CORS, /v1 prefix, validation, filters (shared with e2e)
│   ├── app.module.ts          # root module: config, Prisma, feature modules
│   ├── config/
│   │   └── env.schema.ts      # Zod schema for every environment variable
│   ├── prisma/
│   │   ├── prisma.module.ts   # @Global, exports PrismaService
│   │   └── prisma.service.ts  # PrismaClient + pg driver adapter
│   ├── common/                # cross-cutting: filters, guards, decorators, interceptors
│   │   └── filters/prisma-exception.filter.ts
│   ├── generated/prisma/      # generated Prisma client (git-ignored)
│   ├── health/                # GET /health (Render health check, deploy verification)
│   └── users/                 # reference feature module
│       ├── users.module.ts
│       ├── users.controller.ts
│       ├── users.service.ts
│       ├── users.repository.ts
│       ├── users.service.spec.ts
│       └── schemas/create-user.schema.ts
└── test/                      # e2e tests (*.e2e-spec.ts), run against a real database
```

A feature module may also have `types/` (interfaces shared inside the module), `guards/`, or sub-folders as it grows. Code used by more than one module goes in `src/common/`.

## 3. The layers

| Layer          | File              | Does                                                                                                                                                     | Never does                                                          |
| -------------- | ----------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- |
| **Controller** | `*.controller.ts` | Routes, HTTP verbs and status codes, request validation with Zod (`@Body({ schema })`), auth guards, calls one service method                            | Business logic, database calls, building responses from raw queries |
| **Service**    | `*.service.ts`    | Business rules, normalising input, combining repositories, transactions across repositories, throwing `NotFoundException`, `ConflictException` and so on | Import `PrismaService`, know about HTTP requests or responses       |
| **Repository** | `*.repository.ts` | Prisma queries only: `create`, `findUnique`, `update`, raw SQL. Returns rows, arrays or `null`                                                           | Validation, business rules, throwing HTTP exceptions                |

### Example

```ts
// users.repository.ts: database only
create(data: CreateUserData): Promise<User> {
  return this.prisma.user.create({ data });
}

// users.service.ts: rules and decisions
async create(dto: CreateUserDto): Promise<User> {
  const email = dto.email.trim().toLowerCase();
  if (await this.usersRepository.findByEmail(email)) {
    throw new ConflictException('A user with this email already exists.');
  }
  return this.usersRepository.create({ email, name: dto.name });
}

// users.controller.ts: HTTP only
@Post()
create(@Body({ schema: createUserSchema }) dto: CreateUserDto): Promise<User> {
  return this.usersService.create(dto);
}
```

### Transactions

When one operation writes through several repositories (for example "record a fee payment and its ledger line"), the **service** owns the transaction and passes the transaction client to repository methods:

```ts
await this.prisma.$transaction(async (tx) => { ... })
```

Because services may not import `PrismaService`, add a small `TransactionRunner` (or a `withTenant` helper, see the TRD) in `src/prisma/` that exposes `run(fn)` and give repository methods an optional `tx` parameter. Build this the first time a feature needs it.

## 4. API conventions

- **Base path:** every route is under `/v1` (set in `setup-app.ts`). `GET /health` is the only exception.
- **Validation:** Zod 4 schemas in `schemas/`, applied with `@Body({ schema })`, `@Query({ schema })` or `@Param('id', { schema })`. Types come from `z.infer`. Invalid input returns `400` with a list of messages.
- **Errors:** throw Nest's HTTP exceptions from services. Known Prisma errors are mapped by `PrismaExceptionFilter` (unique violation `409`, missing record `404`) so database details never reach the client.
- **IDs:** UUIDv7 (`@default(uuid(7)) @db.Uuid`), time-ordered and safe to expose.
- **Naming:** JSON in camelCase; tables and columns in snake_case through `@@map` and `@map`.
- **Dates:** `timestamptz`, returned as ISO 8601 in UTC. The client formats for the user's locale.
- **Money:** integer paisa or `Decimal`, never floats (see the fee ledger in the TRD).
- **Pagination (when needed):** cursor based, `?limit=&cursor=`, response `{ items, nextCursor }`.
- **OpenAPI:** the web app generates types from the API's OpenAPI document (`npm run api:types` in `hazri-web`). Add `@nestjs/swagger` (or Nest's Standard Schema to OpenAPI support) when the first real endpoints land, and serve it at `/v1/openapi.json` outside production.

## 5. Configuration

`src/config/env.schema.ts` declares every environment variable with Zod. `ConfigModule` validates them at startup, so a missing or malformed variable stops the app immediately instead of failing at the first request. Read values with `ConfigService<Env, true>` and `{ infer: true }` for full typing.

## 6. Testing

| Kind            | Where                | Runs against                  | Command            |
| --------------- | -------------------- | ----------------------------- | ------------------ |
| Unit (services) | `src/**/*.spec.ts`   | Mocked repositories (`vi.fn`) | `npm test`         |
| E2E (HTTP)      | `test/*.e2e-spec.ts` | Real Postgres (Docker or CI)  | `npm run test:e2e` |

- Services are unit-tested with mocked repositories. This is the main reason repositories exist: business logic is testable without a database.
- Repositories and tenant isolation are tested end to end against a real database. Isolation tests (school A cannot read school B) are permanent and must never be skipped (TRD).
- E2E tests call `setupApp(app)` so they run with the same pipes, filters and prefix as production.

## 7. Adding a feature module

1. `npx nest g module <name>`, `npx nest g controller <name>`, `npx nest g service <name>` (add `--no-spec` where you write your own spec).
2. Create `<name>.repository.ts` and register it in the module's `providers`.
3. Add or change models in `prisma/schema.prisma`, then `npm run db:migrate -- --name <change>`.
4. Add Zod schemas in `schemas/`.
5. Write the service with unit tests, then the controller, then an e2e test for the main path.
6. Import the module in `app.module.ts`.
7. Run `npm run lint && npm run typecheck && npm test && npm run test:e2e`.

## 8. Change log

| Date       | Change        |
| ---------- | ------------- |
| 2026-12-05 | First version |
