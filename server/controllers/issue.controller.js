const Issue = require('../models/Issue');
const Comment = require('../models/Comment');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const logActivity = require('../utils/logActivity');
const {
  isAdmin, isOwner, isMember, getProjectForUser, getProjectIds,
} = require('../utils/projectAccess');

const STATUSES = ['open', 'in_progress', 'resolved', 'closed'];
const PRIORITIES = ['low', 'medium', 'high', 'urgent'];
const LABELS = { open: 'Open', in_progress: 'In Progress', resolved: 'Resolved', closed: 'Closed' };

const POPULATE = [
  { path: 'reporter', select: 'name' },
  { path: 'assignee', select: 'name email role' },
  { path: 'project', select: 'name owner' },
];

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const checkAssignee = (project, assigneeId) => {
  if (assigneeId && !isMember(project, { _id: assigneeId })) {
    throw new ApiError(400, 'Assignee must be a member of the project');
  }
};

// Project owner, admin, or the person who reported the issue
const canEditAll = (issue, project, user) =>
  isAdmin(user) || isOwner(project, user) || issue.reporter.toString() === user._id.toString();

// GET /api/issues?project=&status=&priority=&assignee=me&search=
exports.getIssues = asyncHandler(async (req, res) => {
  const { project, status, priority, assignee, search } = req.query;
  const filter = {};

  if (project) {
    await getProjectForUser(project, req.user);
    filter.project = project;
  } else {
    filter.project = { $in: await getProjectIds(req.user) };
  }
  if (status && STATUSES.includes(status)) filter.status = status;
  if (priority && PRIORITIES.includes(priority)) filter.priority = priority;
  if (assignee === 'me') filter.assignee = req.user._id;
  if (search && search.trim()) {
    filter.title = { $regex: escapeRegex(search.trim()), $options: 'i' };
  }

  const issues = await Issue.find(filter).populate(POPULATE).sort({ createdAt: -1 });
  res.json({ success: true, count: issues.length, issues });
});

// POST /api/issues   (any project member can report a bug)
exports.createIssue = asyncHandler(async (req, res) => {
  const { project: projectId, title, description, assignee, priority } = req.body;
  const project = await getProjectForUser(projectId, req.user);
  checkAssignee(project, assignee);

  const issue = await Issue.create({
    title, description, priority,
    project: project._id,
    assignee: assignee || null,
    reporter: req.user._id,
  });

  await logActivity({
    actor: req.user._id, action: 'created', entityType: 'issue', entityId: issue._id,
    project: project._id, message: `reported issue "${issue.title}"`,
  });

  await issue.populate(POPULATE);
  res.status(201).json({ success: true, issue });
});

// GET /api/issues/:id
exports.getIssue = asyncHandler(async (req, res) => {
  const issue = await Issue.findById(req.params.id);
  if (!issue) throw new ApiError(404, 'Issue not found');
  await getProjectForUser(issue.project, req.user);
  await issue.populate(POPULATE);
  res.json({ success: true, issue });
});

// PUT /api/issues/:id
// Owner / admin / reporter can change everything. The assignee can change the status.
exports.updateIssue = asyncHandler(async (req, res) => {
  const issue = await Issue.findById(req.params.id);
  if (!issue) throw new ApiError(404, 'Issue not found');
  const project = await getProjectForUser(issue.project, req.user);

  const body = req.body;
  const touchesDetails = ['title', 'description', 'assignee', 'priority'].some((f) => body[f] !== undefined);

  if (!canEditAll(issue, project, req.user)) {
    if (touchesDetails) {
      throw new ApiError(403, 'Only the project owner, reporter or an admin can edit issue details');
    }
    const isAssignee = issue.assignee && issue.assignee.toString() === req.user._id.toString();
    if (!isAssignee) throw new ApiError(403, 'Only the assignee can change the status of this issue');
  }

  const statusChanged = body.status !== undefined && body.status !== issue.status;

  if (body.title !== undefined) issue.title = body.title;
  if (body.description !== undefined) issue.description = body.description;
  if (body.priority !== undefined) issue.priority = body.priority;
  if (body.assignee !== undefined) {
    checkAssignee(project, body.assignee);
    issue.assignee = body.assignee || null;
  }
  if (body.status !== undefined) {
    issue.status = body.status;
    issue.resolvedAt = ['resolved', 'closed'].includes(body.status) ? issue.resolvedAt || new Date() : null;
  }

  await issue.save();

  await logActivity({
    actor: req.user._id, action: statusChanged ? 'status' : 'updated', entityType: 'issue',
    entityId: issue._id, project: project._id,
    message: statusChanged
      ? `set issue "${issue.title}" to ${LABELS[issue.status]}`
      : `updated issue "${issue.title}"`,
  });

  await issue.populate(POPULATE);
  res.json({ success: true, issue });
});

// DELETE /api/issues/:id   (owner, admin or reporter)
exports.deleteIssue = asyncHandler(async (req, res) => {
  const issue = await Issue.findById(req.params.id);
  if (!issue) throw new ApiError(404, 'Issue not found');
  const project = await getProjectForUser(issue.project, req.user);

  if (!canEditAll(issue, project, req.user)) {
    throw new ApiError(403, 'Only the project owner, reporter or an admin can delete this issue');
  }
  await Comment.deleteMany({ parentType: 'issue', parentId: issue._id });
  await issue.deleteOne();
  res.json({ success: true, message: 'Issue deleted' });
});

// GET /api/issues/:id/comments
exports.getComments = asyncHandler(async (req, res) => {
  const issue = await Issue.findById(req.params.id);
  if (!issue) throw new ApiError(404, 'Issue not found');
  await getProjectForUser(issue.project, req.user);

  const comments = await Comment.find({ parentType: 'issue', parentId: issue._id })
    .populate('author', 'name role')
    .sort({ createdAt: 1 });
  res.json({ success: true, count: comments.length, comments });
});

// POST /api/issues/:id/comments   (any project member)
exports.addComment = asyncHandler(async (req, res) => {
  const issue = await Issue.findById(req.params.id);
  if (!issue) throw new ApiError(404, 'Issue not found');
  await getProjectForUser(issue.project, req.user);

  const comment = await Comment.create({
    body: req.body.body,
    author: req.user._id,
    parentType: 'issue',
    parentId: issue._id,
    project: issue.project,
  });

  await logActivity({
    actor: req.user._id, action: 'commented', entityType: 'comment', entityId: comment._id,
    project: issue.project, message: `commented on issue "${issue.title}"`,
  });

  await comment.populate('author', 'name role');
  res.status(201).json({ success: true, comment });
});
