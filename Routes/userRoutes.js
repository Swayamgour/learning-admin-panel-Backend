import express from 'express';
import {
  // ============ USER MANAGEMENT ============
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser,
  permanentDeleteUser,
  toggleUserStatus,

  // ============ USER STATS & SEARCH ============
  getUserStats,
  searchUsers,
  getAllStudents,

  // ============ ADMIN/MANAGER MANAGEMENT ============
  createAdminManager,
  getAllAdminsManagers,

  // ============ PERMISSION MANAGEMENT ============
  assignUserPermissions,
  getUserPermissions,
  checkUserPermission
} from '../controllers/userController.js';

import {
  protect,
  restrictTo,
  canManageUser,
  checkPermission
} from '../middleware/auth.js';

const router = express.Router();

// ============ 🔐 ALL ROUTES REQUIRE AUTHENTICATION ============
router.use(protect);

// ============ 📊 USER STATISTICS & SEARCH ============

/**
 * @route   GET /api/v1/users/stats
 * @desc    Get user statistics for dashboard
 * @access  Private (Superadmin/Admin only)
 */
router.get('/stats',
  restrictTo('superadmin', 'admin'),
  checkPermission('view_reports'),
  getUserStats
);

/**
 * @route   GET /api/v1/users/search
 * @desc    Search users by name or email
 * @access  Private (Superadmin/Admin/Manager)
 */
router.get('/search',
  restrictTo('superadmin', 'admin', 'manager'),
  checkPermission('view_users'),
  searchUsers
);

/**
 * @route   GET /api/v1/users/students
 * @desc    Get all students (role: user)
 * @access  Private (Superadmin/Admin/Manager)
 */
router.get('/students',
  restrictTo('superadmin', 'admin', 'manager'),
  checkPermission('view_users'),
  getAllStudents
);

// ============ 👥 GET ALL USERS (MAIN LISTING) ============

/**
 * @route   GET /api/v1/users
 * @desc    Get all users with pagination, filtering, searching
 * @access  Private (Superadmin/Admin only)
 * 
 * @query   page - Page number (default: 1)
 * @query   limit - Users per page (default: 10)
 * @query   search - Search by name or email
 * @query   role - Filter by role (admin, manager, user, instructor)
 * @query   status - Filter by status (active, inactive)
 * @query   sort - Sort field (default: -createdAt)
 * @query   fields - Select specific fields
 */
router.get('/',
  restrictTo('superadmin', 'admin'),
  checkPermission('view_users'),
  getAllUsers
);

// ============ 👤 SINGLE USER OPERATIONS ============

/**
 * @route   GET /api/v1/users/:id
 * @desc    Get single user by ID
 * @access  Private (Superadmin/Admin/Manager with permission)
 */


/**
 * @route   PATCH /api/v1/users/:id
 * @desc    Update user details
 * @access  Private (Owner, Admin, Superadmin)
 */
router.patch('/:id',
  canManageUser,
  checkPermission('edit_user'),
  updateUser
);

/**
 * @route   DELETE /api/v1/users/:id
 * @desc    Soft delete user (deactivate)
 * @access  Private (Superadmin/Admin only)
 */
router.delete('/:id',
  restrictTo('superadmin', 'admin'),
  checkPermission('delete_user'),
  deleteUser
);

/**
 * @route   DELETE /api/v1/users/:id/permanent
 * @desc    Permanently delete user (Superadmin only)
 * @access  Private (Superadmin only)
 */
router.delete('/:id/permanent',
  restrictTo('superadmin'),
  checkPermission('delete_user'),
  permanentDeleteUser
);

/**
 * @route   PATCH /api/v1/users/:id/toggle-status
 * @desc    Toggle user active status
 * @access  Private (Superadmin/Admin only)
 */
router.patch('/:id/toggle-status',
  restrictTo('superadmin', 'admin'),
  checkPermission('edit_user'),
  toggleUserStatus
);

// ============ 👑 ADMIN/MANAGER MANAGEMENT ============

/**
 * @route   POST /api/v1/users/create-admin-manager
 * @desc    Create admin or manager (Superadmin only)
 * @access  Private (Superadmin only)
 */
router.post('/create-admin-manager',
  restrictTo('superadmin'),
  createAdminManager
);

/**
 * @route   GET /api/v1/users/admins-managers
 * @desc    Get all admins and managers
 * @access  Private (Superadmin/Admin only)
 */
router.get('/admins-managers',
  restrictTo('superadmin', 'admin'),
  checkPermission('view_users'),
  getAllAdminsManagers
);


router.get('/:id',
  restrictTo('superadmin', 'admin', 'manager'),
  checkPermission('view_users'),
  getUserById
);

// ============ 🔐 PERMISSION MANAGEMENT ============

/**
 * @route   GET /api/v1/users/:id/permissions
 * @desc    Get user with all permissions
 * @access  Private (Superadmin/Admin with permission)
 */
router.get('/:id/permissions',
  canManageUser,
  checkPermission('view_users'),
  getUserPermissions
);

/**
 * @route   PATCH /api/v1/users/:id/permissions
 * @desc    Assign custom permissions to user
 * @access  Private (Superadmin/Admin with permission)
 */
router.patch('/:id/permissions',
  canManageUser,
  checkPermission('manage_permissions'),
  assignUserPermissions
);

/**
 * @route   GET /api/v1/users/check-permission/:permissionKey
 * @desc    Check if current user has specific permission
 * @access  Private
 */
router.get('/check-permission/:permissionKey',
  checkUserPermission
);

export default router;