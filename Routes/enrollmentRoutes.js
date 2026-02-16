import express from 'express';
import {
  purchasePlan,
  accessCourse,
  getMyCourses,
  getMyPlans,
  updateProgress
} from '../controllers/enrollmentController.js';
import { protect } from '../middleware/auth.js';

const router = express.Router();

// All routes require authentication
router.use(protect);

// User routes
router.post('/purchase-plan', purchasePlan);
router.post('/access-course', accessCourse);
router.get('/my-courses', getMyCourses);
router.get('/my-plans', getMyPlans);
router.patch('/progress', updateProgress);

export default router;