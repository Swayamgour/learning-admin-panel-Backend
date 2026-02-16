import express from 'express';
import {
    getAdminDashboard,
    getInstructorDashboard,
    getStudentDashboard
} from '../controllers/dashboardController.js';
import { protect, restrictTo } from '../middleware/auth.js';

const router = express.Router();

// All dashboard routes require authentication
router.use(protect);

// Admin Dashboard - Only superadmin and admin
router.get(
    '/admin',
    restrictTo('superadmin', 'admin'),
    getAdminDashboard
);

// Instructor Dashboard - Instructors, admins, and superadmins
router.get(
    '/instructor',
    restrictTo('superadmin', 'admin', 'instructor'),
    getInstructorDashboard
);

// Student Dashboard - All authenticated users
router.get(
    '/student',
    getStudentDashboard
);

export default router;