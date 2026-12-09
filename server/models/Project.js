const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
      minlength: [2, 'Project name must be at least 2 characters'],
      maxlength: [80, 'Project name must be at most 80 characters'],
    },
    description: { type: String, trim: true, maxlength: 1000, default: '' },
    // The person who created the project
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // Everyone who can see the project (the owner is always included)
    members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    deadline: { type: Date, default: null },
    status: {
      type: String,
      enum: ['active', 'on_hold', 'completed'],
      default: 'active',
    },
  },
  { timestamps: true }
);

// Speeds up "show me my projects" queries
projectSchema.index({ owner: 1 });
projectSchema.index({ members: 1 });

module.exports = mongoose.model('Project', projectSchema);
