# Tag filtering: design

## Intent

API users can put tags on tasks and list only the tasks that carry given tags. Creating tags, attaching them by id and detaching them already worked. This adds filtering, shows tags in the task list, and allows attaching a tag by name.

## Behavior

- **`GET /tasks?tag=<name>`** returns only tasks that carry that tag.
  - Matching is by name. The filter is lowercased and trimmed, the same way `POST /tags` stores names.
  - Several tags mean "all of them". They can be written as `?tag=a,b` or `?tag=a&tag=b`.
  - Empty values are ignored.
  - The tag filter combines with `status`, `project_id`, `assignee_id` and paging.
  - An unknown tag returns `[]`, not an error.
- **`GET /tasks`** includes a `tags` array on every task. It has the same shape as in `GET /tasks/:id`, and is `[]` for an untagged task.
- **`POST /tasks/:id/tags`** accepts `{ tag_id }` as before, or `{ name }`.
  - A name that doesn't match an existing tag creates the tag.
  - `tag_id` wins if both are sent.
  - If neither is sent: 400 `tag_id or name is required`.
  - Attaching a tag the task already has: 409.
  - The response is always `201 { task_id, tag_id }`.

## Non-goals

"Any of these tags" filtering, renaming or deleting tags, and tag counts.

## Approaches considered

1. **Chosen: filter by name in SQL, with a `GROUP BY … HAVING COUNT` subquery.** A single query handles "all of these tags" and fits into the existing `findMany`. The tags for the list view are loaded with one batched `IN (…)` query.
2. **Filter by tag id (`?tag_id=`).** Simpler SQL, but callers would have to look up ids first. Names are already unique, so filtering by name is friendlier.
3. **Filter in JavaScript after loading the tasks.** This would break paging, because `LIMIT` runs before the filter. Rejected.

## Constraints

The code follows the routes → services → db/queries → db/connection layers. Route files don't change.
