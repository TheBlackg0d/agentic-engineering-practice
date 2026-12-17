const Database = require('better-sqlite3');
const config = require('../config');

const dbPath = config.env === 'test' ? ':memory:' : config.dbPath;
const db = new Database(dbPath);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

module.exports = { db };
