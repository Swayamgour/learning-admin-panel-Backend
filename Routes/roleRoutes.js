import express from 'express';
import {
  createRole,
  getAllRoles,
  getRole,
  updateRolePermissions,
  deleteRole,
  getRoleSummary
} from '../controllers/roleController.js';
import { protect, restrictTo, checkPermission } from '../middleware/auth.js';

const router = express.Router();

// All routes require authentication
router.use(protect);

// Superadmin only routes
router.post('/',
  restrictTo('superadmin'),
  createRole
);

router.patch('/:id/permissions',
  restrictTo('superadmin'),
  updateRolePermissions
);

router.delete('/:id',
  restrictTo('superadmin'),
  deleteRole
);

// Routes with permission check
router.get('/',
  restrictTo('superadmin', 'admin', 'manager'),
  checkPermission('view_roles'),
  getAllRoles
);

router.get('/summary',
  restrictTo('superadmin', 'admin'),
  checkPermission('view_roles'),
  getRoleSummary
);

router.get('/:id',
  restrictTo('superadmin', 'admin', 'manager'),
  checkPermission('view_roles'),
  getRole
);

export default router;