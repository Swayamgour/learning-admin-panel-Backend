import Permission from '../models/Permission.js';
import Role from '../models/Role.js';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import catchAsync from '../utils/catchAsync.js';

// @desc    Create new permission (Superadmin only)
// @route   POST /api/v1/permissions
export const createPermission = catchAsync(async (req, res, next) => {
  const { name, key, module, description } = req.body;

  const existingPermission = await Permission.findOne({
    $or: [{ name }, { key }]
  });

  if (existingPermission) {
    return next(new AppError('Permission with this name or key already exists', 400));
  }

  const permission = await Permission.create({
    name,
    key,
    module,
    description,
    createdBy: req.user.id
  });

  res.status(201).json({
    status: 'success',
    data: { permission }
  });
});

// @desc    Get all permissions
// @route   GET /api/v1/permissions
export const getAllPermissions = catchAsync(async (req, res, next) => {
  const permissions = await Permission.find({ isActive: true })
    .sort('module name');

  res.status(200).json({ permissions });
});

// @desc    Get permissions by module
// @route   GET /api/v1/permissions/module/:module
export const getPermissionsByModule = catchAsync(async (req, res, next) => {
  const { module } = req.params;

  const permissions = await Permission.find({
    module,
    isActive: true
  }).sort('name');

  res.status(200).json({
    status: 'success',
    results: permissions.length,
    data: { permissions }
  });
});

// @desc    Update permission
// @route   PATCH /api/v1/permissions/:id
export const updatePermission = catchAsync(async (req, res, next) => {
  const permission = await Permission.findByIdAndUpdate(
    req.params.id,
    req.body,
    { new: true, runValidators: true }
  );

  if (!permission) {
    return next(new AppError('Permission not found', 404));
  }

  res.status(200).json({
    status: 'success',
    data: { permission }
  });
});

// @desc    Delete permission (soft delete)
// @route   DELETE /api/v1/permissions/:id
export const deletePermission = catchAsync(async (req, res, next) => {
  const permission = await Permission.findByIdAndUpdate(
    req.params.id,
    { isActive: false },
    { new: true }
  );

  if (!permission) {
    return next(new AppError('Permission not found', 404));
  }

  // Remove this permission from all roles and users
  await Role.updateMany(
    { permissions: permission._id },
    { $pull: { permissions: permission._id } }
  );

  await User.updateMany(
    { customPermissions: permission._id },
    { $pull: { customPermissions: permission._id } }
  );

  await User.updateMany(
    { deniedPermissions: permission._id },
    { $pull: { deniedPermissions: permission._id } }
  );

  res.status(204).json({
    status: 'success',
    data: null
  });
});

// @desc    Get all modules with permissions
// @route   GET /api/v1/permissions/modules/all
export const getModulesWithPermissions = catchAsync(async (req, res, next) => {
  const modules = [
    'courses', 'quizzes', 'plans', 'users', 'roles', 'permissions', 'reports', 'settings'
  ];

  const result = await Promise.all(
    modules.map(async (module) => {
      const permissions = await Permission.find({ module, isActive: true });
      return {
        module,
        permissions
      };
    })
  );

  res.status(200).json({
    status: 'success',
    data: { modules: result }
  });
});