# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Taskr API: a REST API for task management (users, projects, tasks, comments, tags). Node.js, Express 5, SQLite via `better-sqlite3` (synchronous API), Jest + supertest. CommonJS modules, no build step, no linter configured.

All source code lives in `src/`, split into layers: routes → services → db/queries → db/connection (see "Folder structure").

## Never do these things

- **Never put SQL or `db` access outside `src/db/`.** Queries go in `src/db/queries/<resources>.js`.
- **Never put validation or business logic in a route handler.** Handlers read the request, call one service function, and send the response.
- **Never call `db` or a query file from a route.** Routes only talk to services.
- **Never add a generic helper to `src/utils/`** without first checking whether it belongs in a specific service.

## Context files

Read the matching file before starting these tasks:

- `.claude/context/api-convention.md`: any task involving API routes or endpoints.
- `.claude/context/testing-standard.md`: any task involving tests or test coverage.

## Commands

```bash
npm install
npm run db:seed        # create schema + sample data in ./taskr.db (skips if users exist)
npm run db:reset       # delete taskr.db and re-seed
npm run dev            # node --watch src/server.js, port 3000 (PORT env overrides)
npm start
npm test               # all tests
npm run test:watch
npx jest tests/tasks.test.js            # single file
npx jest tests/tasks.test.js -t "filters by"   # single test by name
```

Health check: `GET http://localhost:3000/health`.

## Folder structure

```
src/
  app.js          builds the Express app, mounts routers, exports app (tests import this)
  server.js       starts the server (app.listen)
  config.js       env settings: env, port, dbPath, apiKey
  routes/         one Express router per resource, exported by name (usersRouter, tasksRouter, ...)
  services/       validation and business rules; throw httpError(status, message)
  db/
    connection.js the single shared better-sqlite3 connection
    schema.js     createSchema(db): the only schema definition (used by seed and tests)
    seed.js       sample data script
    queries/      prepared SQL, one function per statement, no business rules
  middleware/     auth, request-logger, error-handler
  utils/          constants (TASK_STATUSES), validation, http-error
```

Each layer only calls the one below it:

```
routes/  →  services/  →  db/queries/  →  db/connection.js
```

- **Routes call services.** A handler reads `req.params`, `req.query` and `req.body`, calls one service function, and sends the response. Routes never import `db/`.
- **Services call queries.** Services hold validation and business rules and never import `db/connection.js`.
- **Queries call the database connection.** Only files in `src/db/queries/` (plus `schema.js` and `seed.js`) use the `db` from `src/db/connection.js`.
- **Request flow:** a route handler calls a service. The service validates the input, calls query functions (including another resource's queries when it needs to, e.g. tasks checks that a project exists), and returns data or throws `httpError`. The handler forwards any error to `next(err)`. `middleware/error-handler.js` responds with `{ error: message }` and `err.status`, or 500 if none is set, and only logs the stack for errors of 500 and above.
- **Nested resources:** `/tasks/:id/comments` (`commentsRouter`) and `/tasks/:id/tags` (`taskTagsRouter` in `routes/tags.js`) use `mergeParams`. They're mounted before `/tasks` in `src/app.js`.
- **Database:** `src/db/connection.js` uses `:memory:` when `NODE_ENV === 'test'`, otherwise `DB_PATH` or `taskr.db`. Foreign keys are on.
- **Auth:** `middleware/auth.js` is a stub. The `x-api-key` header must equal `API_KEY` (default `dev-key`). It's applied only to `DELETE /users/:id` and `DELETE /projects/:id`.
- **Conflicts:** services map UNIQUE-constraint errors to 409 with `isUniqueViolation` from `utils/http-error.js`.
- **Tags:** `GET /tasks` adds a `tags` array to every task, loaded with one batched query (`queries/tags.findByTaskIds`). `?tag=a,b` filters to tasks that have all of the listed tags; the filter is applied in SQL by `queries/tasks.findMany`, so paging still works. Tag names are always normalized with `services/tags.normalizeTagName` (lowercase, trimmed). `POST /tasks/:id/tags` takes `tag_id` or `name`, and creates the tag if the name is new.
- **Tasks:** task statuses are `TASK_STATUSES` in `utils/constants.js`, also enforced by a CHECK constraint. `services/tasks.updateTask` sets `completed_at` when the status changes to `completed`, and clears it when the status changes away from `completed`.

## Naming conventions

- All files and folders use kebab-case: `error-handler.js`, `request-logger.js`, `http-error.js`. No camelCase, PascalCase or snake_case file names.
- Resource files are named after the resource in lowercase plural, and the name is the same in every layer: `routes/tasks.js`, `services/tasks.js`, `db/queries/tasks.js`, `tests/tasks.test.js`.
- Routers are exported by name as `<resources>Router` (`tasksRouter`). Nested routers use a descriptive name (`taskTagsRouter`).

## Tests

- One file per resource: `tests/<resources>.test.js`. Jest runs only `tests/*.test.js`.
- Tests set `process.env.NODE_ENV = 'test'` **before** requiring `../src/app` and `../src/db/connection`, so the in-memory DB is used. Each file calls `createSchema(db)` from `../src/db/schema` in `beforeAll` and wipes all tables in `beforeEach`.

## Known debt

Current behavior that is known to be wrong or incomplete:

- `PUT /users/:id` with a duplicate email returns 500, not 409.
- `PUT /tasks/:id` and `PUT /projects/:id` don't check that the ids they reference exist.
- Non-numeric `:id` values become `NaN` and show up as a 404.
- Auth is a static API-key stub. `services/email.js` only logs to the console. The welcome email is sent from `services/users.createUser`.
