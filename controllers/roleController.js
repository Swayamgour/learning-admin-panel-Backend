import Role from '../models/Role.js';
import Permission from '../models/Permission.js';
import User from '../models/User.js';
import AppError from '../utils/AppError.js';
import catchAsync from '../utils/catchAsync.js';

// @desc    Create new role (Superadmin only)
// @route   POST /api/v1/roles
export const createRole = catchAsync(async (req, res, next) => {
  const { name, key, description, permissions } = req.body;
  
  // Validate key
  if (!['admin', 'manager', 'user'].includes(key)) {
    return next(new AppError('Role key must be admin, manager, or user', 400));
  }
  
  const existingRole = await Role.findOne({ 
    $or: [{ name }, { key }] 
  });
  
  if (existingRole) {
    return next(new AppError('Role with this name or key already exists', 400));
  }
  
  const role = await Role.create({
    name,
    key,
    description,
    permissions: permissions || [],
    createdBy: req.user.id
  });
  
  res.status(201).json({
    status: 'success',
    data: { role }
  });
});

// @desc    Get all roles
// @route   GET /api/v1/roles
export const getAllRoles = catchAsync(async (req, res, next) => {
  const roles = await Role.find({ isActive: true })
    .populate('permissions', 'name key module');
  
  res.status(200).json({
    status: 'success',
    results: roles.length,
    data: { roles }
  });
});

// @desc    Get single role
// @route   GET /api/v1/roles/:id
export const getRole = catchAsync(async (req, res, next) => {
  const role = await Role.findById(req.params.id)
    .populate('permissions', 'name key module');
  
  if (!role) {
    return next(new AppError('Role not found', 404));
  }
  
  res.status(200).json({
    status: 'success',
    data: { role }
  });
});

// @desc    Update role permissions
// @route   PATCH /api/v1/roles/:id/permissions
export const updateRolePermissions = catchAsync(async (req, res, next) => {
  const { permissions } = req.body;
  
  const role = await Role.findByIdAndUpdate(
    req.params.id,
    { permissions },
    { new: true, runValidators: true }
  ).populate('permissions', 'name key module');
  
  if (!role) {
    return next(new AppError('Role not found', 404));
  }
  
  res.status(200).json({
    status: 'success',
    data: { role }
  });
});

// @desc    Delete role
// @route   DELETE /api/v1/roles/:id
export const deleteRole = catchAsync(async (req, res, next) => {
  const role = await Role.findById(req.params.id);
  
  if (!role) {
    return next(new AppError('Role not found', 404));
  }
  
  if (role.key === 'superadmin') {
    return next(new AppError('Cannot delete superadmin role', 403));
  }
  
  // Find default user role
  const defaultRole = await Role.findOne({ key: 'user', isDefault: true });
  
  // Update all users with this role to default role
  await User.updateMany(
    { role: role._id },
    { role: defaultRole._id }
  );
  
  await Role.findByIdAndUpdate(req.params.id, { isActive: false });
  
  res.status(204).json({
    status: 'success',
    data: null
  });
});

// @desc    Get role permissions summary
// @route   GET /api/v1/roles/summary
export const getRoleSummary = catchAsync(async (req, res, next) => {
  const roles = await Role.find({ isActive: true })
    .populate('permissions');
  
  const summary = await Promise.all(
    roles.map(async (role) => {
      const userCount = await User.countDocuments({ role: role._id });
      return {
        _id: role._id,
        name: role.name,
        key: role.key,
        permissionsCount: role.permissions.length,
        userCount,
        isDefault: role.isDefault
      };
    })
  );
  
  res.status(200).json({
    status: 'success',
    data: { summary }
  });
});