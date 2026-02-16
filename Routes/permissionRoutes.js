import express from 'express';
import {
  createPermission,
  getAllPermissions,
  getPermissionsByModule,
  updatePermission,
  deletePermission,
  getModulesWithPermissions
} from '../controllers/permissionController.js';
import { protect, restrictTo, checkPermission } from '../middleware/auth.js';

const router = express.Router();

// All routes require authentication
router.use(protect);

// Superadmin only routes
router.post('/',
  restrictTo('superadmin'),
  createPermission
);

router.patch('/:id',
  restrictTo('superadmin'),
  updatePermission
);

router.delete('/:id',
  restrictTo('superadmin'),
  deletePermission
);

// Routes for admin/manager with permission check
router.get('/',
  restrictTo('superadmin', 'admin', 'manager'),
  checkPermission('view_permissions'),
  getAllPermissions
);

router.get('/modules/all',
  restrictTo('superadmin', 'admin', 'manager'),
  checkPermission('view_permissions'),
  getModulesWithPermissions
);

router.get('/module/:module',
  restrictTo('superadmin', 'admin', 'manager'),
  checkPermission('view_permissions'),
  getPermissionsByModule
);

export default router;