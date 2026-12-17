const config = {
  env: process.env.NODE_ENV || 'development',
  port: process.env.PORT || 3000,
  dbPath: process.env.DB_PATH || 'taskr.db',
  apiKey: process.env.API_KEY || 'dev-key'
};

module.exports = config;
