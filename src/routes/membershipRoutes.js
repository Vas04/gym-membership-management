const express = require('express');
const router = express.Router();
const {
  getAllPlans, getPlanById, createPlan, updatePlan, deletePlan,
  subscribe, renewSubscription, getMySubscription,
  getMySubscriptionHistory, getAllSubscriptions,
} = require('../controllers/membershipController');
const { authenticate, adminOnly } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validation');

router.use(authenticate);

// Plans (public to authenticated users)
router.get('/plans', getAllPlans);
router.get('/plans/:id', getPlanById);

// Admin-only plan management
router.post('/plans', adminOnly, validate(schemas.plan), createPlan);
router.put('/plans/:id', adminOnly, updatePlan);
router.delete('/plans/:id', adminOnly, deletePlan);

// Member subscriptions
router.post('/subscribe', validate(schemas.subscription), subscribe);
router.post('/renew', renewSubscription);
router.get('/my', getMySubscription);
router.get('/my/history', getMySubscriptionHistory);

// Admin: all subscriptions
router.get('/all', adminOnly, getAllSubscriptions);

module.exports = router;
