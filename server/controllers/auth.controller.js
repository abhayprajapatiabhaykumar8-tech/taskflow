const jwt = require('jsonwebtoken');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

const signToken = (userId) =>
  jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });

// POST /api/auth/register
exports.register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.body;

  const existing = await User.findOne({ email });
  if (existing) throw new ApiError(409, 'Email is already registered');

  // The first user becomes admin so you can bootstrap the system.
  // Everyone else is a developer; roles are changed later by an admin.
  // We never accept "role" from the request body (prevents privilege escalation).
  const isFirstUser = (await User.countDocuments()) === 0;

  const user = await User.create({
    name,
    email,
    password,
    role: isFirstUser ? 'admin' : 'developer',
  });

  res.status(201).json({
    success: true,
    token: signToken(user._id),
    user,
  });
});

// POST /api/auth/login
exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;

  // password has select:false, so we ask for it explicitly
  const user = await User.findOne({ email }).select('+password');

  // Same message for both cases so attackers can't tell which part was wrong
  if (!user || !(await user.comparePassword(password))) {
    throw new ApiError(401, 'Invalid email or password');
  }

  res.status(200).json({
    success: true,
    token: signToken(user._id),
    user,
  });
});

// GET /api/auth/me   (protected)
exports.getMe = asyncHandler(async (req, res) => {
  res.status(200).json({ success: true, user: req.user });
});

// POST /api/auth/logout   (protected)
// JWTs are stateless, so the real logout happens on the client by deleting
// the token. This endpoint exists so the frontend has one consistent call.
exports.logout = asyncHandler(async (req, res) => {
  res.status(200).json({ success: true, message: 'Logged out' });
});
