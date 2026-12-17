const tasksQueries = require('../db/queries/tasks');
const projectsQueries = require('../db/queries/projects');
const usersQueries = require('../db/queries/users');
const tagsQueries = require('../db/queries/tags');
const commentsQueries = require('../db/queries/comments');
const { normalizeTagName } = require('./tags');
const { TASK_STATUSES } = require('../utils/constants');
const { httpError } = require('../utils/http-error');
const { isNonEmptyString } = require('../utils/validation');

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

function assertValidStatus(status) {
  if (status && !TASK_STATUSES.includes(status)) {
    throw httpError(400, `status must be one of: ${TASK_STATUSES.join(', ')}`);
  }
}

function findOrThrow(id) {
  const task = tasksQueries.findById(id);
  if (!task) throw httpError(404, 'Task not found');
  return task;
}

// Accepts ?tag=a,b or ?tag=a&tag=b; returns unique normalized names, empty values dropped.
function parseTagFilter(tag) {
  if (tag === undefined) return [];
  const values = Array.isArray(tag) ? tag : [tag];
  const names = values
    .flatMap((value) => String(value).split(','))
    .map(normalizeTagName)
    .filter((name) => name.length > 0);
  return [...new Set(names)];
}

function listTasks({ status, project_id, assignee_id, tag, page, page_size }) {
  assertValidStatus(status);
  const limit = Math.min(MAX_PAGE_SIZE, parseInt(page_size) || DEFAULT_PAGE_SIZE);
  const offset = ((parseInt(page) || 1) - 1) * limit;
  const tasks = tasksQueries.findMany({
    status: status || undefined,
    projectId: project_id ? parseInt(project_id) : undefined,
    assigneeId: assignee_id ? parseInt(assignee_id) : undefined,
    tagNames: parseTagFilter(tag),
    limit,
    offset
  });
  return withTags(tasks);
}

// Adds a `tags` array to every task, loading all tags with one query.
function withTags(tasks) {
  const tagsByTask = new Map(tasks.map((task) => [task.id, []]));
  for (const { task_id, ...tag } of tagsQueries.findByTaskIds([...tagsByTask.keys()])) {
    tagsByTask.get(task_id).push(tag);
  }
  return tasks.map((task) => ({ ...task, tags: tagsByTask.get(task.id) }));
}

function getTask(id) {
  const task = findOrThrow(id);
  task.tags = tagsQueries.findByTaskId(id);
  task.comments = commentsQueries.findByTaskId(id);
  return task;
}

function createTask({ title, description, project_id, assignee_id, due_date }) {
  if (!title || !isNonEmptyString(title)) throw httpError(400, 'title is required');
  if (project_id && !projectsQueries.findById(parseInt(project_id))) {
    throw httpError(400, 'project not found');
  }
  if (assignee_id && !usersQueries.findById(parseInt(assignee_id))) {
    throw httpError(400, 'assignee not found');
  }
  const id = tasksQueries.insert({
    title,
    description: description || null,
    project_id: project_id ? parseInt(project_id) : null,
    assignee_id: assignee_id ? parseInt(assignee_id) : null,
    due_date: due_date || null
  });
  return tasksQueries.findById(id);
}

// Setting status to 'completed' stamps completed_at; moving away from it clears it.
function updateTask(id, data) {
  const existing = findOrThrow(id);
  const { title, description, status, project_id, assignee_id, due_date } = data;
  assertValidStatus(status);

  const newStatus = status !== undefined ? status : existing.status;
  let completedAt;
  if (newStatus !== 'completed') completedAt = null;
  else if (existing.status !== 'completed') completedAt = new Date().toISOString();
  else completedAt = existing.completed_at;

  tasksQueries.update(id, {
    title: title !== undefined ? title : existing.title,
    description: description !== undefined ? description : existing.description,
    status: newStatus,
    project_id: project_id !== undefined ? project_id : existing.project_id,
    assignee_id: assignee_id !== undefined ? assignee_id : existing.assignee_id,
    due_date: due_date !== undefined ? due_date : existing.due_date,
    completed_at: completedAt
  });
  return tasksQueries.findById(id);
}

function deleteTask(id) {
  if (tasksQueries.remove(id) === 0) throw httpError(404, 'Task not found');
  return { deleted: true };
}

module.exports = { listTasks, getTask, createTask, updateTask, deleteTask };
