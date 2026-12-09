const express = require('express');
const { body, param } = require('express-validator');

const {
  getProjects,
  createProject,
  getProject,
  updateProject,
  deleteProject,
} = require('../controllers/project.controller');
const { protect } = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');

const router = express.Router();

// Every project route requires login
router.use(protect);

const idRule = param('id').isMongoId().withMessage('Invalid project id');

const projectRules = (isUpdate) => {
  const required = (chain) => (isUpdate ? chain.optional() : chain);
  return [
    required(body('name').trim().isLength({ min: 2, max: 80 })).withMessage(
      'Project name must be 2-80 characters'
    ),
    body('description')
      .optional()
      .trim()
      .isLength({ max: 1000 })
      .withMessage('Description must be at most 1000 characters'),
    body('deadline')
      .optional({ nullable: true, checkFalsy: true })
      .isISO8601()
      .withMessage('Deadline must be a valid date'),
    body('status')
      .optional()
      .isIn(['active', 'on_hold', 'completed'])
      .withMessage('Status must be active, on_hold or completed'),
    body('members').optional().isArray().withMessage('Members must be a list'),
    body('members.*').isMongoId().withMessage('Invalid member id'),
  ];
};

router
  .route('/')
  .get(getProjects)
  .post(authorize('admin', 'manager'), projectRules(false), validate, createProject);

router
  .route('/:id')
  .get(idRule, validate, getProject)
  .put(idRule, projectRules(true), validate, updateProject)
  .delete(idRule, validate, deleteProject);

module.exports = router;
