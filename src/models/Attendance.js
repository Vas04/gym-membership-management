const mongoose = require('mongoose');

const attendanceSchema = new mongoose.Schema(
  {
    member: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Member reference is required'],
    },
    date: {
      type: Date,
      required: true,
    },
    dateString: {
      type: String, // YYYY-MM-DD for unique constraint
      required: true,
    },
    checkIn: {
      time: { type: Date },
      recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    checkOut: {
      time: { type: Date },
      recordedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    },
    status: {
      type: String,
      enum: ['present', 'absent', 'late', 'half_day'],
      default: 'present',
    },
    duration: {
      type: Number, // minutes spent in gym
      default: 0,
    },
    notes: {
      type: String,
      trim: true,
    },
    subscription: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Subscription',
    },
  },
  { timestamps: true }
);

// Unique attendance per member per day
attendanceSchema.index({ member: 1, dateString: 1 }, { unique: true });
attendanceSchema.index({ date: 1 });
attendanceSchema.index({ member: 1 });
attendanceSchema.index({ status: 1 });

// Calculate duration on check-out
attendanceSchema.pre('save', function (next) {
  if (this.checkIn?.time && this.checkOut?.time) {
    const diff = this.checkOut.time - this.checkIn.time;
    this.duration = Math.round(diff / 60000); // convert ms to minutes
  }
  next();
});

module.exports = mongoose.model('Attendance', attendanceSchema);
