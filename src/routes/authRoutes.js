const express = require('express');
const router = express.Router();
const {
  register, login, refreshToken, logout, getMe, updateMe, changePassword,
} = require('../controllers/authController');
const { authenticate } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validation');

// Public routes
router.post('/register', validate(schemas.register), register);
router.post('/login', validate(schemas.login), login);
router.post('/refresh-token', validate(schemas.refreshToken), refreshToken);

// Protected routes
router.use(authenticate);
router.post('/logout', logout);
router.get('/me', getMe);
router.patch('/me', updateMe);
router.patch('/me/change-password', changePassword);

module.exports = router;
