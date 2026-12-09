const Project = require('../models/Project');
const User = require('../models/User');
const Task = require('../models/Task');
const Issue = require('../models/Issue');
const Comment = require('../models/Comment');
const Activity = require('../models/Activity');
const logActivity = require('../utils/logActivity');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const POPULATE = [
  { path: 'owner', select: 'name email role' },
  { path: 'members', select: 'name email role' },
];

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const isAdmin = (user) => user.role === 'admin';
const isOwner = (project, user) => project.owner.toString() === user._id.toString();
const isMember = (project, user) =>
  isOwner(project, user) ||
  project.members.some((m) => m.toString() === user._id.toString());

// Make sure the owner is always in the members list, remove duplicates,
// and check that every member ID belongs to a real user.
const cleanMembers = async (ownerId, members = []) => {
  const ids = [...new Set([ownerId.toString(), ...members.map(String)])];
  const found = await User.countDocuments({ _id: { $in: ids } });
  if (found !== ids.length) throw new ApiError(400, 'One or more members do not exist');
  return ids;
};

// Loads a project and checks the person is allowed to see it
const getProjectOr404 = async (id, user, { needManage = false } = {}) => {
  const project = await Project.findById(id);
  if (!project) throw new ApiError(404, 'Project not found');

  if (needManage) {
    if (!isAdmin(user) && !isOwner(project, user)) {
      throw new ApiError(403, 'Only the project owner or an admin can do this');
    }
  } else if (!isAdmin(user) && !isMember(project, user)) {
    throw new ApiError(403, 'You are not a member of this project');
  }
  return project;
};

// GET /api/projects?search=&status=
exports.getProjects = asyncHandler(async (req, res) => {
  const { search, status } = req.query;
  const filter = {};

  // Admins see everything. Everyone else only sees projects they belong to.
  if (!isAdmin(req.user)) {
    filter.$or = [{ owner: req.user._id }, { members: req.user._id }];
  }
  if (status && ['active', 'on_hold', 'completed'].includes(status)) {
    filter.status = status;
  }
  if (search && search.trim()) {
    filter.name = { $regex: escapeRegex(search.trim()), $options: 'i' };
  }

  const projects = await Project.find(filter).populate(POPULATE).sort({ createdAt: -1 });
  res.json({ success: true, count: projects.length, projects });
});

// POST /api/projects   (admin, manager)
exports.createProject = asyncHandler(async (req, res) => {
  const { name, description, deadline, status, members } = req.body;

  const project = await Project.create({
    name,
    description,
    deadline: deadline || null,
    status,
    owner: req.user._id,
    members: await cleanMembers(req.user._id, members),
  });

  await logActivity({
    actor: req.user._id, action: 'created', entityType: 'project', entityId: project._id,
    project: project._id, message: `created project "${project.name}"`,
  });
  await project.populate(POPULATE);
  res.status(201).json({ success: true, project });
});

// GET /api/projects/:id
exports.getProject = asyncHandler(async (req, res) => {
  const project = await getProjectOr404(req.params.id, req.user);
  await project.populate(POPULATE);
  res.json({ success: true, project });
});

// PUT /api/projects/:id   (owner or admin)
exports.updateProject = asyncHandler(async (req, res) => {
  const project = await getProjectOr404(req.params.id, req.user, { needManage: true });

  // Only these fields can be changed (prevents changing the owner by mistake)
  const { name, description, deadline, status, members } = req.body;
  if (name !== undefined) project.name = name;
  if (description !== undefined) project.description = description;
  if (deadline !== undefined) project.deadline = deadline || null;
  if (status !== undefined) project.status = status;
  if (members !== undefined) project.members = await cleanMembers(project.owner, members);

  await project.save();
  await logActivity({
    actor: req.user._id, action: 'updated', entityType: 'project', entityId: project._id,
    project: project._id, message: `updated project "${project.name}"`,
  });
  await project.populate(POPULATE);
  res.json({ success: true, project });
});

// DELETE /api/projects/:id   (owner or admin)
exports.deleteProject = asyncHandler(async (req, res) => {
  const project = await getProjectOr404(req.params.id, req.user, { needManage: true });
  // Remove everything that belongs to the project
  await Task.deleteMany({ project: project._id });
  await Issue.deleteMany({ project: project._id });
  await Comment.deleteMany({ project: project._id });
  await Activity.deleteMany({ project: project._id });
  await project.deleteOne();
  res.json({ success: true, message: 'Project deleted' });
});
