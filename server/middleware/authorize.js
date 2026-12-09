const ApiError = require('../utils/ApiError');

// Usage: router.delete('/:id', protect, authorize('admin', 'manager'), handler)
const authorize =
  (...allowedRoles) =>
  (req, res, next) => {
    if (!allowedRoles.includes(req.user.role)) {
      return next(new ApiError(403, 'You do not have permission to do this.'));
    }
    next();
  };

module.exports = authorize;
