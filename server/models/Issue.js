const mongoose = require('mongoose');

const issueSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Issue title is required'],
      trim: true,
      minlength: [2, 'Issue title must be at least 2 characters'],
      maxlength: [120, 'Issue title must be at most 120 characters'],
    },
    description: { type: String, trim: true, maxlength: 3000, default: '' },
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
    reporter: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    assignee: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
    priority: { type: String, enum: ['low', 'medium', 'high', 'urgent'], default: 'medium' },
    status: { type: String, enum: ['open', 'in_progress', 'resolved', 'closed'], default: 'open' },
    resolvedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

issueSchema.index({ project: 1, status: 1 });
issueSchema.index({ assignee: 1 });

module.exports = mongoose.model('Issue', issueSchema);
