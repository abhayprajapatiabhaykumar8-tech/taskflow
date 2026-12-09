const mongoose = require('mongoose');

const commentSchema = new mongoose.Schema(
  {
    body: {
      type: String,
      required: [true, 'Comment cannot be empty'],
      trim: true,
      maxlength: [1000, 'Comment must be at most 1000 characters'],
    },
    author: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    // What the comment belongs to (issues for now, tasks are possible later)
    parentType: { type: String, enum: ['issue', 'task'], required: true },
    parentId: { type: mongoose.Schema.Types.ObjectId, required: true },
    project: { type: mongoose.Schema.Types.ObjectId, ref: 'Project', required: true },
  },
  { timestamps: true }
);

commentSchema.index({ parentType: 1, parentId: 1, createdAt: 1 });

module.exports = mongoose.model('Comment', commentSchema);
