const Attendance = require('../models/Attendance');
const { Subscription } = require('../models/Membership');
const ApiResponse = require('../utils/apiResponse');

const getDateString = (date = new Date()) => {
  return date.toISOString().split('T')[0]; // YYYY-MM-DD
};

// ─── Check In ─────────────────────────────────────────────────────────────────
const checkIn = async (req, res) => {
  try {
    // Determine member - self or specified by trainer/admin
    const memberId =
      req.user.role === 'member'
        ? req.user._id.toString()
        : req.body.memberId || req.user._id.toString();

    const today = new Date();
    const dateString = getDateString(today);

    // Check for active subscription
    const subscription = await Subscription.findOne({
      member: memberId,
      status: 'active',
      expiryDate: { $gt: today },
    });

    if (!subscription) {
      return ApiResponse.forbidden(
        res,
        'No active subscription. Please subscribe or renew to mark attendance.'
      );
    }

    // Check if already checked in
    const existing = await Attendance.findOne({ member: memberId, dateString });
    if (existing) {
      return ApiResponse.badRequest(res, 'Already checked in for today');
    }

    const attendance = await Attendance.create({
      member: memberId,
      date: today,
      dateString,
      checkIn: {
        time: today,
        recordedBy: req.user._id,
      },
      subscription: subscription._id,
      notes: req.body.notes,
    });

    await attendance.populate('member', 'name email');
    return ApiResponse.created(res, { attendance }, 'Check-in successful');
  } catch (error) {
    if (error.code === 11000) {
      return ApiResponse.badRequest(res, 'Already checked in for today');
    }
    return ApiResponse.error(res, error.message);
  }
};

// ─── Check Out ────────────────────────────────────────────────────────────────
const checkOut = async (req, res) => {
  try {
    const memberId =
      req.user.role === 'member'
        ? req.user._id.toString()
        : req.body.memberId || req.user._id.toString();

    const dateString = getDateString();
    const attendance = await Attendance.findOne({ member: memberId, dateString });

    if (!attendance) {
      return ApiResponse.badRequest(res, 'No check-in found for today');
    }
    if (attendance.checkOut?.time) {
      return ApiResponse.badRequest(res, 'Already checked out for today');
    }

    attendance.checkOut = {
      time: new Date(),
      recordedBy: req.user._id,
    };
    if (req.body.notes) attendance.notes = req.body.notes;
    await attendance.save();

    await attendance.populate('member', 'name email');
    return ApiResponse.success(
      res,
      { attendance, durationMinutes: attendance.duration },
      `Check-out successful. Duration: ${attendance.duration} minutes`
    );
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

// ─── Get my attendance history ────────────────────────────────────────────────
const getMyAttendance = async (req, res) => {
  try {
    const { month, year, page = 1, limit = 31 } = req.query;
    const skip = (page - 1) * limit;
    const filter = { member: req.user._id };

    if (month && year) {
      const start = new Date(year, month - 1, 1);
      const end = new Date(year, month, 0, 23, 59, 59);
      filter.date = { $gte: start, $lte: end };
    }

    const [records, total] = await Promise.all([
      Attendance.find(filter).sort({ date: -1 }).skip(skip).limit(+limit),
      Attendance.countDocuments(filter),
    ]);

    const presentCount = records.filter((r) => r.status === 'present').length;

    return ApiResponse.paginated(
      res,
      records,
      { total, page: +page, limit: +limit, pages: Math.ceil(total / limit) },
      `Attendance history — ${presentCount}/${total} days present`
    );
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

// ─── Get member attendance (trainer/admin) ────────────────────────────────────
const getMemberAttendance = async (req, res) => {
  try {
    const { memberId } = req.params;
    const { month, year, page = 1, limit = 31 } = req.query;
    const skip = (page - 1) * limit;
    const filter = { member: memberId };

    if (month && year) {
      const start = new Date(year, month - 1, 1);
      const end = new Date(year, month, 0, 23, 59, 59);
      filter.date = { $gte: start, $lte: end };
    }

    const [records, total] = await Promise.all([
      Attendance.find(filter).sort({ date: -1 }).skip(skip).limit(+limit),
      Attendance.countDocuments(filter),
    ]);

    return ApiResponse.paginated(res, records, {
      total, page: +page, limit: +limit, pages: Math.ceil(total / limit),
    });
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

// ─── Monthly attendance report (admin) ───────────────────────────────────────
const monthlyReport = async (req, res) => {
  try {
    const { month = new Date().getMonth() + 1, year = new Date().getFullYear() } = req.query;

    const start = new Date(year, month - 1, 1);
    const end = new Date(year, month, 0, 23, 59, 59);

    const report = await Attendance.aggregate([
      { $match: { date: { $gte: start, $lte: end } } },
      {
        $group: {
          _id: '$member',
          totalDays: { $sum: 1 },
          totalDuration: { $sum: '$duration' },
          avgDuration: { $avg: '$duration' },
        },
      },
      {
        $lookup: {
          from: 'users',
          localField: '_id',
          foreignField: '_id',
          as: 'member',
        },
      },
      { $unwind: '$member' },
      {
        $project: {
          memberName: '$member.name',
          memberEmail: '$member.email',
          totalDays: 1,
          totalDuration: 1,
          avgDuration: { $round: ['$avgDuration', 0] },
        },
      },
      { $sort: { totalDays: -1 } },
    ]);

    const totalCheckIns = await Attendance.countDocuments({
      date: { $gte: start, $lte: end },
    });

    return ApiResponse.success(res, {
      month: +month, year: +year,
      totalCheckIns, uniqueMembers: report.length,
      memberReport: report,
    }, 'Monthly attendance report');
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

// ─── Today's active members ───────────────────────────────────────────────────
const todayActive = async (req, res) => {
  try {
    const today = getDateString();
    const records = await Attendance.find({ dateString: today })
      .populate('member', 'name email phone');

    const checkedIn = records.filter((r) => r.checkIn?.time && !r.checkOut?.time);
    const checkedOut = records.filter((r) => r.checkOut?.time);

    return ApiResponse.success(res, {
      date: today,
      currentlyInGym: checkedIn.length,
      completedToday: checkedOut.length,
      totalToday: records.length,
      activeMembers: checkedIn,
    });
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

module.exports = { checkIn, checkOut, getMyAttendance, getMemberAttendance, monthlyReport, todayActive };
