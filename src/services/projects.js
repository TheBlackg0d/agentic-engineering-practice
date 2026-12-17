const projectsQueries = require('../db/queries/projects');
const { httpError } = require('../utils/http-error');
const { isNonEmptyString } = require('../utils/validation');

function findOrThrow(id) {
  const project = projectsQueries.findById(id);
  if (!project) throw httpError(404, 'Project not found');
  return project;
}

function buildStats(projectId) {
  const stats = { total: 0, active: 0, completed: 0, archived: 0 };
  for (const row of projectsQueries.countTasksByStatus(projectId)) {
    stats[row.status] = row.count;
    stats.total += row.count;
  }
  return stats;
}

function listProjects() {
  return projectsQueries.findAll();
}

function getProject(id) {
  const project = findOrThrow(id);
  return { ...project, stats: buildStats(id) };
}

function createProject({ name, description, owner_id }) {
  if (!name || !isNonEmptyString(name)) throw httpError(400, 'name is required');
  const id = projectsQueries.insert({
    name,
    description: description || null,
    owner_id: owner_id || null
  });
  return projectsQueries.findById(id);
}

function updateProject(id, data) {
  const existing = findOrThrow(id);
  projectsQueries.update(id, {
    name: data.name !== undefined ? data.name : existing.name,
    description: data.description !== undefined ? data.description : existing.description,
    owner_id: data.owner_id !== undefined ? data.owner_id : existing.owner_id
  });
  return projectsQueries.findById(id);
}

function deleteProject(id) {
  if (projectsQueries.remove(id) === 0) throw httpError(404, 'Project not found');
  return { deleted: true };
}

module.exports = { listProjects, getProject, createProject, updateProject, deleteProject };
