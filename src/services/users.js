const usersQueries = require('../db/queries/users');
const { sendEmail } = require('./email');
const { httpError, isUniqueViolation } = require('../utils/http-error');
const { isNonEmptyString, validateEmail } = require('../utils/validation');

function listUsers() {
  return usersQueries.findAll();
}

function getUser(id) {
  const user = usersQueries.findById(id);
  if (!user) throw httpError(404, 'User not found');
  return user;
}

async function createUser({ name, email }) {
  if (!name || !isNonEmptyString(name)) throw httpError(400, 'name is required');
  if (!email || !isNonEmptyString(email)) throw httpError(400, 'email is required');
  if (!validateEmail(email)) throw httpError(400, 'Invalid email address');

  let id;
  try {
    id = usersQueries.insert({ name, email });
  } catch (err) {
    if (isUniqueViolation(err)) throw httpError(409, 'email already exists');
    throw err;
  }
  const user = usersQueries.findById(id);

  // TODO: move to a notification service
  await sendEmail({
    to: user.email,
    subject: 'Welcome to Taskr!',
    body: `Hi ${user.name}, your account is ready. Start managing your tasks at taskr.io.`
  });

  return user;
}

// Known quirk kept on purpose: a duplicate email here surfaces as a 500, not a 409.
function updateUser(id, data) {
  const existing = getUser(id);
  usersQueries.update(id, {
    name: data.name !== undefined ? data.name : existing.name,
    email: data.email !== undefined ? data.email : existing.email
  });
  return usersQueries.findById(id);
}

function deleteUser(id) {
  if (usersQueries.remove(id) === 0) throw httpError(404, 'User not found');
  return { deleted: true };
}

module.exports = { listUsers, getUser, createUser, updateUser, deleteUser };
