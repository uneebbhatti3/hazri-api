# Git workflow

## Branches

| Branch                           | Purpose                                   | Deploys to                                   | Direct commits |
| -------------------------------- | ----------------------------------------- | -------------------------------------------- | -------------- |
| `main`                           | Production                                | Render production + Neon production          | Blocked        |
| `staging`                        | Everything that is ready to test together | Render staging + Neon staging                | Blocked        |
| `feat/*` and other work branches | One change each                           | Nothing (local Docker database)              | Yes            |
| `hotfix/*`                       | Urgent production fix                     | Merged into `main`, then back into `staging` | Yes            |

Work branch prefixes: `feat/`, `fix/`, `chore/`, `refactor/`, `perf/`, `test/`, `docs/`, `build/`, `ci/`.

## Flow

1. `git switch staging && git pull`, then `git switch -c feat/attendance-marking`.
2. Work locally against the Docker database. Commit with conventional messages (`feat: mark attendance for a section`).
3. Push and open a PR into `staging`. CI must pass. **Squash merge.**
4. The merge deploys to staging automatically. Test there.
5. When staging is good, open a PR from `staging` into `main`. CI must pass. **Merge commit** (keeps the history of what shipped together).
6. The merge deploys to production automatically.

## Local hooks (Husky)

| Hook         | Runs                                                                                                                                         |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `pre-commit` | Blocks commits on `main` and `staging`; `lint-staged`: Prettier, oxlint (fails on `any` and on Prisma outside repositories), `prisma format` |
| `commit-msg` | commitlint (Conventional Commits)                                                                                                            |
| `pre-push`   | `npm run typecheck` and unit tests                                                                                                           |

The very first commit of a new repository happens on `main`, so make it with `HUSKY=0 git commit -m "chore: initial scaffold"`, push it, then create `staging` from it: `git switch -c staging && git push -u origin staging`. From then on, never commit to either branch directly.

## Commit types

`feat`, `fix`, `perf`, `refactor`, `test`, `docs`, `build`, `ci`, `chore`, `revert`. Add `!` or a `BREAKING CHANGE:` footer for API changes that break clients.
