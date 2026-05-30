const { verifyAccessToken } = require('../utils/jwt');
const User = require('../models/User');
const ApiResponse = require('../utils/apiResponse');

// ─── Authenticate JWT ─────────────────────────────────────────────────────────
const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return ApiResponse.unauthorized(res, 'No token provided');
    }

    const token = authHeader.split(' ')[1];
    const decoded = verifyAccessToken(token);

    const user = await User.findById(decoded.id).select('-password -refreshTokens');
    if (!user) {
      return ApiResponse.unauthorized(res, 'User not found');
    }

    if (user.isBlocked) {
      return ApiResponse.forbidden(res, 'Your account has been blocked. Contact admin.');
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return ApiResponse.unauthorized(res, 'Token expired. Please refresh your token.');
    }
    if (error.name === 'JsonWebTokenError') {
      return ApiResponse.unauthorized(res, 'Invalid token');
    }
    return ApiResponse.error(res, 'Authentication error');
  }
};

// ─── Role-based Authorization ─────────────────────────────────────────────────
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user) {
      return ApiResponse.unauthorized(res, 'Not authenticated');
    }
    if (!roles.includes(req.user.role)) {
      return ApiResponse.forbidden(
        res,
        `Access denied. Required role(s): ${roles.join(', ')}`
      );
    }
    next();
  };
};

// ─── Admin only ───────────────────────────────────────────────────────────────
const adminOnly = authorize('admin');

// ─── Trainer or Admin ─────────────────────────────────────────────────────────
const trainerOrAdmin = authorize('trainer', 'admin');

// ─── Self or Admin (member can only access their own data) ────────────────────
const selfOrAdmin = (req, res, next) => {
  const targetId = req.params.id || req.params.userId;
  if (
    req.user.role === 'admin' ||
    req.user._id.toString() === targetId
  ) {
    return next();
  }
  return ApiResponse.forbidden(res, 'You can only access your own data');
};

module.exports = { authenticate, authorize, adminOnly, trainerOrAdmin, selfOrAdmin };
