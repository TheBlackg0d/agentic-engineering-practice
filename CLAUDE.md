# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Taskr API: a REST API for task management (users, projects, tasks, comments, tags). Node.js, Express 5, SQLite via `better-sqlite3` (synchronous API), Jest + supertest. CommonJS modules, no build step, no linter configured.

This codebase has intentional structural problems (see "Known debt" below) that will be addressed in a future refactor. Understand the current state, but don't reinforce the bad patterns:

- Don't copy existing code just because it's there. When adding or changing code, don't add more inline SQL or inline validation to `routes.js`, don't add more routes to `index.js`, and don't add to the circular dependency, the duplicated helpers, or `misc/`.
- Prefer the direction the TODOs point to (per-resource route modules, a data-access layer, shared validation), but keep changes scoped to the task. Don't start the broader refactor unless asked.
- When a task requires touching a bad pattern, call it out instead of quietly spreading it.

## Never do these things

- **Never add new route logic to `routes.js`.** It is already too large. New routes belong in a dedicated route file.
- **Never add new utility functions to `utils.js`** without first checking whether they belong in a more specific module.
- **Never import from a file in `misc/`.** That code is dead and scheduled for removal. (`index.js` and `routes.js` currently import `PORT` and `VALID_TASK_STATUSES` from `misc/constants.js`; don't add new imports from it.)

## Context files

Read the matching file before starting these tasks:

- `.claude/context/api-convention.md`: any task involving API routes or endpoints.
- `.claude/context/testing-standard.md`: any task involving tests or test coverage.

## Commands

```bash
npm install
npm run db:seed        # create schema + sample data in ./taskr.db (skips if users exist)
npm run db:reset       # delete taskr.db and re-seed
npm run dev            # node --watch, port 3000 (PORT env overrides)
npm start
npm test               # all tests
npm run test:watch
npx jest tests/tasks.test.js            # single file
npx jest tests/tasks.test.js -t "filters by"   # single test by name
```

Health check: `GET http://localhost:3000/health`.

## Architecture

- `index.js` builds the Express app, mounts `routes.js`, and only calls `listen()` when run directly (`require.main === module`). Tests import the app from here. A couple of routes (`/`, `/webhooks/task-update`) are defined in `index.js` instead of `routes.js`.
- `routes.js` holds every resource's routes in one router. Most handlers run SQL inline against `db` with validation inline. Exceptions: `/users` routes delegate to `UserController.js`; task list/detail use `get-tasks.js`; project detail uses `projectHelpers.getProjectStats`.
- `DB.js` exports a single shared `db` connection. Path is `:memory:` when `NODE_ENV === 'test'`, otherwise `DB_PATH` or `taskr.db`. Foreign keys are on.
- Auth (`auth.js`) is a stub: `x-api-key` header must equal `API_KEY` env (default `dev-key`). It's applied only to `DELETE /users/:id` and `DELETE /projects/:id`.
- Errors: handlers mostly respond directly with `{ error: message }`; `UserController` throws errors with a `.status` property that routes translate. Unique-constraint violations are detected by `err.message.includes('UNIQUE')` and mapped to 409.
- Task status values come from `VALID_TASK_STATUSES` in `misc/constants.js` and are also enforced by a CHECK constraint. `PUT /tasks/:id` sets/clears `completed_at` when status changes to/from `completed`.

## Schema and tests

- The schema is defined twice: `db/seed.js` (for the real DB) and `tests/schema.js` (for tests). Change both together.
- Tests set `process.env.NODE_ENV = 'test'` **before** requiring `../index`/`../DB`, so the in-memory DB is used. Each file calls `createSchema(db)` in `beforeAll` and wipes all tables in `beforeEach`.
- Test files must follow the naming pattern `<resource>.test.js` (e.g. `tasks.test.js`, `tags.test.js`). The current inconsistent names (`userTest.js`, `test-projects.js`) are a known problem and will be standardized; don't copy them.
- Jest `testMatch` in `package.json` lists files explicitly: `tests/*.test.js`, `tests/userTest.js`, `tests/test-projects.js`. Files not matching these won't run, which is another reason to use `<resource>.test.js`.

## Known debt (intentional, for refactoring practice)

- `routes.js` TODOs: split per resource, add a repository layer, extract validation middleware.
- Circular dependency: `projectHelpers.formatProjectSummary` lazily requires `routes.js` for `getTasksForProject`; `routes.js` lazily requires `projectHelpers`. Keep requires lazy unless you remove the cycle.
- Duplicated query helpers (`getUserById` exists in both `DB.js` and `UserController.js`); `misc/constants.js` contains helpers (`paginate`, `formatError`) that duplicate inline logic in `routes.js`.
- `UserController.createUser` sends a welcome email via `sendEmail.js` (a console-logging stub).
- `misc/oldRoutes.js` and `misc/temp.js` are dead code (not imported anywhere).
- Inconsistent file naming (`DB.js`, `UserController.js`, `get-tasks.js`, `projectHelpers.js`).
