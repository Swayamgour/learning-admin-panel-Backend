import express from 'express';
import {
    createCourse,
    getAllCourses,
    getCourse,
    updateCourse,
    deleteCourse,
    publishCourse,
    getMyCourses,
    addModule,
    addLesson,
    reorderModules,
    getCourseStats
} from '../controllers/courseController.js';
import { protect, restrictTo, checkPermission } from '../middleware/auth.js';

const router = express.Router();

// ============ PROTECTED ROUTES ============
router.use(protect);

// ============ PUBLIC ROUTES ============
router.get('/', getAllCourses);
router.get('/:id', getCourse);



// ============ INSTRUCTOR/ADMIN ROUTES ============
router.get('/my/list',
    restrictTo('superadmin', 'admin', 'manager', 'instructor'),
    getMyCourses
);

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
    restrictTo('superadmin', 'admin'),
    checkPermission('delete_course'),
    deleteCourse
);

router.patch('/:id/publish',
    restrictTo('superadmin', 'admin', 'manager'),
    checkPermission('publish_course'),
    publishCourse
);

router.get('/:id/stats',
    restrictTo('superadmin', 'admin'),
    checkPermission('view_reports'),
    getCourseStats
);

// ============ MODULE & LESSON ROUTES ============
router.post('/:courseId/modules',
    restrictTo('superadmin', 'admin', 'manager'),
    checkPermission('edit_course'),
    addModule
);

router.patch('/:courseId/reorder-modules',
    restrictTo('superadmin', 'admin', 'manager'),
    checkPermission('edit_course'),
    reorderModules
);

router.post('/modules/:moduleId/lessons',
    restrictTo('superadmin', 'admin', 'manager'),
    checkPermission('edit_course'),
    addLesson
);

export default router;