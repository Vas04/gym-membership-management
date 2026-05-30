const express = require('express');
const router = express.Router();
const {
  getAllMembers, getMemberDetails, toggleBlockUser,
  getDashboard, subscriptionReport, deleteUser, updateUser,
} = require('../controllers/adminController');
const { authenticate, adminOnly } = require('../middleware/auth');

router.use(authenticate, adminOnly);

router.get('/dashboard', getDashboard);
router.get('/members', getAllMembers);
router.get('/members/:id', getMemberDetails);
router.patch('/users/:id/toggle-block', toggleBlockUser);
router.put('/users/:id', updateUser);
router.delete('/users/:id', deleteUser);
router.get('/reports/subscriptions', subscriptionReport);

module.exports = router;
