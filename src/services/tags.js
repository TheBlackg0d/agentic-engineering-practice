const tagsQueries = require('../db/queries/tags');
const tasksQueries = require('../db/queries/tasks');
const { httpError, isUniqueViolation } = require('../utils/http-error');
const { isNonEmptyString } = require('../utils/validation');

function normalizeTagName(name) {
  return name.toLowerCase().trim();
}

function listTags() {
  return tagsQueries.findAll();
}

function createTag({ name }) {
  if (!name || !isNonEmptyString(name)) throw httpError(400, 'name is required');
  let id;
  try {
    id = tagsQueries.insert({ name: normalizeTagName(name) });
  } catch (err) {
    if (isUniqueViolation(err)) throw httpError(409, 'tag already exists');
    throw err;
  }
  return tagsQueries.findById(id);
}

function addTagToTask(taskId, { tag_id }) {
  if (!tasksQueries.findById(taskId)) throw httpError(404, 'Task not found');
  if (!tag_id) throw httpError(400, 'tag_id is required');
  const tagId = parseInt(tag_id);
  if (!tagsQueries.findById(tagId)) throw httpError(404, 'Tag not found');

  try {
    tagsQueries.attachToTask(taskId, tagId);
  } catch (err) {
    if (isUniqueViolation(err)) throw httpError(409, 'tag already applied to this task');
    throw err;
  }
  return { task_id: taskId, tag_id: tagId };
}

function removeTagFromTask(taskId, tagId) {
  if (tagsQueries.detachFromTask(taskId, tagId) === 0) {
    throw httpError(404, 'Tag not applied to this task');
  }
  return { deleted: true };
}

module.exports = { normalizeTagName, listTags, createTag, addTagToTask, removeTagFromTask };
