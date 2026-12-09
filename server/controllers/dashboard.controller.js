const Task = require('../models/Task');
const Issue = require('../models/Issue');
const Project = require('../models/Project');
const Activity = require('../models/Activity');
const asyncHandler = require('../utils/asyncHandler');
const { isAdmin } = require('../utils/projectAccess');

// GET /api/dashboard  - every number comes from the database
exports.getDashboard = asyncHandler(async (req, res) => {
  const user = req.user;
  const filter = isAdmin(user) ? {} : { $or: [{ owner: user._id }, { members: user._id }] };
  const projects = await Project.find(filter).select('name status');
  const ids = projects.map((p) => p._id);

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const [grouped, overdue, openIssues, activities] = await Promise.all([
    Task.aggregate([
      { $match: { project: { $in: ids } } },
      { $group: { _id: { project: '$project', status: '$status' }, count: { $sum: 1 } } },
    ]),
    Task.countDocuments({ project: { $in: ids }, status: { $ne: 'completed' }, dueDate: { $lt: today } }),
    Issue.countDocuments({ project: { $in: ids }, status: { $in: ['open', 'in_progress'] } }),
    Activity.find({ project: { $in: ids } })
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('actor', 'name')
      .populate('project', 'name'),
  ]);

  const tasksByStatus = { todo: 0, in_progress: 0, completed: 0 };
  const perProject = {};
  grouped.forEach((g) => {
    tasksByStatus[g._id.status] += g.count;
    const key = g._id.project.toString();
    perProject[key] = perProject[key] || { total: 0, completed: 0 };
    perProject[key].total += g.count;
    if (g._id.status === 'completed') perProject[key].completed += g.count;
  });

  const totalTasks = tasksByStatus.todo + tasksByStatus.in_progress + tasksByStatus.completed;

  const projectProgress = projects
    .map((p) => {
      const t = perProject[p._id.toString()] || { total: 0, completed: 0 };
      return {
        _id: p._id,
        name: p.name,
        total: t.total,
        completed: t.completed,
        percent: t.total ? Math.round((t.completed / t.total) * 100) : 0,
      };
    })
    .slice(0, 8);

  res.json({
    success: true,
    stats: {
      totalProjects: projects.length,
      totalTasks,
      completedTasks: tasksByStatus.completed,
      pendingTasks: tasksByStatus.todo + tasksByStatus.in_progress,
      overdueTasks: overdue,
      openIssues,
    },
    tasksByStatus,
    projectProgress,
    activities,
  });
});
