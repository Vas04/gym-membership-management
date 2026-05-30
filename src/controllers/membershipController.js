const { MembershipPlan, Subscription } = require('../models/Membership');
const ApiResponse = require('../utils/apiResponse');

// ─── Plans ────────────────────────────────────────────────────────────────────
const getAllPlans = async (req, res) => {
  try {
    const { status = 'active', page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;

    const filter = {};
    if (status !== 'all') filter.status = status;

    const [plans, total] = await Promise.all([
      MembershipPlan.find(filter).skip(skip).limit(+limit).sort({ createdAt: -1 }),
      MembershipPlan.countDocuments(filter),
    ]);

    return ApiResponse.paginated(res, plans, {
      total, page: +page, limit: +limit, pages: Math.ceil(total / limit),
    });
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

const getPlanById = async (req, res) => {
  try {
    const plan = await MembershipPlan.findById(req.params.id);
    if (!plan) return ApiResponse.notFound(res, 'Plan not found');
    return ApiResponse.success(res, { plan });
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

const createPlan = async (req, res) => {
  try {
    const plan = await MembershipPlan.create(req.body);
    return ApiResponse.created(res, { plan }, 'Plan created successfully');
  } catch (error) {
    if (error.code === 11000) return ApiResponse.badRequest(res, 'Plan name already exists');
    return ApiResponse.error(res, error.message);
  }
};

const updatePlan = async (req, res) => {
  try {
    const plan = await MembershipPlan.findByIdAndUpdate(req.params.id, req.body, {
      new: true, runValidators: true,
    });
    if (!plan) return ApiResponse.notFound(res, 'Plan not found');
    return ApiResponse.success(res, { plan }, 'Plan updated');
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

const deletePlan = async (req, res) => {
  try {
    const activeSubscriptions = await Subscription.countDocuments({
      plan: req.params.id, status: 'active',
    });
    if (activeSubscriptions > 0) {
      return ApiResponse.badRequest(res, 'Cannot delete plan with active subscriptions');
    }
    await MembershipPlan.findByIdAndUpdate(req.params.id, { status: 'archived' });
    return ApiResponse.success(res, {}, 'Plan archived successfully');
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

// ─── Subscriptions ────────────────────────────────────────────────────────────
const subscribe = async (req, res) => {
  try {
    const { planId, paymentMethod, transactionId, notes, autoRenew } = req.body;
    const memberId = req.user._id;

    const plan = await MembershipPlan.findById(planId);
    if (!plan || plan.status !== 'active') {
      return ApiResponse.badRequest(res, 'Plan not found or inactive');
    }

    // Check existing active subscription
    const existing = await Subscription.findOne({ member: memberId, status: 'active' });
    if (existing) {
      return ApiResponse.badRequest(res, 'You already have an active subscription. Please renew instead.');
    }

    // Calculate expiry
    const startDate = new Date();
    const expiryDate = new Date(startDate);
    if (plan.duration.unit === 'days') expiryDate.setDate(expiryDate.getDate() + plan.duration.value);
    else if (plan.duration.unit === 'months') expiryDate.setMonth(expiryDate.getMonth() + plan.duration.value);
    else if (plan.duration.unit === 'years') expiryDate.setFullYear(expiryDate.getFullYear() + plan.duration.value);

    const subscription = await Subscription.create({
      member: memberId,
      plan: planId,
      startDate,
      expiryDate,
      amountPaid: plan.price.amount,
      paymentMethod,
      transactionId,
      notes,
      autoRenew,
    });

    await subscription.populate('plan', 'planName price duration features');
    return ApiResponse.created(res, { subscription }, 'Subscription successful');
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

const renewSubscription = async (req, res) => {
  try {
    const { paymentMethod, transactionId, notes } = req.body;
    const memberId = req.user._id;

    const subscription = await Subscription.findOne({ member: memberId })
      .sort({ createdAt: -1 }).populate('plan');

    if (!subscription) return ApiResponse.notFound(res, 'No subscription found');

    const plan = subscription.plan;
    const previousExpiry = subscription.expiryDate;

    // Extend from current expiry or now (whichever is later)
    const base = previousExpiry > new Date() ? new Date(previousExpiry) : new Date();
    const newExpiry = new Date(base);
    if (plan.duration.unit === 'days') newExpiry.setDate(newExpiry.getDate() + plan.duration.value);
    else if (plan.duration.unit === 'months') newExpiry.setMonth(newExpiry.getMonth() + plan.duration.value);
    else if (plan.duration.unit === 'years') newExpiry.setFullYear(newExpiry.getFullYear() + plan.duration.value);

    subscription.renewalHistory.push({
      renewedAt: new Date(),
      previousExpiry,
      newExpiry,
      amountPaid: plan.price.amount,
      paymentMethod,
    });

    subscription.expiryDate = newExpiry;
    subscription.status = 'active';
    subscription.amountPaid = plan.price.amount;
    if (paymentMethod) subscription.paymentMethod = paymentMethod;
    if (transactionId) subscription.transactionId = transactionId;
    if (notes) subscription.notes = notes;

    await subscription.save();
    return ApiResponse.success(res, { subscription }, 'Subscription renewed successfully');
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

const getMySubscription = async (req, res) => {
  try {
    const subscription = await Subscription.findOne({ member: req.user._id, status: 'active' })
      .populate('plan', 'planName price duration features');

    if (!subscription) return ApiResponse.notFound(res, 'No active subscription found');

    return ApiResponse.success(res, { subscription });
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

const getMySubscriptionHistory = async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;

    const [subscriptions, total] = await Promise.all([
      Subscription.find({ member: req.user._id })
        .populate('plan', 'planName price duration')
        .sort({ createdAt: -1 }).skip(skip).limit(+limit),
      Subscription.countDocuments({ member: req.user._id }),
    ]);

    return ApiResponse.paginated(res, subscriptions, {
      total, page: +page, limit: +limit, pages: Math.ceil(total / limit),
    });
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

// ─── Admin: Get all subscriptions ─────────────────────────────────────────────
const getAllSubscriptions = async (req, res) => {
  try {
    const { status, page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;
    const filter = {};
    if (status) filter.status = status;

    const [subscriptions, total] = await Promise.all([
      Subscription.find(filter)
        .populate('member', 'name email phone')
        .populate('plan', 'planName price duration')
        .sort({ createdAt: -1 }).skip(skip).limit(+limit),
      Subscription.countDocuments(filter),
    ]);

    return ApiResponse.paginated(res, subscriptions, {
      total, page: +page, limit: +limit, pages: Math.ceil(total / limit),
    });
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

module.exports = {
  getAllPlans, getPlanById, createPlan, updatePlan, deletePlan,
  subscribe, renewSubscription, getMySubscription,
  getMySubscriptionHistory, getAllSubscriptions,
};
