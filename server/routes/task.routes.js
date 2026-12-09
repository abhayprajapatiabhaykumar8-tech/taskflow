const express = require('express');
const { body, param } = require('express-validator');

const {
  getTasks,
  createTask,
  getTask,
  updateTask,
  deleteTask,
  moveTask,
} = require('../controllers/task.controller');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();
router.use(protect);

const idRule = param('id').isMongoId().withMessage('Invalid task id');

const taskRules = (isUpdate) => {
  const required = (chain) => (isUpdate ? chain.optional() : chain);
  return [
    required(body('title').trim().isLength({ min: 2, max: 120 })).withMessage(
      'Task title must be 2-120 characters'
    ),
    ...(isUpdate
      ? []
      : [body('project').isMongoId().withMessage('A valid project is required')]),
    body('description')
      .optional()
      .trim()
      .isLength({ max: 2000 })
      .withMessage('Description must be at most 2000 characters'),
    body('assignee')
      .optional({ nullable: true, checkFalsy: true })
      .isMongoId()
      .withMessage('Invalid assignee'),
    body('priority')
      .optional()
      .isIn(['low', 'medium', 'high', 'urgent'])
      .withMessage('Priority must be low, medium, high or urgent'),
    body('status')
      .optional()
      .isIn(['todo', 'in_progress', 'completed'])
      .withMessage('Status must be todo, in_progress or completed'),
    body('dueDate')
      .optional({ nullable: true, checkFalsy: true })
      .isISO8601()
      .withMessage('Due date must be a valid date'),
  ];
};

router.route('/').get(getTasks).post(taskRules(false), validate, createTask);

router.put(
  '/:id/move',
  idRule,
  body('status')
    .isIn(['todo', 'in_progress', 'completed'])
    .withMessage('Status must be todo, in_progress or completed'),
  body('position').isInt({ min: 0 }).withMessage('Position must be 0 or more').toInt(),
  validate,
  moveTask
);

router
  .route('/:id')
  .get(idRule, validate, getTask)
  .put(idRule, taskRules(true), validate, updateTask)
  .delete(idRule, validate, deleteTask);

module.exports = router;
