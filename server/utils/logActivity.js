const Activity = require('../models/Activity');

// Never lets a logging problem break the real request.
module.exports = async function logActivity({ actor, action, entityType, entityId, project, message }) {
  try {
    await Activity.create({ actor, action, entityType, entityId, project, message });
  } catch (err) {
    console.error('Activity log failed:', err.message);
  }
};
