// Creates an Error the error-handler middleware turns into { error: message } with this status.
function httpError(status, message) {
  const err = new Error(message);
  err.status = status;
  return err;
}

function isUniqueViolation(err) {
  return Boolean(err && err.message && err.message.includes('UNIQUE'));
}

module.exports = { httpError, isUniqueViolation };
