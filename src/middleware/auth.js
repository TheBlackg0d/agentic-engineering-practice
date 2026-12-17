// TODO: replace with real JWT validation
const config = require('../config');

function authenticate(req, res, next) {
  if (req.headers['x-api-key'] === config.apiKey) {
    return next();
  }
  res.status(401).json({ error: 'Unauthorized' });
}

module.exports = { authenticate };
