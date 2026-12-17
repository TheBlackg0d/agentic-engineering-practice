# API convention: adding a new endpoint to the Taskr API

Follow these rules whenever you add a new API endpoint. The request flow is always route → service → query.

## Where routes go

- New routes go in a dedicated file in `src/routes/`, one file per resource.
- The file name is the resource name in lowercase and plural: `src/routes/tasks.js`, `src/routes/projects.js`, `src/routes/tags.js`.
- If the resource's route file already exists, add the endpoint there. Never define routes in `src/app.js`.
- Endpoints nested under another resource (like `/tasks/:id/comments`) get their own router created with `express.Router({ mergeParams: true })`, so they can read the parent `:id`.

## Route file shape

Each route file exports a **named** Express router:

```js
// src/routes/tags.js
const express = require('express');
const tagsService = require('../services/tags');

const tagsRouter = express.Router();

tagsRouter.get('/', (req, res, next) => {
  try {
    res.json(tagsService.listTags());
  } catch (err) {
    next(err);
  }
});

tagsRouter.post('/', (req, res, next) => {
  try {
    const tag = tagsService.createTag(req.body);
    res.status(201).json(tag);
  } catch (err) {
    next(err);
  }
});

module.exports = { tagsRouter };
```

Paths inside the router are relative to the mount path (`'/'`, `'/:id'`), not the full URL.

## Handlers call services

- Every route handler calls a matching function in `src/services/` (e.g. `src/services/tags.js`) and does nothing else: read params, query and body from `req`, call the service, send the response.
- Validation and business logic belong in the service, never in the handler.
- Service files use the same lowercase plural name as the route file.

## Services call queries

- Services never touch `db`. All SQL lives in `src/db/queries/<resources>.js`, one exported function per statement (`findAll`, `findById`, `insert`, `update`, `remove`, ...), with no business rules.
- A service may call another resource's query file, for example to check that a referenced row exists.

## Errors

- Handlers never build error responses themselves (no `res.status(400).json(...)`). They pass errors to Express's `next` function.
- The error passed to `next` must carry a status code and a message: `{ status, message }`.
- Services signal failures by throwing `httpError(status, message)` from `src/utils/http-error.js`:

  ```js
  const { httpError, isUniqueViolation } = require('../utils/http-error');
  if (!tag) throw httpError(404, 'Tag not found');
  ```

  Map UNIQUE-constraint failures to 409 by checking `isUniqueViolation(err)` in the service.

  The handler's `catch` forwards it with `next(err)`.
- The shared error handler in `src/middleware/error-handler.js` turns `{ status, message }` into the JSON response `{ error: message }` with that status (500 if no status is set).

## Registering the router

Register every router in `src/app.js` with `app.use`, giving the resource path and the imported router:

```js
const { tagsRouter } = require('./routes/tags');

app.use('/tags', tagsRouter);
```

Register routers before the error handler (`app.use(errorHandler)`), which must stay last. Mount nested routers (`/tasks/:id/...`) before their parent (`/tasks`).

## Checklist for a new endpoint

1. Add the route to `src/routes/<resources>.js` (create the file and export a named router if it's a new resource).
2. Add or extend the matching function in `src/services/<resources>.js`.
3. Put any SQL in `src/db/queries/<resources>.js`.
4. Throw `httpError(status, message)` from the service; the handler forwards it with `next(err)`.
5. For a new resource, register the router in `src/app.js` with `app.use('/<resources>', <resources>Router)`.
6. Add tests in `tests/<resources>.test.js`.
