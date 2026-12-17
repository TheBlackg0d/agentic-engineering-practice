# Testing standard: writing tests for the Taskr API

Follow these rules whenever you write or change tests for the Taskr API.

## File naming

- One test file per resource, named `<resource>.test.js` in lowercase plural, in `tests/`: `tests/tasks.test.js`, `tests/projects.test.js`, `tests/tags.test.js`.
- Don't copy the existing `tests/userTest.js` and `tests/test-projects.js` names. They are a known inconsistency that will be standardized.
- Jest only runs files that match `testMatch` in `package.json`. `tests/*.test.js` is already covered, so this naming needs no config change.

## Tools and database

- Use **Jest** as the test runner and **supertest** to send HTTP requests to the app.
- Tests run against an **in-memory SQLite database**, so no external setup is needed. `DB.js` uses `:memory:` when `NODE_ENV` is `test`.
- Set `process.env.NODE_ENV = 'test'` on the first line, **before** requiring the app or `DB.js`; otherwise the tests hit the real `taskr.db` file.
- Create the schema once with `createSchema(db)` from `tests/schema.js`, and clear every table in `beforeEach` so each test starts from a known state. Insert only the rows a test needs.
- Never depend on `npm run db:seed`, a running server, network access or environment variables beyond `NODE_ENV`.

```js
process.env.NODE_ENV = 'test';

const request = require('supertest');
const app = require('../index');
const { db } = require('../DB');
const { createSchema } = require('./schema');

beforeAll(() => {
  createSchema(db);
});

beforeEach(() => {
  db.exec('DELETE FROM task_tags; DELETE FROM comments; DELETE FROM tasks; DELETE FROM projects; DELETE FROM users; DELETE FROM tags;');
});
```

## Coverage

For **every endpoint**, write:

1. **The happy path:** a valid request succeeds, with the right status code (`200`, `201`) and response body.
2. **At least two error cases**, such as:
   - a missing or invalid required field → `400`
   - a resource that doesn't exist → `404`
   - a duplicate value (unique constraint) → `409`
   - a missing or wrong `x-api-key` on a protected route → `401`

For error cases, assert both the status code and that `res.body.error` is set.

Group tests with one `describe` block per endpoint, such as `describe('POST /tags', ...)`.

## Test descriptions

Write test descriptions in plain English, describing what the endpoint does from the caller's point of view, not how it's implemented.

- Good: `'creates a tag and returns it'`, `'rejects a tag without a name'`, `'returns 404 when the task does not exist'`
- Bad: `'calls tagService.createTag'`, `'runs INSERT INTO tags'`, `'throws error with status 400'`

## Running

The whole suite must run with:

```bash
npm test
```

with nothing else required beyond `npm install`. Run a single file with `npx jest tests/tags.test.js`.

Before finishing, run `npm test` and make sure every test passes.
