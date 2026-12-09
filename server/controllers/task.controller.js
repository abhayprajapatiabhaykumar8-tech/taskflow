const Task = require('../models/Task');
const Project = require('../models/Project');
const ApiError = require('../utils/ApiError');
const logActivity = require('../utils/logActivity');
const asyncHandler = require('../utils/asyncHandler');
const { isAdmin, isOwner, isMember, getProjectForUser } = require('../utils/projectAccess');

const STATUSES = ['todo', 'in_progress', 'completed'];
const PRIORITIES = ['low', 'medium', 'high', 'urgent'];
const STATUS_LABEL = { todo: 'To Do', in_progress: 'In Progress', completed: 'Completed' };

const POPULATE = [
  { path: 'assignee', select: 'name email role' },
  { path: 'createdBy', select: 'name' },
  { path: 'project', select: 'name owner status' },
];

const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// An assignee must belong to the same project
const checkAssignee = (project, assigneeId) => {
  if (assigneeId && !isMember(project, { _id: assigneeId })) {
    throw new ApiError(400, 'Assignee must be a member of the project');
  }
};

// Owner of the project, admin, or the person who created the task
const canEditAll = (task, project, user) =>
  isAdmin(user) || isOwner(project, user) || task.createdBy.toString() === user._id.toString();

// GET /api/tasks?project=&status=&priority=&assignee=me&search=&overdue=true
exports.getTasks = asyncHandler(async (req, res) => {
  const { project, status, priority, assignee, search, overdue } = req.query;
  const filter = {};

  if (project) {
    await getProjectForUser(project, req.user); // 403 if not a member
    filter.project = project;
  } else if (!isAdmin(req.user)) {
    // Only tasks from projects this person belongs to
    const ids = await Project.find({
      $or: [{ owner: req.user._id }, { members: req.user._id }],
    }).distinct('_id');
    filter.project = { $in: ids };
  }

  if (status && STATUSES.includes(status)) filter.status = status;
  if (priority && PRIORITIES.includes(priority)) filter.priority = priority;
  if (assignee === 'me') filter.assignee = req.user._id;
  if (search && search.trim()) {
    filter.title = { $regex: escapeRegex(search.trim()), $options: 'i' };
  }
  if (overdue === 'true') {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    filter.dueDate = { $lt: today };
    if (!filter.status) filter.status = { $ne: 'completed' };
  }

  // sort=order is used by the Kanban board (manual card order)
  const sort = req.query.sort === 'order' ? { order: 1, createdAt: -1 } : { createdAt: -1 };
  const tasks = await Task.find(filter).populate(POPULATE).sort(sort);
  res.json({ success: true, count: tasks.length, tasks });
});

// POST /api/tasks   (any member of the project)
exports.createTask = asyncHandler(async (req, res) => {
  const { project: projectId, title, description, assignee, priority, status, dueDate } = req.body;

  const project = await getProjectForUser(projectId, req.user);
  checkAssignee(project, assignee);

  const task = await Task.create({
    title,
    description,
    project: project._id,
    assignee: assignee || null,
    createdBy: req.user._id,
    priority,
    status,
    dueDate: dueDate || null,
    completedAt: status === 'completed' ? new Date() : null,
  });

  await logActivity({
    actor: req.user._id, action: 'created', entityType: 'task', entityId: task._id,
    project: project._id, message: `created task "${task.title}"`,
  });
  await task.populate(POPULATE);
  res.status(201).json({ success: true, task });
});

// GET /api/tasks/:id
exports.getTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw new ApiError(404, 'Task not found');
  await getProjectForUser(task.project, req.user);
  await task.populate(POPULATE);
  res.json({ success: true, task });
});

// PUT /api/tasks/:id
// Owner / admin / creator can change everything.
// The assignee can only change the status.
exports.updateTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw new ApiError(404, 'Task not found');
  const project = await getProjectForUser(task.project, req.user);

  const body = req.body;
  const detailFields = ['title', 'description', 'assignee', 'priority', 'dueDate'];
  const touchesDetails = detailFields.some((f) => body[f] !== undefined);

  if (!canEditAll(task, project, req.user)) {
    if (touchesDetails) {
      throw new ApiError(403, 'Only the project owner, task creator or an admin can edit task details');
    }
    const isAssignee = task.assignee && task.assignee.toString() === req.user._id.toString();
    if (!isAssignee) {
      throw new ApiError(403, 'Only the assignee can change the status of this task');
    }
  }

  const statusChanged = body.status !== undefined && body.status !== task.status;

  if (body.title !== undefined) task.title = body.title;
  if (body.description !== undefined) task.description = body.description;
  if (body.priority !== undefined) task.priority = body.priority;
  if (body.dueDate !== undefined) task.dueDate = body.dueDate || null;
  if (body.assignee !== undefined) {
    checkAssignee(project, body.assignee);
    task.assignee = body.assignee || null;
  }
  if (body.status !== undefined) {
    task.status = body.status;
    task.completedAt = body.status === 'completed' ? task.completedAt || new Date() : null;
  }

  await task.save();
  await logActivity({
    actor: req.user._id, action: statusChanged ? 'moved' : 'updated', entityType: 'task',
    entityId: task._id, project: project._id,
    message: statusChanged
      ? `moved task "${task.title}" to ${STATUS_LABEL[task.status]}`
      : `updated task "${task.title}"`,
  });
  await task.populate(POPULATE);
  res.json({ success: true, task });
});

// DELETE /api/tasks/:id   (owner, admin or creator)
exports.deleteTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw new ApiError(404, 'Task not found');
  const project = await getProjectForUser(task.project, req.user);

  if (!canEditAll(task, project, req.user)) {
    throw new ApiError(403, 'Only the project owner, task creator or an admin can delete this task');
  }
  await logActivity({
    actor: req.user._id, action: 'deleted', entityType: 'task', entityId: task._id,
    project: project._id, message: `deleted task "${task.title}"`,
  });
  await task.deleteOne();
  res.json({ success: true, message: 'Task deleted' });
});

// PUT /api/tasks/:id/move   body: { status, position }
// Used by the Kanban board. Puts the task in a column at a given position.
// Allowed for the assignee, the project owner, the task creator or an admin.
exports.moveTask = asyncHandler(async (req, res) => {
  const task = await Task.findById(req.params.id);
  if (!task) throw new ApiError(404, 'Task not found');
  const project = await getProjectForUser(task.project, req.user);

  const isAssignee = task.assignee && task.assignee.toString() === req.user._id.toString();
  if (!canEditAll(task, project, req.user) && !isAssignee) {
    throw new ApiError(403, 'Only the assignee, project owner, task creator or an admin can move this task');
  }

  const { status, position } = req.body;
  const statusChanged = status !== task.status;

  // The other cards already in the destination column, in their current order
  const column = await Task.find({ project: task.project, status, _id: { $ne: task._id } })
    .sort({ order: 1, createdAt: -1 })
    .select('_id');

  const ids = column.map((t) => t._id);
  ids.splice(Math.min(position, ids.length), 0, task._id);

  task.status = status;
  task.completedAt = status === 'completed' ? task.completedAt || new Date() : null;
  await task.save();

  if (statusChanged) {
    await logActivity({
      actor: req.user._id, action: 'moved', entityType: 'task', entityId: task._id,
      project: project._id, message: `moved task "${task.title}" to ${STATUS_LABEL[status]}`,
    });
  }

  // Renumber the destination column so the new order is saved
  await Task.bulkWrite(
    ids.map((id, index) => ({ updateOne: { filter: { _id: id }, update: { $set: { order: index } } } }))
  );

  res.json({ success: true, message: 'Task moved' });
});
