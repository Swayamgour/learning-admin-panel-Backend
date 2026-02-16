import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Role from '../models/Role.js';
import AppError from '../utils/AppError.js';
import catchAsync from '../utils/catchAsync.js';

export const protect = catchAsync(async (req, res, next) => {
  let token;
  
  if (req.headers.authorization?.startsWith('Bearer')) {
    token = req.headers.authorization.split(' ')[1];
  }
  
  if (!token) {
    return next(new AppError('Please login to access this resource', 401));
  }
  
  const decoded = jwt.verify(token, process.env.JWT_SECRET);
  const user = await User.findById(decoded.id)
    .populate('role')
    .populate('customPermissions')
    .populate('deniedPermissions');
  
  if (!user || !user.isActive) {
    return next(new AppError('User no longer exists or is deactivated', 401));
  }
  
  req.user = user;
  next();
});

// Check specific permission
export const checkPermission = (permissionKey) => {
  return catchAsync(async (req, res, next) => {
    const hasPermission = await req.user.hasPermission(permissionKey);
    
    if (!hasPermission && req.user.role.key !== 'superadmin') {
      return next(new AppError(`You don't have permission: ${permissionKey}`, 403));
    }
    
    next();
  });
};

// Check role
export const restrictTo = (...roleKeys) => {
  return catchAsync(async (req, res, next) => {
    if (!roleKeys.includes(req.user.role.key)) {
      return next(new AppError('You do not have permission to perform this action', 403));
    }
    next();
  });
};

// Check if user can manage target user
export const canManageUser = catchAsync(async (req, res, next) => {
  const targetUser = await User.findById(req.params.id).populate('role');
  
  if (!targetUser) {
    return next(new AppError('User not found', 404));
  }
  
  // Superadmin can manage everyone
  if (req.user.role.key === 'superadmin') return next();
  
  // Admin can manage managers and users
  if (req.user.role.key === 'admin' && 
      ['manager', 'user'].includes(targetUser.role.key)) {
    return next();
  }
  
  // Manager can only manage users
  if (req.user.role.key === 'manager' && targetUser.role.key === 'user') {
    return next();
  }
  
  return next(new AppError('You cannot manage this user', 403));
});