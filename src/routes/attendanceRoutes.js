const express = require('express');
const router = express.Router();
const {
  checkIn, checkOut, getMyAttendance,
  getMemberAttendance, monthlyReport, todayActive,
} = require('../controllers/attendanceController');
const { authenticate, trainerOrAdmin, adminOnly } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validation');

router.use(authenticate);

// Member + trainer/admin
router.post('/check-in', validate(schemas.checkIn), checkIn);
router.post('/check-out', validate(schemas.checkOut), checkOut);
router.get('/my', getMyAttendance);

// Trainer & Admin
router.get('/member/:memberId', trainerOrAdmin, getMemberAttendance);
router.get('/today-active', trainerOrAdmin, todayActive);

// Admin only
router.get('/monthly-report', adminOnly, monthlyReport);

module.exports = router;
