const express = require('express');
const router = express.Router();
const {
  getAssignedMembers, assignMemberToTrainer,
  createWorkout, getWorkouts, getWorkoutById, updateWorkout, addProgressNote,
  getAllTrainers,
} = require('../controllers/trainerController');
const { authenticate, authorize, adminOnly, trainerOrAdmin } = require('../middleware/auth');
const { validate, schemas } = require('../middleware/validation');

router.use(authenticate);

// Trainer management
router.get('/', adminOnly, getAllTrainers);
router.post('/assign-member', trainerOrAdmin, assignMemberToTrainer);
router.get('/my-members', authorize('trainer'), getAssignedMembers);

// Workouts
router.post('/workouts', trainerOrAdmin, validate(schemas.workout), createWorkout);
router.get('/workouts', getWorkouts);
router.get('/workouts/:id', getWorkoutById);
router.put('/workouts/:id', trainerOrAdmin, updateWorkout);
router.post('/workouts/:id/progress', trainerOrAdmin, addProgressNote);

module.exports = router;
