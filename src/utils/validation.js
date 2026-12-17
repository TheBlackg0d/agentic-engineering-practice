function isNonEmptyString(val) {
  return typeof val === 'string' && val.trim().length > 0;
}

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

module.exports = { isNonEmptyString, validateEmail };
