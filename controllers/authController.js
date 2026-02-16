import jwt from 'jsonwebtoken';
import User from '../models/User.js';
import Role from '../models/Role.js';
import AppError from '../utils/AppError.js';
import catchAsync from '../utils/catchAsync.js';

const signToken = (id) => {
    return jwt.sign({ id }, process.env.JWT_SECRET, {
        expiresIn: process.env.JWT_EXPIRES_IN
    });
};

export const register = catchAsync(async (req, res, next) => {
    const { name, email, password, phone } = req.body;

    // 🔹 Check Email
    const existingEmail = await User.findOne({ email });
    if (existingEmail) {
        return next(new AppError('Email already registered', 400));
    }

    // 🔹 Check Phone
    const existingPhone = await User.findOne({ phone });
    if (existingPhone) {
        return next(new AppError('Phone number already registered', 400));
    }

    // 🔹 Get Default User Role
    const userRole = await Role.findOne({ key: 'user', isDefault: true });

    if (!userRole) {
        return next(new AppError('Default user role not found', 500));
    }

    // 🔹 Create User
    const user = await User.create({
        name,
        email,
        password,
        phone,
        role: userRole._id
    });

    const token = signToken(user._id);

    res.status(201).json({
        status: 'success',
        token,
        data: { user }
    });
});


export const login = catchAsync(async (req, res, next) => {
    const { email, password } = req.body;

    if (!email || !password) {
        return next(new AppError('Please provide email and password', 400));
    }

    const user = await User.findOne({ email })
        .select('+password')
        .populate('role');

    if (!user || !(await user.comparePassword(password, user.password))) {
        return next(new AppError('Incorrect email or password', 401));
    }

    if (!user.isActive) {
        return next(new AppError('Your account is deactivated', 401));
    }

    const token = signToken(user._id);

    user.password = undefined;

    res.status(200).json({
        status: 'success',
        token,
        data: { user }
    });
});

export const getMe = catchAsync(async (req, res, next) => {
    const user = await User.findById(req.user.id)
        .populate('role')
        .populate('customPermissions')
        .populate('deniedPermissions')
        .populate('purchasedPlans.plan')
        .populate('enrolledCourses');

    res.status(200).json({
        status: 'success',
        data: { user }
    });
});