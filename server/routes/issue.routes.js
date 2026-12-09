const express = require('express');
const { body, param } = require('express-validator');

const c = require('../controllers/issue.controller');
const { protect } = require('../middleware/auth');
const validate = require('../middleware/validate');

const router = express.Router();
router.use(protect);

const idRule = param('id').isMongoId().withMessage('Invalid issue id');

const issueRules = (isUpdate) => {
  const required = (chain) => (isUpdate ? chain.optional() : chain);
  return [
    required(body('title').trim().isLength({ min: 2, max: 120 })).withMessage(
      'Issue title must be 2-120 characters'
    ),
    ...(isUpdate ? [] : [body('project').isMongoId().withMessage('A valid project is required')]),
    body('description').optional().trim().isLength({ max: 3000 }).withMessage('Description is too long'),
    body('assignee').optional({ nullable: true, checkFalsy: true }).isMongoId().withMessage('Invalid assignee'),
    body('priority').optional().isIn(['low', 'medium', 'high', 'urgent']).withMessage('Invalid priority'),
    body('status').optional().isIn(['open', 'in_progress', 'resolved', 'closed']).withMessage('Invalid status'),
  ];
};

router.route('/').get(c.getIssues).post(issueRules(false), validate, c.createIssue);

router
  .route('/:id')
  .get(idRule, validate, c.getIssue)
  .put(idRule, issueRules(true), validate, c.updateIssue)
  .delete(idRule, validate, c.deleteIssue);

router
  .route('/:id/comments')
  .get(idRule, validate, c.getComments)
  .post(
    idRule,
    body('body').trim().isLength({ min: 1, max: 1000 }).withMessage('Comment must be 1-1000 characters'),
    validate,
    c.addComment
  );

module.exports = router;
