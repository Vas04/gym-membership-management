const mongoose = require('mongoose');

// ─── Membership Plan Schema ───────────────────────────────────────────────────
const membershipPlanSchema = new mongoose.Schema(
  {
    planName: {
      type: String,
      required: [true, 'Plan name is required'],
      trim: true,
      unique: true,
    },
    price: {
      amount: {
        type: Number,
        required: [true, 'Price amount is required'],
        min: [0, 'Price cannot be negative'],
      },
      currency: {
        type: String,
        default: 'INR',
      },
      billingCycle: {
        type: String,
        enum: ['monthly', 'quarterly', 'yearly'],
        default: 'monthly',
      },
    },
    duration: {
      value: {
        type: Number,
        required: [true, 'Duration value is required'],
        min: [1, 'Duration must be at least 1'],
      },
      unit: {
        type: String,
        enum: ['days', 'months', 'years'],
        default: 'months',
      },
    },
    features: [
      {
        type: String,
        trim: true,
      },
    ],
    status: {
      type: String,
      enum: ['active', 'inactive', 'archived'],
      default: 'active',
    },
    maxMembers: {
      type: Number,
      default: null, // null = unlimited
    },
    isPopular: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

membershipPlanSchema.index({ status: 1 });

// ─── Subscription Schema ──────────────────────────────────────────────────────
const subscriptionSchema = new mongoose.Schema(
  {
    member: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    plan: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'MembershipPlan',
      required: true,
    },
    status: {
      type: String,
      enum: ['active', 'expired', 'cancelled', 'pending', 'suspended'],
      default: 'active',
    },
    startDate: {
      type: Date,
      required: true,
      default: Date.now,
    },
    expiryDate: {
      type: Date,
      required: true,
    },
    amountPaid: {
      type: Number,
      required: true,
    },
    paymentMethod: {
      type: String,
      enum: ['cash', 'card', 'upi', 'bank_transfer', 'online'],
      default: 'cash',
    },
    transactionId: {
      type: String,
      trim: true,
    },
    renewalHistory: [
      {
        renewedAt: { type: Date, default: Date.now },
        previousExpiry: Date,
        newExpiry: Date,
        amountPaid: Number,
        paymentMethod: String,
      },
    ],
    notes: {
      type: String,
      trim: true,
    },
    autoRenew: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

subscriptionSchema.index({ member: 1 });
subscriptionSchema.index({ status: 1 });
subscriptionSchema.index({ expiryDate: 1 });
subscriptionSchema.index({ member: 1, status: 1 });

// Virtual to check if subscription is expired
subscriptionSchema.virtual('isExpired').get(function () {
  return this.expiryDate < new Date();
});

// Auto-update status to expired if past expiry date
subscriptionSchema.pre('save', function (next) {
  if (this.expiryDate < new Date() && this.status === 'active') {
    this.status = 'expired';
  }
  next();
});

const MembershipPlan = mongoose.model('MembershipPlan', membershipPlanSchema);
const Subscription = mongoose.model('Subscription', subscriptionSchema);

module.exports = { MembershipPlan, Subscription };
