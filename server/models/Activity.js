const mongoose = require('mongoose');

// One row per important action. Feeds the dashboard activity feed (audit trail).
const activitySchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    action: { type: String, required: true }, // created, updated, moved, commented...
    entityType: { type: String, enum: ['project', 'task', 'issue', 'comment'], required: true },
    entityId: { type: mongoose.Schema.Types.ObjectId },
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    message: { type: String, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

activitySchema.index({ project: 1, createdAt: -1 });

module.exports = mongoose.model('Activity', activitySchema);
