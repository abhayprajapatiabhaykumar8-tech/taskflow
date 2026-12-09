const mongoose = require('mongoose');
const Task = require('../models/Task');
const asyncHandler = require('../utils/asyncHandler');
const { getProjectIds } = require('../utils/projectAccess');

const monthKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

// GET /api/reports/summary?months=6
exports.getSummary = asyncHandler(async (req, res) => {
  const months = Math.min(Math.max(parseInt(req.query.months, 10) || 6, 1), 12);
  const ids = await getProjectIds(req.user);

  // First day of the oldest month in the range
  const now = new Date();
  const start = new Date(now.getFullYear(), now.getMonth() - (months - 1), 1);

  const monthly = (field) =>
    Task.aggregate([
      { $match: { project: { $in: ids }, [field]: { $gte: start } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m', date: `$${field}` } }, count: { $sum: 1 } } },
    ]);

  const [created, completed, productivity, priority, totals] = await Promise.all([
    monthly('createdAt'),
    monthly('completedAt'),
    Task.aggregate([
      { $match: { project: { $in: ids }, assignee: { $ne: null } } },
      {
        $group: {
          _id: '$assignee',
          total: { $sum: 1 },
          completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
        },
      },
      { $sort: { completed: -1, total: -1 } },
      { $limit: 10 },
      { $lookup: { from: 'users', localField: '_id', foreignField: '_id', as: 'user' } },
      { $project: { total: 1, completed: 1, name: { $arrayElemAt: ['$user.name', 0] } } },
    ]),
    Task.aggregate([
      { $match: { project: { $in: ids } } },
      { $group: { _id: '$priority', count: { $sum: 1 } } },
    ]),
    Task.aggregate([
      { $match: { project: { $in: ids } } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
  ]);

  // Build one entry per month, even months with no tasks
  const labels = [];
  for (let i = 0; i < months; i += 1) {
    labels.push(monthKey(new Date(now.getFullYear(), now.getMonth() - (months - 1) + i, 1)));
  }
  const toMap = (rows) => Object.fromEntries(rows.map((r) => [r._id, r.count]));
  const createdMap = toMap(created);
  const completedMap = toMap(completed);

  const statusMap = toMap(totals);
  const total = (statusMap.todo || 0) + (statusMap.in_progress || 0) + (statusMap.completed || 0);

  res.json({
    success: true,
    months: labels.map((m) => ({ month: m, created: createdMap[m] || 0, completed: completedMap[m] || 0 })),
    productivity: productivity.map((p) => ({ name: p.name || 'Unknown', total: p.total, completed: p.completed })),
    priority: {
      low: toMap(priority).low || 0,
      medium: toMap(priority).medium || 0,
      high: toMap(priority).high || 0,
      urgent: toMap(priority).urgent || 0,
    },
    totals: {
      total,
      completed: statusMap.completed || 0,
      completionRate: total ? Math.round(((statusMap.completed || 0) / total) * 100) : 0,
    },
  });
});

// Stops spreadsheet programs from running a cell as a formula (CSV injection)
const csvCell = (value) => {
  let text = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  return `"${text.replace(/"/g, '""')}"`;
};

// GET /api/reports/export.csv
exports.exportCsv = asyncHandler(async (req, res) => {
  const ids = await getProjectIds(req.user);
  const tasks = await Task.find({ project: { $in: ids } })
    .populate('project', 'name')
    .populate('assignee', 'name')
    .populate('createdBy', 'name')
    .sort({ createdAt: -1 });

  const header = ['Title', 'Project', 'Status', 'Priority', 'Assignee', 'Created by', 'Due date', 'Completed at', 'Created at'];
  const day = (d) => (d ? new Date(d).toISOString().slice(0, 10) : '');
  const rows = tasks.map((t) => [
    t.title,
    t.project ? t.project.name : '',
    t.status,
    t.priority,
    t.assignee ? t.assignee.name : '',
    t.createdBy ? t.createdBy.name : '',
    day(t.dueDate),
    day(t.completedAt),
    day(t.createdAt),
  ]);

  const csv = [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\r\n');
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="taskflow-tasks.csv"');
  res.send('\uFEFF' + csv); // BOM so Excel reads UTF-8 correctly
});
