const User = require('../models/User');
const { generateTokenPair, verifyRefreshToken } = require('../utils/jwt');
const ApiResponse = require('../utils/apiResponse');

// ─── Register ─────────────────────────────────────────────────────────────────
const register = async (req, res) => {
  try {
    const { name, email, password, role, phone, specialization, experience, dateOfBirth, gender } =
      req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return ApiResponse.badRequest(res, 'Email already registered');
    }

    const userData = { name, email, password, role, phone };
    if (role === 'trainer') {
      userData.specialization = specialization;
      userData.experience = experience;
    }
    if (role === 'member') {
      userData.dateOfBirth = dateOfBirth;
      userData.gender = gender;
    }

    const user = await User.create(userData);
    const { accessToken, refreshToken } = generateTokenPair(user);

    // Store refresh token
    user.refreshTokens.push({ token: refreshToken });
    user.lastLogin = new Date();
    await user.save();

    return ApiResponse.created(res, { user, accessToken, refreshToken }, 'Registration successful');
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

// ─── Login ────────────────────────────────────────────────────────────────────
const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return ApiResponse.unauthorized(res, 'Invalid email or password');
    }

    if (user.isBlocked) {
      return ApiResponse.forbidden(res, 'Your account has been blocked. Contact admin.');
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      return ApiResponse.unauthorized(res, 'Invalid email or password');
    }

    const { accessToken, refreshToken } = generateTokenPair(user);

    // Keep only last 5 refresh tokens
    if (user.refreshTokens.length >= 5) {
      user.refreshTokens.shift();
    }
    user.refreshTokens.push({ token: refreshToken });
    user.lastLogin = new Date();
    await user.save();

    const userObj = user.toJSON();
    return ApiResponse.success(res, { user: userObj, accessToken, refreshToken }, 'Login successful');
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

// ─── Refresh Token ────────────────────────────────────────────────────────────
const refreshToken = async (req, res) => {
  try {
    const { refreshToken: token } = req.body;

    let decoded;
    try {
      decoded = verifyRefreshToken(token);
    } catch {
      return ApiResponse.unauthorized(res, 'Invalid or expired refresh token');
    }

    const user = await User.findById(decoded.id);
    if (!user) return ApiResponse.unauthorized(res, 'User not found');

    const storedToken = user.refreshTokens.find((t) => t.token === token);
    if (!storedToken) {
      return ApiResponse.unauthorized(res, 'Refresh token not recognized');
    }

    // Rotate tokens
    user.refreshTokens = user.refreshTokens.filter((t) => t.token !== token);
    const { accessToken, refreshToken: newRefresh } = generateTokenPair(user);
    user.refreshTokens.push({ token: newRefresh });
    await user.save();

    return ApiResponse.success(
      res,
      { accessToken, refreshToken: newRefresh },
      'Token refreshed successfully'
    );
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

// ─── Logout ───────────────────────────────────────────────────────────────────
const logout = async (req, res) => {
  try {
    const { refreshToken: token } = req.body;
    const user = await User.findById(req.user._id);

    if (token) {
      user.refreshTokens = user.refreshTokens.filter((t) => t.token !== token);
    } else {
      user.refreshTokens = []; // logout all devices
    }
    await user.save();

    return ApiResponse.success(res, {}, 'Logged out successfully');
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

// ─── Get My Profile ───────────────────────────────────────────────────────────
const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('assignedTrainer', 'name email specialization')
      .populate('assignedMembers', 'name email');
    return ApiResponse.success(res, { user }, 'Profile fetched');
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

// ─── Update My Profile ────────────────────────────────────────────────────────
const updateMe = async (req, res) => {
  try {
    const allowedFields = ['name', 'phone', 'dateOfBirth', 'gender', 'address', 'emergencyContact'];
    const updates = {};
    allowedFields.forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = req.body[field];
    });

    const user = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    });

    return ApiResponse.success(res, { user }, 'Profile updated');
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

// ─── Change Password ──────────────────────────────────────────────────────────
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user._id).select('+password');
    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return ApiResponse.badRequest(res, 'Current password is incorrect');
    }

    user.password = newPassword;
    user.refreshTokens = []; // Logout all devices on password change
    await user.save();

    return ApiResponse.success(res, {}, 'Password changed successfully. Please login again.');
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

module.exports = { register, login, refreshToken, logout, getMe, updateMe, changePassword };
