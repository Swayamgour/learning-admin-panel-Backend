import express from 'express';
import {
  createQuiz,
  getAllQuizzes,
  getQuiz,
  updateQuiz,
  deleteQuiz,
  submitQuiz,
  getMyQuizzes
} from '../controllers/quizController.js';
import { protect, restrictTo, checkPermission } from '../middleware/auth.js';

const router = express.Router();

// Public routes
router.get('/', getAllQuizzes);
router.get('/:id', getQuiz);

// Protected routes
router.use(protect);

// User routes
router.post('/:id/submit', submitQuiz);
router.get('/my/list', getMyQuizzes);

// Routes with permission checks
router.post('/',
  restrictTo('superadmin', 'admin', 'manager'),
  checkPermission('create_quiz'),
  createQuiz
);

router.patch('/:id',
  restrictTo('superadmin', 'admin', 'manager'),
  checkPermission('edit_quiz'),
  updateQuiz
);

router.delete('/:id',
  restrictTo('superadmin', 'admin', 'manager'),
  checkPermission('delete_quiz'),
  deleteQuiz
);

export default router;