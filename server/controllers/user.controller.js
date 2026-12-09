const User = require('../models/User');
const Project = require('../models/Project');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

// GET /api/users
// Admin and manager: everyone (needed to pick project members).
// Developer: only people who share a project with them.
exports.getUsers = asyncHandler(async (req, res) => {
  let filter = {};

  if (req.user.role === 'developer') {
    const projects = await Project.find({
      $or: [{ owner: req.user._id }, { members: req.user._id }],
    }).select('owner members');

    const ids = new Set([req.user._id.toString()]);
    projects.forEach((p) => {
      ids.add(p.owner.toString());
      p.members.forEach((m) => ids.add(m.toString()));
    });
    filter = { _id: { $in: [...ids] } };
  }

  const users = await User.find(filter).select('name email role avatar createdAt').sort({ name: 1 });
  res.json({ success: true, count: users.length, users });
});

// POST /api/users   (admin) - add a team member with a temporary password
exports.createUser = asyncHandler(async (req, res) => {
  const { name, email, password, role } = req.body;
  const user = await User.create({ name, email, password, role: role || 'developer' });
  res.status(201).json({ success: true, user });
});

// PUT /api/users/:id/role   (admin)
exports.updateRole = asyncHandler(async (req, res) => {
  const target = await User.findById(req.params.id);
  if (!target) throw new ApiError(404, 'User not found');

  const { role } = req.body;
  if (target.role === 'admin' && role !== 'admin') {
    const admins = await User.countDocuments({ role: 'admin' });
    if (admins <= 1) throw new ApiError(400, 'There must be at least one admin');
  }

  target.role = role;
  await target.save();
  res.json({ success: true, user: target });
});
