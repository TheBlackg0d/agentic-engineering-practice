const { db } = require('../connection');

function findAll() {
  return db.prepare('SELECT * FROM tags ORDER BY name ASC').all();
}

function findById(id) {
  return db.prepare('SELECT * FROM tags WHERE id = ?').get(id);
}

function findByName(name) {
  return db.prepare('SELECT * FROM tags WHERE name = ?').get(name);
}

function insert({ name }) {
  return db.prepare('INSERT INTO tags (name) VALUES (?)').run(name).lastInsertRowid;
}

function findByTaskId(taskId) {
  return db.prepare(
    'SELECT t.* FROM tags t JOIN task_tags tt ON tt.tag_id = t.id WHERE tt.task_id = ?'
  ).all(taskId);
}

// Returns [{ task_id, id, name }] for all the given tasks in one query.
function findByTaskIds(taskIds) {
  if (taskIds.length === 0) return [];
  const placeholders = taskIds.map(() => '?').join(', ');
  return db.prepare(
    `SELECT tt.task_id, t.* FROM tags t JOIN task_tags tt ON tt.tag_id = t.id WHERE tt.task_id IN (${placeholders})`
  ).all(taskIds);
}

function attachToTask(taskId, tagId) {
  db.prepare('INSERT INTO task_tags (task_id, tag_id) VALUES (?, ?)').run(taskId, tagId);
}

// Returns the number of links removed (0 or 1).
function detachFromTask(taskId, tagId) {
  return db.prepare('DELETE FROM task_tags WHERE task_id = ? AND tag_id = ?').run(taskId, tagId).changes;
}

module.exports = { findAll, findById, findByName, insert, findByTaskId, findByTaskIds, attachToTask, detachFromTask };
