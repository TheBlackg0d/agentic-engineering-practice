// TEMPORARY shim during the refactor: re-exports the single connection from src/db.
const { db } = require('./src/db/connection');

function getUserById(id) {
  return db.prepare('SELECT * FROM users WHERE id = ?').get(id);
}

function getProjectById(id) {
  return db.prepare('SELECT * FROM projects WHERE id = ?').get(id);
}

module.exports = { db, getUserById, getProjectById };
