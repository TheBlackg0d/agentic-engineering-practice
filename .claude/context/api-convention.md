# API convention: adding a new endpoint to the Taskr API

Follow these rules whenever you add a new API endpoint. They describe the target structure after the refactor. Don't follow the current `routes.js` pattern (inline SQL and validation in one big router).

## Where routes go

- New routes go in a dedicated file in `src/routes/`, one file per resource.
- The file name is the resource name in lowercase and plural: `src/routes/tasks.js`, `src/routes/projects.js`, `src/routes/tags.js`.
- If the resource's route file already exists, add the endpoint there. Never add it to the root `routes.js` or to `index.js`.

## Route file shape

Each route file exports a **named** Express router:

```js
// src/routes/tags.js
const express = require('express');
const tagService = require('../services/tags');

const tagsRouter = express.Router();

tagsRouter.get('/', (req, res, next) => {
  try {
    res.json(tagService.listTags());
  } catch (err) {
    next(err);
  }
});

tagsRouter.post('/', (req, res, next) => {
  try {
    const tag = tagService.createTag(req.body);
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
- Business logic, validation and database access belong in the service, never in the handler.
- Service files use the same lowercase plural name as the route file.

## Errors

- Handlers never build error responses themselves (no `res.status(400).json(...)`). They pass errors to Express's `next` function.
- The error passed to `next` must carry a status code and a message: `{ status, message }`.
- Services signal failures by throwing an error with `status` and `message`, for example:

  ```js
  const err = new Error('Tag not found');
  err.status = 404;
  throw err;
  ```

  The handler's `catch` forwards it with `next(err)`.
- For a failure detected in the handler itself, call `next({ status: 400, message: 'name is required' })`.
- The shared error handler in `middleware.js` turns `{ status, message }` into the JSON response `{ error: message }` with that status (500 if no status is set).

## Registering the router

Register every router in `src/index.js` with `app.use`, giving the resource path and the imported router:

```js
const { tagsRouter } = require('./routes/tags');

app.use('/tags', tagsRouter);
```

Register routers before the error handler (`app.use(errorHandler)`), which must stay last.

## Checklist for a new endpoint

1. Add the route to `src/routes/<resources>.js` (create the file and export a named router if it's a new resource).
2. Add or extend the matching function in `src/services/<resources>.js`.
3. Pass all errors to `next` with `{ status, message }`.
4. For a new resource, register the router in `src/index.js` with `app.use('/<resources>', <resources>Router)`.
5. Add tests in `tests/<resources>.test.js`.
