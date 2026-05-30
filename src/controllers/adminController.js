const User = require('../models/User');
const { Subscription } = require('../models/Membership');
const Attendance = require('../models/Attendance');
const Workout = require('../models/Workout');
const ApiResponse = require('../utils/apiResponse');

// ─── Get all members ──────────────────────────────────────────────────────────
const getAllMembers = async (req, res) => {
  try {
    const { isBlocked, page = 1, limit = 10, search } = req.query;
    const skip = (page - 1) * limit;
    const filter = { role: 'member' };

    if (isBlocked !== undefined) filter.isBlocked = isBlocked === 'true';
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { phone: { $regex: search, $options: 'i' } },
      ];
    }

    const [members, total] = await Promise.all([
      User.find(filter)
        .populate('assignedTrainer', 'name email specialization')
        .sort({ createdAt: -1 }).skip(skip).limit(+limit),
      User.countDocuments(filter),
    ]);

    return ApiResponse.paginated(res, members, {
      total, page: +page, limit: +limit, pages: Math.ceil(total / limit),
    });
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

// ─── Get member details with subscription & attendance ────────────────────────
const getMemberDetails = async (req, res) => {
  try {
    const member = await User.findOne({ _id: req.params.id, role: 'member' })
      .populate('assignedTrainer', 'name email specialization');

    if (!member) return ApiResponse.notFound(res, 'Member not found');

    const [subscription, recentAttendance, totalAttendance] = await Promise.all([
      Subscription.findOne({ member: member._id, status: 'active' }).populate('plan'),
      Attendance.find({ member: member._id }).sort({ date: -1 }).limit(10),
      Attendance.countDocuments({ member: member._id }),
    ]);

    return ApiResponse.success(res, { member, subscription, recentAttendance, totalAttendance });
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

// ─── Block / Unblock user ─────────────────────────────────────────────────────
const toggleBlockUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return ApiResponse.notFound(res, 'User not found');
    if (user.role === 'admin') return ApiResponse.forbidden(res, 'Cannot block an admin');

    user.isBlocked = !user.isBlocked;
    await user.save();

    const action = user.isBlocked ? 'blocked' : 'unblocked';
    return ApiResponse.success(res, { isBlocked: user.isBlocked }, `User ${action} successfully`);
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

// ─── Dashboard analytics ──────────────────────────────────────────────────────
const getDashboard = async (req, res) => {
  try {
    const today = new Date();
    const startOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
    const todayString = today.toISOString().split('T')[0];

    const [
      totalMembers, activeMembers, totalTrainers,
      activeSubscriptions, expiringSoon,
      todayAttendance, monthAttendance,
      totalRevenue,
    ] = await Promise.all([
      User.countDocuments({ role: 'member' }),
      User.countDocuments({ role: 'member', isBlocked: false }),
      User.countDocuments({ role: 'trainer' }),
      Subscription.countDocuments({ status: 'active' }),
      Subscription.countDocuments({
        status: 'active',
        expiryDate: { $lte: new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000) },
      }),
      Attendance.countDocuments({ dateString: todayString }),
      Attendance.countDocuments({ date: { $gte: startOfMonth } }),
      Subscription.aggregate([
        { $match: { status: 'active' } },
        { $group: { _id: null, total: { $sum: '$amountPaid' } } },
      ]),
    ]);

    const revenue = totalRevenue[0]?.total || 0;

    // Monthly revenue chart (last 6 months)
    const revenueChart = await Subscription.aggregate([
      {
        $match: {
          createdAt: { $gte: new Date(today.getFullYear(), today.getMonth() - 5, 1) },
        },
      },
      {
        $group: {
          _id: {
            year: { $year: '$createdAt' },
            month: { $month: '$createdAt' },
          },
          revenue: { $sum: '$amountPaid' },
          subscriptions: { $sum: 1 },
        },
      },
      { $sort: { '_id.year': 1, '_id.month': 1 } },
    ]);

    return ApiResponse.success(res, {
      overview: {
        totalMembers, activeMembers,
        blockedMembers: totalMembers - activeMembers,
        totalTrainers, activeSubscriptions,
        expiringSoon, todayAttendance,
        monthAttendance, totalRevenue: revenue,
      },
      revenueChart,
    }, 'Dashboard data');
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

// ─── Subscription report ──────────────────────────────────────────────────────
const subscriptionReport = async (req, res) => {
  try {
    const report = await Subscription.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          totalRevenue: { $sum: '$amountPaid' },
        },
      },
    ]);

    const planReport = await Subscription.aggregate([
      {
        $lookup: {
          from: 'membershipplans', localField: 'plan',
          foreignField: '_id', as: 'plan',
        },
      },
      { $unwind: '$plan' },
      {
        $group: {
          _id: '$plan.planName',
          count: { $sum: 1 },
          revenue: { $sum: '$amountPaid' },
        },
      },
      { $sort: { count: -1 } },
    ]);

    return ApiResponse.success(res, { statusBreakdown: report, planBreakdown: planReport });
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

// ─── Delete user ──────────────────────────────────────────────────────────────
const deleteUser = async (req, res) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) return ApiResponse.notFound(res, 'User not found');
    if (user.role === 'admin') return ApiResponse.forbidden(res, 'Cannot delete an admin');

    await User.findByIdAndDelete(req.params.id);
    return ApiResponse.success(res, {}, 'User deleted');
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

// ─── Update any user (admin) ──────────────────────────────────────────────────
const updateUser = async (req, res) => {
  try {
    const { password, refreshTokens, ...updates } = req.body; // strip sensitive fields
    const user = await User.findByIdAndUpdate(req.params.id, updates, {
      new: true, runValidators: true,
    });
    if (!user) return ApiResponse.notFound(res, 'User not found');
    return ApiResponse.success(res, { user }, 'User updated');
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

module.exports = {
  getAllMembers, getMemberDetails, toggleBlockUser,
  getDashboard, subscriptionReport, deleteUser, updateUser,
};
