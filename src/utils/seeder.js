require('dotenv').config();
const mongoose = require('mongoose');
const User = require('../models/User');
const { MembershipPlan } = require('../models/Membership');

const seed = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('Connected to MongoDB');

    // Clear existing data
    await Promise.all([
      User.deleteMany({}),
      MembershipPlan.deleteMany({}),
    ]);
    console.log('Cleared existing data');

    // Create admin
    const admin = await User.create({
      name: 'Super Admin',
      email: 'admin@gym.com',
      password: 'Admin@123',
      role: 'admin',
      phone: '9000000001',
    });

    // Create trainers
    const trainers = await User.insertMany([
      {
        name: 'Rahul Sharma',
        email: 'rahul.trainer@gym.com',
        password: 'Trainer@123',
        role: 'trainer',
        phone: '9000000002',
        specialization: 'Strength & Conditioning',
        experience: 5,
      },
      {
        name: 'Priya Nair',
        email: 'priya.trainer@gym.com',
        password: 'Trainer@123',
        role: 'trainer',
        phone: '9000000003',
        specialization: 'Yoga & Flexibility',
        experience: 3,
      },
    ]);

    // Create members
    const members = await User.insertMany([
      {
        name: 'Arjun Rao',
        email: 'arjun@member.com',
        password: 'Member@123',
        role: 'member',
        phone: '9000000010',
        gender: 'male',
        dateOfBirth: new Date('1995-05-15'),
        assignedTrainer: trainers[0]._id,
      },
      {
        name: 'Sneha Patil',
        email: 'sneha@member.com',
        password: 'Member@123',
        role: 'member',
        phone: '9000000011',
        gender: 'female',
        dateOfBirth: new Date('1998-09-20'),
        assignedTrainer: trainers[1]._id,
      },
    ]);

    // Assign members to trainers
    await User.findByIdAndUpdate(trainers[0]._id, {
      $push: { assignedMembers: members[0]._id },
    });
    await User.findByIdAndUpdate(trainers[1]._id, {
      $push: { assignedMembers: members[1]._id },
    });

    // Create membership plans
    await MembershipPlan.insertMany([
      {
        planName: 'Basic',
        price: { amount: 999, currency: 'INR', billingCycle: 'monthly' },
        duration: { value: 1, unit: 'months' },
        features: ['Gym access', 'Locker facility', 'Free WiFi'],
        status: 'active',
      },
      {
        planName: 'Standard',
        price: { amount: 2499, currency: 'INR', billingCycle: 'quarterly' },
        duration: { value: 3, unit: 'months' },
        features: ['Gym access', 'Locker facility', 'Free WiFi', 'Trainer consultation (2/month)', 'Cardio zone access'],
        status: 'active',
        isPopular: true,
      },
      {
        planName: 'Premium',
        price: { amount: 7999, currency: 'INR', billingCycle: 'yearly' },
        duration: { value: 1, unit: 'years' },
        features: ['Unlimited gym access', 'Personal trainer', 'Diet consultation', 'Sauna access', 'Guest passes (2/month)', 'Priority booking'],
        status: 'active',
      },
    ]);

    console.log('\n✅ Seed completed successfully!\n');
    console.log('Test Credentials:');
    console.log('─────────────────────────────────────');
    console.log('Admin:   admin@gym.com      / Admin@123');
    console.log('Trainer: rahul.trainer@gym.com / Trainer@123');
    console.log('Trainer: priya.trainer@gym.com / Trainer@123');
    console.log('Member:  arjun@member.com   / Member@123');
    console.log('Member:  sneha@member.com   / Member@123');
    console.log('─────────────────────────────────────\n');

    process.exit(0);
  } catch (error) {
    console.error('Seed error:', error);
    process.exit(1);
  }
};

seed();
