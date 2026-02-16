import express from 'express';
import {
  createCourse,
  getAllCourses,
  getCourse,
  updateCourse,
  deleteCourse,
  getMyCourses
} from '../controllers/courseController.js';
import { protect, restrictTo, checkPermission } from '../middleware/auth.js';

const router = express.Router();

// Public routes
router.get('/', getAllCourses);
router.get('/:id', getCourse);

// Protected routes
router.use(protect);

// User routes
router.get('/my/list', getMyCourses);

// Routes with permission checks
router.post('/',
  restrictTo('superadmin', 'admin', 'manager'),
  checkPermission('create_course'),
  createCourse
);

router.patch('/:id',
  restrictTo('superadmin', 'admin', 'manager'),
  checkPermission('edit_course'),
  updateCourse
);

router.delete('/:id',
  restrictTo('superadmin', 'admin', 'manager'),
  checkPermission('delete_course'),
  deleteCourse
);

export default router;