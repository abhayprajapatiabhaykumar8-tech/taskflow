const Project = require('../models/Project');
const ApiError = require('./ApiError');

const isAdmin = (user) => user.role === 'admin';
const isOwner = (project, user) => project.owner.toString() === user._id.toString();
const isMember = (project, user) =>
  isOwner(project, user) ||
  project.members.some((m) => m.toString() === user._id.toString());

// Loads a project and makes sure this person is allowed to work in it
const getProjectForUser = async (projectId, user) => {
  const project = await Project.findById(projectId);
  if (!project) throw new ApiError(404, 'Project not found');
  if (!isAdmin(user) && !isMember(project, user)) {
    throw new ApiError(403, 'You are not a member of this project');
  }
  return project;
};

// IDs of every project this person can see (admins see all)
const getProjectIds = (user) => {
  const filter = isAdmin(user) ? {} : { $or: [{ owner: user._id }, { members: user._id }] };
  return Project.find(filter).distinct('_id');
};

module.exports = { isAdmin, isOwner, isMember, getProjectForUser, getProjectIds };
