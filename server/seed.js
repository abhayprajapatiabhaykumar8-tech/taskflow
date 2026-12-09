// Adds demo users, a project, tasks, issues and activity so you can take screenshots fast.
// Run with:  npm run seed      (safe to run twice, it will not duplicate)
require('dotenv').config();
const mongoose = require('mongoose');
const User = require('./models/User');
const Project = require('./models/Project');
const Task = require('./models/Task');
const Issue = require('./models/Issue');
const Comment = require('./models/Comment');
const Activity = require('./models/Activity');

const daysAgo = (n) => new Date(Date.now() - n * 86400000);
const daysAhead = (n) => new Date(Date.now() + n * 86400000);

async function ensureUser(name, email, role) {
  return (await User.findOne({ email })) || User.create({ name, email, password: 'Demo1234', role });
}

(async () => {
  await mongoose.connect(process.env.MONGO_URI);

  if (await Project.findOne({ name: 'Website Redesign (Demo)' })) {
    console.log('Demo data already exists. Nothing to do.');
    return;
  }

  const admin = await ensureUser('Demo Admin', 'admin@taskflow.demo', 'admin');
  const manager = await ensureUser('Maya Manager', 'manager@taskflow.demo', 'manager');
  const dev = await ensureUser('Dev Patel', 'dev@taskflow.demo', 'developer');
  const dev2 = await ensureUser('Sara Singh', 'sara@taskflow.demo', 'developer');

  const web = await Project.create({
    name: 'Website Redesign (Demo)', description: 'Refresh the marketing site with a faster, cleaner design.',
    owner: manager._id, members: [manager._id, dev._id, dev2._id, admin._id], deadline: daysAhead(30), status: 'active',
  });
  const app = await Project.create({
    name: 'Mobile App Launch (Demo)', description: 'Ship version 1.0 of the mobile app.',
    owner: manager._id, members: [manager._id, dev._id], deadline: daysAhead(60), status: 'active',
  });

  const T = (project, title, status, priority, assignee, createdAgo, extra = {}) => ({
    title, project: project._id, status, priority, assignee: assignee ? assignee._id : null,
    createdBy: manager._id, createdAt: daysAgo(createdAgo),
    completedAt: status === 'completed' ? daysAgo(extra.doneAgo ?? 1) : null,
    dueDate: extra.due || null, description: extra.description || '',
  });

  const tasks = [
    T(web, 'Design new homepage layout', 'completed', 'high', dev, 75, { doneAgo: 60 }),
    T(web, 'Set up CI pipeline', 'completed', 'medium', dev2, 60, { doneAgo: 40 }),
    T(web, 'Write landing page copy', 'completed', 'low', dev, 45, { doneAgo: 25 }),
    T(web, 'Build responsive navigation', 'completed', 'high', dev2, 30, { doneAgo: 10 }),
    T(web, 'Implement contact form', 'in_progress', 'high', dev, 14, { due: daysAhead(5) }),
    T(web, 'Optimise images', 'in_progress', 'medium', dev2, 10, { due: daysAhead(9) }),
    T(web, 'Accessibility audit', 'todo', 'urgent', dev, 6, { due: daysAgo(2) }),
    T(web, 'Add analytics', 'todo', 'low', null, 4, { due: daysAhead(20) }),
    T(app, 'Create onboarding screens', 'completed', 'medium', dev, 35, { doneAgo: 15 }),
    T(app, 'Push notifications', 'in_progress', 'high', dev, 12, { due: daysAhead(12) }),
    T(app, 'Prepare store listing', 'todo', 'medium', manager, 5, { due: daysAhead(25) }),
    T(app, 'Beta tester feedback round', 'todo', 'low', null, 2),
  ];
  for (const t of tasks) await Task.create(t);

  const issues = await Issue.create([
    { title: 'Menu overlaps logo on small screens', description: 'On phones under 360px the menu covers the logo.',
      project: web._id, reporter: dev2._id, assignee: dev._id, priority: 'high', status: 'open' },
    { title: 'Contact form accepts empty email', description: 'The form submits without validating the email field.',
      project: web._id, reporter: manager._id, assignee: dev._id, priority: 'urgent', status: 'in_progress' },
    { title: 'Typo on pricing page', project: web._id, reporter: dev._id, assignee: dev2._id,
      priority: 'low', status: 'resolved', resolvedAt: daysAgo(3) },
    { title: 'App crashes when notifications are denied', description: 'Happens on first launch.',
      project: app._id, reporter: dev._id, assignee: dev._id, priority: 'high', status: 'open' },
  ]);

  await Comment.create([
    { body: 'I can reproduce this on an iPhone SE.', author: dev._id, parentType: 'issue', parentId: issues[0]._id, project: web._id },
    { body: 'Thanks, I will fix it today.', author: dev._id, parentType: 'issue', parentId: issues[1]._id, project: web._id },
  ]);

  const log = (actor, action, entityType, project, message, ago) =>
    ({ actor: actor._id, action, entityType, project: project._id, message, createdAt: daysAgo(ago) });
  await Activity.create([
    log(manager, 'created', 'project', web, 'created project "Website Redesign (Demo)"', 20),
    log(dev, 'moved', 'task', web, 'moved task "Implement contact form" to In Progress', 2),
    log(dev2, 'created', 'issue', web, 'reported issue "Menu overlaps logo on small screens"', 1),
    log(dev, 'commented', 'comment', web, 'commented on issue "Contact form accepts empty email"', 0.5),
    log(manager, 'created', 'project', app, 'created project "Mobile App Launch (Demo)"', 10),
  ]);

  console.log('Demo data created. Log in with:');
  console.log('  admin@taskflow.demo / Demo1234  (admin)');
  console.log('  manager@taskflow.demo / Demo1234  (manager)');
  console.log('  dev@taskflow.demo / Demo1234  (developer)');
})()
  .catch((err) => { console.error('Seed failed:', err.message); process.exitCode = 1; })
  .finally(() => mongoose.disconnect());
