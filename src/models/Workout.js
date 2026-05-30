const mongoose = require('mongoose');

const exerciseSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Exercise name is required'],
    trim: true,
  },
  sets: { type: Number, min: 1 },
  reps: { type: Number, min: 1 },
  duration: { type: Number, min: 1 }, // in minutes
  restTime: { type: Number, min: 0 }, // in seconds
  notes: { type: String, trim: true },
  videoUrl: { type: String, trim: true },
  muscleGroup: {
    type: String,
    enum: [
      'chest', 'back', 'shoulders', 'arms', 'legs',
      'core', 'cardio', 'full_body', 'other',
    ],
  },
});

const workoutSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Workout title is required'],
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    trainer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Trainer reference is required'],
    },
    member: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Member reference is required'],
    },
    exercises: {
      type: [exerciseSchema],
      validate: {
        validator: (v) => v.length > 0,
        message: 'At least one exercise is required',
      },
    },
    schedule: {
      startDate: { type: Date, required: true },
      endDate: { type: Date },
      daysOfWeek: [
        {
          type: String,
          enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'],
        },
      ],
      timeOfDay: {
        type: String,
        enum: ['morning', 'afternoon', 'evening', 'flexible'],
        default: 'flexible',
      },
      sessionDuration: { type: Number, min: 1 }, // minutes
    },
    difficultyLevel: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced', 'expert'],
      required: [true, 'Difficulty level is required'],
    },
    category: {
      type: String,
      enum: [
        'strength', 'cardio', 'flexibility', 'weight_loss',
        'muscle_gain', 'endurance', 'rehabilitation', 'general_fitness',
      ],
    },
    status: {
      type: String,
      enum: ['active', 'completed', 'paused', 'cancelled'],
      default: 'active',
    },
    goals: [{ type: String, trim: true }],
    progressNotes: [
      {
        date: { type: Date, default: Date.now },
        note: String,
        addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      },
    ],
  },
  { timestamps: true }
);

workoutSchema.index({ trainer: 1 });
workoutSchema.index({ member: 1 });
workoutSchema.index({ status: 1 });
workoutSchema.index({ difficultyLevel: 1 });

module.exports = mongoose.model('Workout', workoutSchema);
