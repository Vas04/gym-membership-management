const User = require('../models/User');
const Workout = require('../models/Workout');
const ApiResponse = require('../utils/apiResponse');

// ─── Get assigned members (trainer) ──────────────────────────────────────────
const getAssignedMembers = async (req, res) => {
  try {
    const trainer = await User.findById(req.user._id).populate(
      'assignedMembers',
      'name email phone gender dateOfBirth assignedTrainer'
    );
    return ApiResponse.success(res, { members: trainer.assignedMembers });
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

// ─── Assign member to trainer (admin or trainer) ──────────────────────────────
const assignMemberToTrainer = async (req, res) => {
  try {
    const { trainerId, memberId } = req.body;

    const trainer = await User.findOne({ _id: trainerId, role: 'trainer' });
    if (!trainer) return ApiResponse.notFound(res, 'Trainer not found');

    const member = await User.findOne({ _id: memberId, role: 'member' });
    if (!member) return ApiResponse.notFound(res, 'Member not found');

    // Remove from previous trainer
    if (member.assignedTrainer) {
      await User.findByIdAndUpdate(member.assignedTrainer, {
        $pull: { assignedMembers: memberId },
      });
    }

    // Assign to new trainer
    if (!trainer.assignedMembers.includes(memberId)) {
      trainer.assignedMembers.push(memberId);
      await trainer.save();
    }

    member.assignedTrainer = trainerId;
    await member.save();

    return ApiResponse.success(res, {}, 'Member assigned to trainer');
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

// ─── Create Workout ───────────────────────────────────────────────────────────
const createWorkout = async (req, res) => {
  try {
    const { memberId, ...workoutData } = req.body;

    // If trainer, verify member is assigned to them
    if (req.user.role === 'trainer') {
      const trainer = await User.findById(req.user._id);
      if (!trainer.assignedMembers.map(String).includes(memberId)) {
        return ApiResponse.forbidden(res, 'This member is not assigned to you');
      }
    }

    const member = await User.findOne({ _id: memberId, role: 'member' });
    if (!member) return ApiResponse.notFound(res, 'Member not found');

    const workout = await Workout.create({
      ...workoutData,
      trainer: req.user._id,
      member: memberId,
    });

    await workout.populate([
      { path: 'trainer', select: 'name email' },
      { path: 'member', select: 'name email' },
    ]);

    return ApiResponse.created(res, { workout }, 'Workout plan created');
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

// ─── Get workouts ─────────────────────────────────────────────────────────────
const getWorkouts = async (req, res) => {
  try {
    const { status, difficultyLevel, page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;
    const filter = {};

    if (req.user.role === 'trainer') filter.trainer = req.user._id;
    else if (req.user.role === 'member') filter.member = req.user._id;

    if (status) filter.status = status;
    if (difficultyLevel) filter.difficultyLevel = difficultyLevel;

    const [workouts, total] = await Promise.all([
      Workout.find(filter)
        .populate('trainer', 'name email specialization')
        .populate('member', 'name email')
        .sort({ createdAt: -1 }).skip(skip).limit(+limit),
      Workout.countDocuments(filter),
    ]);

    return ApiResponse.paginated(res, workouts, {
      total, page: +page, limit: +limit, pages: Math.ceil(total / limit),
    });
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

// ─── Get workout by ID ────────────────────────────────────────────────────────
const getWorkoutById = async (req, res) => {
  try {
    const workout = await Workout.findById(req.params.id)
      .populate('trainer', 'name email specialization')
      .populate('member', 'name email');

    if (!workout) return ApiResponse.notFound(res, 'Workout not found');

    // Check access
    if (
      req.user.role === 'trainer' && workout.trainer._id.toString() !== req.user._id.toString() ||
      req.user.role === 'member' && workout.member._id.toString() !== req.user._id.toString()
    ) {
      return ApiResponse.forbidden(res, 'Access denied');
    }

    return ApiResponse.success(res, { workout });
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

// ─── Update workout ───────────────────────────────────────────────────────────
const updateWorkout = async (req, res) => {
  try {
    const workout = await Workout.findById(req.params.id);
    if (!workout) return ApiResponse.notFound(res, 'Workout not found');

    if (req.user.role === 'trainer' && workout.trainer.toString() !== req.user._id.toString()) {
      return ApiResponse.forbidden(res, 'You can only update your own workout plans');
    }

    const updated = await Workout.findByIdAndUpdate(req.params.id, req.body, {
      new: true, runValidators: true,
    }).populate('trainer', 'name email').populate('member', 'name email');

    return ApiResponse.success(res, { workout: updated }, 'Workout updated');
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

// ─── Add progress note ────────────────────────────────────────────────────────
const addProgressNote = async (req, res) => {
  try {
    const { note } = req.body;
    const workout = await Workout.findById(req.params.id);
    if (!workout) return ApiResponse.notFound(res, 'Workout not found');

    workout.progressNotes.push({ note, addedBy: req.user._id });
    await workout.save();

    return ApiResponse.success(res, { workout }, 'Progress note added');
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

// ─── Get all trainers (admin) ─────────────────────────────────────────────────
const getAllTrainers = async (req, res) => {
  try {
    const { page = 1, limit = 10 } = req.query;
    const skip = (page - 1) * limit;

    const [trainers, total] = await Promise.all([
      User.find({ role: 'trainer' })
        .populate('assignedMembers', 'name email')
        .sort({ createdAt: -1 }).skip(skip).limit(+limit),
      User.countDocuments({ role: 'trainer' }),
    ]);

    return ApiResponse.paginated(res, trainers, {
      total, page: +page, limit: +limit, pages: Math.ceil(total / limit),
    });
  } catch (error) {
    return ApiResponse.error(res, error.message);
  }
};

module.exports = {
  getAssignedMembers, assignMemberToTrainer,
  createWorkout, getWorkouts, getWorkoutById, updateWorkout, addProgressNote,
  getAllTrainers,
};
