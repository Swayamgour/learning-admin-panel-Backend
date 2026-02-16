import User from '../models/User.js';
import Role from '../models/Role.js';
import Permission from '../models/Permission.js';
import AppError from '../utils/AppError.js';
import catchAsync from '../utils/catchAsync.js';
import mongoose from 'mongoose';

// ============ 🟢 GET ALL USERS (NEW) ============
/**
 * @desc    Get all users with pagination, filtering, searching
 * @route   GET /api/v1/users
 * @access  Private (Superadmin/Admin only)
 */
export const getAllUsers = catchAsync(async (req, res, next) => {
  const {
    page = 1,
    limit = 10,
    search = '',
    role,
    status,
    sort = '-createdAt',
    fields
  } = req.query;

  // Build filter object
  const filter = {};

  // Search by name or email
  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } }
    ];
  }

  // Filter by role (admin, manager, user, instructor)
  if (role && role !== 'all') {
    const roleDoc = await Role.findOne({ key: role, isActive: true });
    if (roleDoc) {
      filter.role = roleDoc._id;
    }
  }

  // Filter by status
  if (status === 'active') {
    filter.isActive = true;
  } else if (status === 'inactive') {
    filter.isActive = false;
  }

  // Pagination
  const pageNum = parseInt(page);
  const limitNum = parseInt(limit);
  const skip = (pageNum - 1) * limitNum;

  // Sort
  const sortObj = {};
  if (sort.startsWith('-')) {
    sortObj[sort.substring(1)] = -1;
  } else {
    sortObj[sort] = 1;
  }

  // Field selection (exclude sensitive data)
  let selectFields = '-password -__v';
  if (fields) {
    selectFields = fields.split(',').join(' ');
  }

  // Execute query
  const users = await User.find(filter)
    .select(selectFields)
    .populate('role', 'name key')
    .populate('customPermissions', 'name key module')
    .populate('deniedPermissions', 'name key module')
    .populate('createdBy', 'name email')
    .sort(sortObj)
    .skip(skip)
    .limit(limitNum)
    .lean();

  // Get total count for pagination
  const totalUsers = await User.countDocuments(filter);

  // Get role-wise counts for stats
  const roleCounts = await User.aggregate([
    {
      $lookup: {
        from: 'roles',
        localField: 'role',
        foreignField: '_id',
        as: 'roleData'
      }
    },
    { $unwind: '$roleData' },
    {
      $group: {
        _id: '$roleData.key',
        count: { $sum: 1 }
      }
    }
  ]);

  // Get status-wise counts
  const statusCounts = await User.aggregate([
    {
      $group: {
        _id: '$isActive',
        count: { $sum: 1 }
      }
    }
  ]);

  res.status(200).json({
    status: 'success',
    results: users.length,
    total: totalUsers,
    page: pageNum,
    pages: Math.ceil(totalUsers / limitNum),
    data: {
      users,
      stats: {
        byRole: roleCounts,
        byStatus: {
          active: statusCounts.find(s => s._id === true)?.count || 0,
          inactive: statusCounts.find(s => s._id === false)?.count || 0
        }
      }
    }
  });
});

// ============ GET SINGLE USER BY ID ============
/**
 * @desc    Get user by ID
 * @route   GET /api/v1/users/:id
 * @access  Private (Admin/Manager with permission)
 */
export const getUserById = catchAsync(async (req, res, next) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return next(new AppError('Invalid user ID', 400));
  }

  const user = await User.findById(id)
    .select('-password')
    // .populate('role', 'name key permissions')
    // .populate('customPermissions')
    // .populate('deniedPermissions')
    // .populate('createdBy', 'name email')
    // .populate('purchasedPlans.plan', 'name price duration')
    // .populate('enrolledCourses', 'title thumbnail')
    .lean();

  if (!user) {
    return next(new AppError('No user found with that ID', 404));
  }

  res.status(200).json({
    status: 'success',
    data: { user }
  });
});

// ============ UPDATE USER ============
/**
 * @desc    Update user details
 * @route   PATCH /api/v1/users/:id
 * @access  Private (Admin/Manager with permission)
 */
export const updateUser = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const { name, email, phone, profileImage, isActive } = req.body;

  const user = await User.findById(id);
  if (!user) {
    return next(new AppError('No user found with that ID', 404));
  }

  // Check permission - superadmin, admin, or own profile
  if (req.user.role?.key !== 'superadmin' &&
    req.user.role?.key !== 'admin' &&
    req.user._id.toString() !== id) {
    return next(new AppError('You do not have permission to update this user', 403));
  }

  // Update fields
  if (name) user.name = name;
  if (email) {
    // Check if email already exists
    const existingUser = await User.findOne({ email, _id: { $ne: id } });
    if (existingUser) {
      return next(new AppError('Email already in use', 400));
    }
    user.email = email;
  }
  if (phone) user.phone = phone;
  if (profileImage) user.profileImage = profileImage;

  // Only admin/superadmin can update status
  if (isActive !== undefined && req.user.role?.key !== 'user') {
    user.isActive = isActive;
  }

  await user.save();

  res.status(200).json({
    status: 'success',
    data: { user }
  });
});

// ============ DELETE USER (SOFT DELETE) ============
/**
 * @desc    Delete user (soft delete - deactivate)
 * @route   DELETE /api/v1/users/:id
 * @access  Private (Admin/Superadmin only)
 */
export const deleteUser = catchAsync(async (req, res, next) => {
  const { id } = req.params;

  const user = await User.findById(id);
  if (!user) {
    return next(new AppError('No user found with that ID', 404));
  }

  // Prevent deleting superadmin
  const userRole = await Role.findById(user.role);
  if (userRole?.key === 'superadmin') {
    return next(new AppError('Cannot delete superadmin user', 403));
  }

  // Soft delete - just deactivate
  user.isActive = false;
  await user.save();

  res.status(200).json({
    status: 'success',
    message: 'User deactivated successfully',
    data: null
  });
});

// ============ PERMANENT DELETE USER ============
/**
 * @desc    Permanently delete user (Superadmin only)
 * @route   DELETE /api/v1/users/:id/permanent
 * @access  Private (Superadmin only)
 */
export const permanentDeleteUser = catchAsync(async (req, res, next) => {
  const { id } = req.params;

  const user = await User.findById(id);
  if (!user) {
    return next(new AppError('No user found with that ID', 404));
  }

  // Permanently delete
  await User.findByIdAndDelete(id);

  res.status(204).json({
    status: 'success',
    data: null
  });
});

// ============ TOGGLE USER STATUS ============
/**
 * @desc    Toggle user active status
 * @route   PATCH /api/v1/users/:id/toggle-status
 * @access  Private (Admin/Superadmin only)
 */
export const toggleUserStatus = catchAsync(async (req, res, next) => {
  const { id } = req.params;

  const user = await User.findById(id);
  if (!user) {
    return next(new AppError('No user found with that ID', 404));
  }

  // Prevent toggling superadmin
  const userRole = await Role.findById(user.role);
  if (userRole?.key === 'superadmin') {
    return next(new AppError('Cannot toggle superadmin status', 403));
  }

  user.isActive = !user.isActive;
  await user.save();

  res.status(200).json({
    status: 'success',
    data: {
      isActive: user.isActive
    }
  });
});

// ============ GET USER STATISTICS ============
/**
 * @desc    Get user statistics for dashboard
 * @route   GET /api/v1/users/stats
 * @access  Private (Admin/Superadmin only)
 */
export const getUserStats = catchAsync(async (req, res, next) => {
  const stats = await User.aggregate([
    {
      $facet: {
        totalUsers: [{ $count: 'count' }],
        activeUsers: [
          { $match: { isActive: true } },
          { $count: 'count' }
        ],
        inactiveUsers: [
          { $match: { isActive: false } },
          { $count: 'count' }
        ],
        newThisMonth: [
          {
            $match: {
              createdAt: {
                $gte: new Date(new Date().setDate(1))
              }
            }
          },
          { $count: 'count' }
        ],
        byRole: [
          {
            $lookup: {
              from: 'roles',
              localField: 'role',
              foreignField: '_id',
              as: 'roleData'
            }
          },
          { $unwind: '$roleData' },
          {
            $group: {
              _id: '$roleData.key',
              count: { $sum: 1 }
            }
          }
        ]
      }
    }
  ]);

  res.status(200).json({
    status: 'success',
    data: {
      totalUsers: stats[0]?.totalUsers[0]?.count || 0,
      activeUsers: stats[0]?.activeUsers[0]?.count || 0,
      inactiveUsers: stats[0]?.inactiveUsers[0]?.count || 0,
      newThisMonth: stats[0]?.newThisMonth[0]?.count || 0,
      byRole: stats[0]?.byRole || []
    }
  });
});

// ============ SEARCH USERS ============
/**
 * @desc    Search users by name or email
 * @route   GET /api/v1/users/search
 * @access  Private (Admin/Manager)
 */
export const searchUsers = catchAsync(async (req, res, next) => {
  const { q } = req.query;

  if (!q || q.length < 2) {
    return next(new AppError('Please provide at least 2 characters for search', 400));
  }

  const users = await User.find({
    $or: [
      { name: { $regex: q, $options: 'i' } },
      { email: { $regex: q, $options: 'i' } }
    ]
  })
    .select('name email role profileImage isActive')
    .populate('role', 'name key')
    .limit(20)
    .lean();

  res.status(200).json({
    status: 'success',
    results: users.length,
    data: { users }
  });
});

// ============ GET ALL STUDENTS ============
/**
 * @desc    Get all students (users with role 'user')
 * @route   GET /api/v1/users/students
 * @access  Private (Admin/Manager)
 */
export const getAllStudents = catchAsync(async (req, res, next) => {
  const userRole = await Role.findOne({ key: 'user' });

  const {
    page = 1,
    limit = 10,
    search = '',
    sort = '-createdAt'
  } = req.query;

  const filter = { role: userRole._id };

  if (search) {
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } }
    ];
  }

  const pageNum = parseInt(page);
  const limitNum = parseInt(limit);
  const skip = (pageNum - 1) * limitNum;

  const sortObj = {};
  if (sort.startsWith('-')) {
    sortObj[sort.substring(1)] = -1;
  } else {
    sortObj[sort] = 1;
  }

  const students = await User.find(filter)
    .select('-password -__v')
    .populate('role', 'name key')
    .populate('purchasedPlans.plan', 'name')
    .sort(sortObj)
    .skip(skip)
    .limit(limitNum)
    .lean();

  const totalStudents = await User.countDocuments(filter);

  res.status(200).json({
    status: 'success',
    results: students.length,
    total: totalStudents,
    page: pageNum,
    pages: Math.ceil(totalStudents / limitNum),
    data: { users: students }
  });
});

// ============ CREATE ADMIN/MANAGER (Superadmin only) ============
/**
 * @desc    Create admin/manager
 * @route   POST /api/v1/users/create-admin-manager
 * @access  Private (Superadmin only)
 */
export const createAdminManager = catchAsync(async (req, res, next) => {
  const { name, email, password, roleKey, customPermissions, deniedPermissions, phone } = req.body;

  // Find role
  const role = await Role.findOne({ key: roleKey, isActive: true });
  if (!role) {
    return next(new AppError('Invalid role', 400));
  }

  if (!['admin', 'manager'].includes(roleKey)) {
    return next(new AppError('Role must be admin or manager', 400));
  }

  // Check if user already exists
  const existingUser = await User.findOne({ email });
  if (existingUser) {
    return next(new AppError('User already exists with this email', 400));
  }

  const user = await User.create({
    name,
    email,
    password,
    phone,
    role: role._id,
    customPermissions: customPermissions || [],
    deniedPermissions: deniedPermissions || [],
    createdBy: req.user.id
  });

  await user.populate('role');
  await user.populate('customPermissions');
  await user.populate('deniedPermissions');

  res.status(201).json({
    status: 'success',
    data: { user }
  });
});

// ============ ASSIGN CUSTOM PERMISSIONS ============
/**
 * @desc    Assign custom permissions to user
 * @route   PATCH /api/v1/users/:id/permissions
 * @access  Private (Superadmin/Admin)
 */
export const assignUserPermissions = catchAsync(async (req, res, next) => {
  const { customPermissions, deniedPermissions } = req.body;

  const user = await User.findByIdAndUpdate(
    req.params.id,
    {
      customPermissions,
      deniedPermissions
    },
    { new: true, runValidators: true }
  )
    .populate('role')
    .populate('customPermissions')
    .populate('deniedPermissions');

  if (!user) {
    return next(new AppError('User not found', 404));
  }

  res.status(200).json({
    status: 'success',
    data: { user }
  });
});

// ============ GET USER PERMISSIONS ============
/**
 * @desc    Get user with all permissions
 * @route   GET /api/v1/users/:id/permissions
 * @access  Private (Superadmin/Admin)
 */
export const getUserPermissions = catchAsync(async (req, res, next) => {
  const user = await User.findById(req.params.id)
    .populate('role')
    .populate('role.permissions')
    .populate('customPermissions')
    .populate('deniedPermissions');

  if (!user) {
    return next(new AppError('User not found', 404));
  }

  // Get all available permissions
  const allPermissions = await Permission.find({ isActive: true });

  // Calculate effective permissions
  const rolePermissions = user.role.permissions?.map(p => p._id.toString()) || [];
  const customPerms = user.customPermissions?.map(p => p._id.toString()) || [];
  const deniedPerms = user.deniedPermissions?.map(p => p._id.toString()) || [];

  const effectivePermissions = allPermissions.filter(p => {
    const permId = p._id.toString();
    if (deniedPerms.includes(permId)) return false;
    return rolePermissions.includes(permId) || customPerms.includes(permId);
  });

  res.status(200).json({
    status: 'success',
    data: {
      user: {
        _id: user._id,
        name: user.name,
        email: user.email,
        role: user.role
      },
      rolePermissions: user.role.permissions || [],
      customPermissions: user.customPermissions || [],
      deniedPermissions: user.deniedPermissions || [],
      effectivePermissions
    }
  });
});

// ============ GET ALL ADMINS AND MANAGERS ============
/**
 * @desc    Get all admins and managers
 * @route   GET /api/v1/users/admins-managers
 * @access  Private (Superadmin/Admin)
 */
export const getAllAdminsManagers = catchAsync(async (req, res, next) => {
  const adminRole = await Role.findOne({ key: 'admin' });
  const managerRole = await Role.findOne({ key: 'manager' });

  const users = await User.find({
    role: { $in: [adminRole._id, managerRole._id] }
    // isActive: true
  })
    .select('-password')
    .populate('role', 'name key')
    .populate('customPermissions', 'name key')
    .populate('deniedPermissions', 'name key')
    .populate('createdBy', 'name email')
    .sort('-createdAt');

  res.status(200).json({
    status: 'success',
    results: users.length,
    data: { users }
  });
});

// ============ CHECK USER PERMISSION ============
/**
 * @desc    Check if current user has specific permission
 * @route   GET /api/v1/users/check-permission/:permissionKey
 * @access  Private
 */
export const checkUserPermission = catchAsync(async (req, res, next) => {
  const { permissionKey } = req.params;

  const hasPermission = await req.user.hasPermission(permissionKey);

  res.status(200).json({
    status: 'success',
    data: {
      permissionKey,
      hasPermission
    }
  });
});