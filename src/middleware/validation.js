const Joi = require('joi');
const ApiResponse = require('../utils/apiResponse');

// ─── Generic Joi validator middleware ─────────────────────────────────────────
const validate = (schema) => (req, res, next) => {
  const { error } = schema.validate(req.body, { abortEarly: false });
  if (error) {
    const errors = error.details.map((d) => ({
      field: d.path.join('.'),
      message: d.message.replace(/"/g, ''),
    }));
    return ApiResponse.badRequest(res, 'Validation failed', errors);
  }
  next();
};

// ─── Auth Schemas ─────────────────────────────────────────────────────────────
const registerSchema = Joi.object({
  name: Joi.string().min(2).max(50).required(),
  email: Joi.string().email().required(),
  password: Joi.string().min(6).required(),
  role: Joi.string().valid('admin', 'trainer', 'member').default('member'),
  phone: Joi.string().optional(),
  specialization: Joi.string().optional(),
  experience: Joi.number().min(0).optional(),
  dateOfBirth: Joi.date().optional(),
  gender: Joi.string().valid('male', 'female', 'other').optional(),
});

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required(),
});

const refreshTokenSchema = Joi.object({
  refreshToken: Joi.string().required(),
});

// ─── Membership Plan Schemas ──────────────────────────────────────────────────
const planSchema = Joi.object({
  planName: Joi.string().required(),
  price: Joi.object({
    amount: Joi.number().min(0).required(),
    currency: Joi.string().default('INR'),
    billingCycle: Joi.string().valid('monthly', 'quarterly', 'yearly').default('monthly'),
  }).required(),
  duration: Joi.object({
    value: Joi.number().min(1).required(),
    unit: Joi.string().valid('days', 'months', 'years').default('months'),
  }).required(),
  features: Joi.array().items(Joi.string()).min(1).required(),
  status: Joi.string().valid('active', 'inactive', 'archived').default('active'),
  maxMembers: Joi.number().allow(null).optional(),
  isPopular: Joi.boolean().default(false),
});

// ─── Subscription Schemas ─────────────────────────────────────────────────────
const subscriptionSchema = Joi.object({
  planId: Joi.string().required(),
  paymentMethod: Joi.string()
    .valid('cash', 'card', 'upi', 'bank_transfer', 'online')
    .default('cash'),
  transactionId: Joi.string().optional(),
  notes: Joi.string().optional(),
  autoRenew: Joi.boolean().default(false),
});

// ─── Workout Schemas ──────────────────────────────────────────────────────────
const workoutSchema = Joi.object({
  title: Joi.string().required(),
  description: Joi.string().optional(),
  memberId: Joi.string().required(),
  exercises: Joi.array()
    .items(
      Joi.object({
        name: Joi.string().required(),
        sets: Joi.number().min(1).optional(),
        reps: Joi.number().min(1).optional(),
        duration: Joi.number().min(1).optional(),
        restTime: Joi.number().min(0).optional(),
        notes: Joi.string().optional(),
        muscleGroup: Joi.string()
          .valid('chest', 'back', 'shoulders', 'arms', 'legs', 'core', 'cardio', 'full_body', 'other')
          .optional(),
      })
    )
    .min(1)
    .required(),
  schedule: Joi.object({
    startDate: Joi.date().required(),
    endDate: Joi.date().optional(),
    daysOfWeek: Joi.array()
      .items(
        Joi.string().valid(
          'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'
        )
      )
      .optional(),
    timeOfDay: Joi.string()
      .valid('morning', 'afternoon', 'evening', 'flexible')
      .default('flexible'),
    sessionDuration: Joi.number().min(1).optional(),
  }).required(),
  difficultyLevel: Joi.string()
    .valid('beginner', 'intermediate', 'advanced', 'expert')
    .required(),
  category: Joi.string()
    .valid(
      'strength', 'cardio', 'flexibility', 'weight_loss',
      'muscle_gain', 'endurance', 'rehabilitation', 'general_fitness'
    )
    .optional(),
  goals: Joi.array().items(Joi.string()).optional(),
});

// ─── Attendance Schemas ───────────────────────────────────────────────────────
const checkInSchema = Joi.object({
  memberId: Joi.string().optional(), // admin/trainer can check in a member
  notes: Joi.string().optional(),
});

const checkOutSchema = Joi.object({
  memberId: Joi.string().optional(),
  notes: Joi.string().optional(),
});

module.exports = {
  validate,
  schemas: {
    register: registerSchema,
    login: loginSchema,
    refreshToken: refreshTokenSchema,
    plan: planSchema,
    subscription: subscriptionSchema,
    workout: workoutSchema,
    checkIn: checkInSchema,
    checkOut: checkOutSchema,
  },
};
