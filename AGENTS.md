# AGENTS.md

Hexlet study project "Календарь звонков" (call booking). Guests book free slots on `/book`; the owner signs in on `/events` to see and cancel upcoming bookings. UI text and README are in Russian; code and comments are in English.

## Hard constraints

- Never edit, rename or delete `.github/workflows/hexlet-check.yml`. Our own CI is `.github/workflows/ci.yml`.
- Keep the README title, the `hexlet-check` badge and the Hexlet sections.
- npm scripts must work on Windows and Linux: no `VAR=value cmd`, `rm -rf`, etc.
- Keep TypeScript on 6.0.x until `typescript-eslint` supports 7. Don't use `--force` or `--legacy-peer-deps`.

## Commits

- Use [Conventional Commits](https://www.conventionalcommits.org/): `feat(booking): reject overlapping calls`. Types: `feat`, `fix`, `refactor`, `test`, `docs`, `build`, `ci`, `chore`. release-please builds the version and the changelog from them.
- Every implementation commit links its ticket in the footer: `Refs #15`. Find or create the ticket before you commit. `Closes #15` belongs in the PR body.

## Commands

Run everything from the root (npm workspaces, single lockfile).

- First run: copy `.env.example` to `.env`, then `npm run db:up`, `npm run db:migrate`, `npm run dev`. Dev does not apply migrations; the production server applies them on startup.
- Full check: `npm run check`. It runs the linter, the format check, the type check, the API and frontend tests and Playwright, and starts the database itself. CI runs the same command. Run it before every PR. The production build is checked too, because Playwright runs the production image. `npm run format` fixes formatting.
- One test file or test: `npm test -w backend -- test/app.test.ts -t "returns 503"` (same for `-w frontend`).
- One E2E test: `npm run test:e2e -- --grep "404"`. Needs `npx playwright install chromium` once.

## Architecture

- `shared/` holds the API contract only, used by both apps. The source is `shared/typespec/main.tsp`; `shared/openapi/` and `shared/src/generated/` (types, `z*` Zod schemas and the client SDK) are generated from it. The frontend imports the SDK from `@app/shared/sdk`; the backend must not. To change the contract, edit the TypeSpec, run `npm run contract:generate` and commit the generated files too: CI fails if they are out of date. Never edit generated files or write contract schemas by hand.
- `shared` is consumed from `shared/dist`, so after editing it run `npm run build:shared` before workspace-level tests or typechecks. Root `dev`, `test`, `typecheck` and `build` already do this.
- `backend/src/server.ts` is the entrypoint; `backend/src/app.ts` (`createApp`) takes the database, the clock and the owner's password as arguments so tests need no open port and do not depend on the current date.
- Owner routes must go through `requireOwner`, returned by the `createOwnerAuth` call in `backend/src/app.ts`, which answers `401` without a valid session.
- Slots are computed in `backend/src/slots.ts`, which also holds the schedule; the duration comes from the event type. The frontend gets the owner time zone and durations from the API: don't hard-code them there. The one exception is the label in `OwnerTimeLabel.tsx`, whose text the spec fixes: update it if the time zone changes.
- In production one container serves both the API and `frontend/dist`. In dev, Vite proxies `/api` to the backend, so there is no CORS setup.
- Node runs backend sources and `e2e/run.ts` directly through type stripping: relative imports need the `.ts` extension, and enums, namespaces and parameter properties are not allowed.
- When adding a workspace, also add its `package.json` to the `manifests` stage in `Dockerfile`, and its output to the `runtime` stage if needed there.

## Database

- Without `DATABASE_URL` the server uses an in-memory PGlite database (`backend/src/db/embedded.ts`), and without `OWNER_PASSWORD` nobody can sign in. Keep both optional: the Hexlet check runs the production image with only `PORT` set. Migrations must work in both PostgreSQL and PGlite.
- Define tables in `backend/src/db/schema.ts`, then run `npm run db:generate -- --name=<name>` and commit everything in `backend/drizzle/`, including `meta/`.
- Overlapping bookings are rejected by the constraint `bookings_no_overlap` (ADR-0003). It is not in `schema.ts`, because Drizzle cannot describe it.
- Postgres is on host port 5433, not 5432.
- Backend tests run one file at a time because they share the real `app_test` database, and fail without `npm run db:up`. The database name must end in `_test`.
- `app_test` is created only when the Docker volume is first initialized.

## E2E

- `npm run test:e2e` builds the production image and runs it in a separate Compose project (ports 3100 and 5434, settings in `e2e/compose.env`), then removes it. Don't run `playwright test` directly: the base URL comes from `e2e/run.ts`.

## Agent skills

### Issue tracker

Issues and specs live in GitHub Issues (`VorgSpring/ai-for-developers-project-386`), managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default labels: `needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` and `docs/adr/` at the repo root, created when first needed. See `docs/agents/domain.md`.
