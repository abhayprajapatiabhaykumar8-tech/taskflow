const express = require('express');
const { body, param } = require('express-validator');

const { getUsers, createUser, updateRole } = require('../controllers/user.controller');
const { protect } = require('../middleware/auth');
const authorize = require('../middleware/authorize');
const validate = require('../middleware/validate');

const router = express.Router();
router.use(protect);

router.get('/', getUsers);

router.post(
  '/',
  authorize('admin'),
  [
    body('name').trim().isLength({ min: 2, max: 60 }).withMessage('Name must be 2-60 characters'),
    body('email').trim().isEmail().withMessage('Valid email is required').normalizeEmail(),
    body('password')
      .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
      .matches(/[A-Za-z]/).withMessage('Password must contain a letter')
      .matches(/\d/).withMessage('Password must contain a number'),
    body('role').optional().isIn(['admin', 'manager', 'developer']).withMessage('Invalid role'),
  ],
  validate,
  createUser
);

router.put(
  '/:id/role',
  authorize('admin'),
  param('id').isMongoId().withMessage('Invalid user id'),
  body('role').isIn(['admin', 'manager', 'developer']).withMessage('Invalid role'),
  validate,
  updateRole
);

module.exports = router;
