const { db } = require('../connection');

// tagNames: tasks must carry every tag in the list (matched by exact, already-normalized name).
function findMany({ status, projectId, assigneeId, tagNames = [], limit = 20, offset = 0 } = {}) {
  let query = 'SELECT * FROM tasks';
  const conditions = [];
  const params = [];

  if (status) {
    conditions.push('status = ?');
    params.push(status);
  }
  if (projectId) {
    conditions.push('project_id = ?');
    params.push(projectId);
  }
  if (assigneeId) {
    conditions.push('assignee_id = ?');
    params.push(assigneeId);
  }
  if (tagNames.length) {
    const placeholders = tagNames.map(() => '?').join(', ');
    conditions.push(
      `id IN (SELECT tt.task_id FROM task_tags tt JOIN tags t ON t.id = tt.tag_id
              WHERE t.name IN (${placeholders})
              GROUP BY tt.task_id HAVING COUNT(DISTINCT t.id) = ?)`
    );
    params.push(...tagNames, tagNames.length);
  }
  if (conditions.length) {
    query += ' WHERE ' + conditions.join(' AND ');
  }
  query += ' ORDER BY created_at DESC LIMIT ? OFFSET ?';
  params.push(limit, offset);

  return db.prepare(query).all(params);
}

function findById(id) {
  return db.prepare('SELECT * FROM tasks WHERE id = ?').get(id);
}

function insert({ title, description, project_id, assignee_id, due_date }) {
  const result = db.prepare(
    'INSERT INTO tasks (title, description, project_id, assignee_id, due_date) VALUES (?, ?, ?, ?, ?)'
  ).run(title, description, project_id, assignee_id, due_date);
  return result.lastInsertRowid;
}

function update(id, { title, description, status, project_id, assignee_id, due_date, completed_at }) {
  db.prepare(
    'UPDATE tasks SET title=?, description=?, status=?, project_id=?, assignee_id=?, due_date=?, completed_at=? WHERE id=?'
  ).run(title, description, status, project_id, assignee_id, due_date, completed_at, id);
}

// Returns the number of rows deleted (0 or 1).
function remove(id) {
  return db.prepare('DELETE FROM tasks WHERE id = ?').run(id).changes;
}

module.exports = { findMany, findById, insert, update, remove };
