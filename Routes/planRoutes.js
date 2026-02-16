import express from 'express';
import {
  createPlan,
  getAllPlans,
  getPlan,
  updatePlan,
  deletePlan
} from '../controllers/planController.js';
import { protect, restrictTo, checkPermission } from '../middleware/auth.js';

const router = express.Router();

// Public routes
router.get('/', getAllPlans);
router.get('/:id', getPlan);

// Protected routes
router.use(protect);

// Routes with permission checks
router.post('/',
  restrictTo('superadmin', 'admin'),
  checkPermission('create_plan'),
  createPlan
);

router.patch('/:id',
  restrictTo('superadmin', 'admin'),
  checkPermission('edit_plan'),
  updatePlan
);

router.delete('/:id',
  restrictTo('superadmin', 'admin'),
  checkPermission('delete_plan'),
  deletePlan
);

export default router;