import Plan from '../models/Plan.js';
import Course from '../models/Course.js';
import User from '../models/User.js';
import Enrollment from '../models/Enrollment.js';
import AppError from '../utils/AppError.js';
import catchAsync from '../utils/catchAsync.js';
import mongoose from 'mongoose';

// ============ CREATE PLAN ============
/**
 * @desc    Create a new subscription plan
 * @route   POST /api/v1/plans
 * @access  Private (Superadmin/Admin with permission)
 */
export const createPlan = catchAsync(async (req, res, next) => {
    const {
        name,
        description,
        price,
        duration,
        durationUnit,
        features,
        maxCourses,
        maxStudents,
        maxStorage,
        isPopular,
        isActive,
        includedCourses,
        discountPercentage,
        discountValidUntil,
        billingCycle,
        trialDays,
        setupFee,
        currency,
        metadata
    } = req.body;

    // Check if plan with same name exists
    const existingPlan = await Plan.findOne({ name: { $regex: new RegExp(`^${name}$`, 'i') } });
    if (existingPlan) {
        return next(new AppError('A plan with this name already exists', 400));
    }

    // Validate included courses if provided
    if (includedCourses && includedCourses.length > 0) {
        const courses = await Course.find({
            _id: { $in: includedCourses },
            status: 'published'
        });

        if (courses.length !== includedCourses.length) {
            return next(new AppError('One or more courses are invalid or not published', 400));
        }
    }

    // Create plan
    const plan = await Plan.create({
        name,
        description,
        price,
        duration,
        durationUnit: durationUnit || 'days',
        features: features || [],
        maxCourses: maxCourses || null,
        maxStudents: maxStudents || null,
        maxStorage: maxStorage || null,
        isPopular: isPopular || false,
        isActive: isActive ?? true,
        includedCourses: includedCourses || [],
        discountPercentage: discountPercentage || 0,
        discountValidUntil: discountValidUntil || null,
        billingCycle: billingCycle || 'monthly',
        trialDays: trialDays || 0,
        setupFee: setupFee || 0,
        currency: currency || 'USD',
        metadata: metadata || {},
        createdBy: req.user._id,
        createdByRole: req.user.role?.key
    });

    res.status(201).json({
        status: 'success',
        data: {
            plan
        }
    });
});

// ============ GET ALL PLANS ============
/**
 * @desc    Get all subscription plans with filters
 * @route   GET /api/v1/plans
 * @access  Public
 */
export const getAllPlans = catchAsync(async (req, res, next) => {
    const {
        isActive,
        isPopular,
        minPrice,
        maxPrice,
        duration,
        billingCycle,
        hasTrial,
        sort,
        page = 1,
        limit = 10,
        includeInactive
    } = req.query;

    // Build filter object
    const filter = {};

    // Only show active plans to public
    if (!req.user || req.user.role?.key === 'user') {
        filter.isActive = true;
    } else {
        // Admin can see inactive plans with query param
        if (includeInactive === 'true') {
            // Show all plans
        } else {
            filter.isActive = isActive === 'true' ? true : isActive === 'false' ? false : true;
        }
    }

    // Additional filters
    if (isPopular === 'true') filter.isPopular = true;
    if (billingCycle) filter.billingCycle = billingCycle;
    if (duration) filter.duration = parseInt(duration);
    if (minPrice || maxPrice) {
        filter.price = {};
        if (minPrice) filter.price.$gte = parseFloat(minPrice);
        if (maxPrice) filter.price.$lte = parseFloat(maxPrice);
    }
    if (hasTrial === 'true') filter.trialDays = { $gt: 0 };

    // Build sort options
    let sortOptions = {};
    if (sort) {
        const sortFields = sort.split(',');
        sortFields.forEach(field => {
            if (field.startsWith('-')) {
                sortOptions[field.substring(1)] = -1;
            } else {
                sortOptions[field] = 1;
            }
        });
    } else {
        sortOptions = { isPopular: -1, price: 1, createdAt: -1 };
    }

    // Pagination
    const skip = (parseInt(page) - 1) * parseInt(limit);
    const totalPlans = await Plan.countDocuments(filter);

    // Get plans with subscriber counts
    const plans = await Plan.aggregate([
        { $match: filter },
        {
            $lookup: {
                from: 'enrollments',
                localField: '_id',
                foreignField: 'plan',
                as: 'enrollments'
            }
        },
        {
            $addFields: {
                totalSubscribers: { $size: '$enrollments' },
                activeSubscribers: {
                    $size: {
                        $filter: {
                            input: '$enrollments',
                            as: 'enrollment',
                            cond: { $eq: ['$$enrollment.status', 'active'] }
                        }
                    }
                }
            }
        },
        {
            $lookup: {
                from: 'courses',
                localField: 'includedCourses',
                foreignField: '_id',
                as: 'courseDetails'
            }
        },
        {
            $project: {
                enrollments: 0,
                __v: 0
            }
        },
        { $sort: sortOptions },
        { $skip: skip },
        { $limit: parseInt(limit) }
    ]);

    // Get subscription statistics
    const stats = await Plan.aggregate([
        { $match: { isActive: true } },
        {
            $lookup: {
                from: 'enrollments',
                localField: '_id',
                foreignField: 'plan',
                as: 'enrollments'
            }
        },
        {
            $group: {
                _id: null,
                totalPlans: { $sum: 1 },
                totalSubscribers: { $sum: { $size: '$enrollments' } },
                avgPrice: { $avg: '$price' },
                minPrice: { $min: '$price' },
                maxPrice: { $max: '$price' }
            }
        }
    ]);

    res.status(200).json({
        status: 'success',
        results: plans.length,
        total: totalPlans,
        page: parseInt(page),
        pages: Math.ceil(totalPlans / parseInt(limit)),
        data: {
            plans,
            stats: stats[0] || {
                totalPlans: 0,
                totalSubscribers: 0,
                avgPrice: 0,
                minPrice: 0,
                maxPrice: 0
            }
        }
    });
});

// ============ GET SINGLE PLAN ============
/**
 * @desc    Get plan by ID
 * @route   GET /api/v1/plans/:id
 * @access  Public
 */
export const getPlan = catchAsync(async (req, res, next) => {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
        return next(new AppError('Invalid plan ID', 400));
    }

    const plan = await Plan.aggregate([
        { $match: { _id: mongoose.Types.ObjectId(id) } },
        {
            $lookup: {
                from: 'enrollments',
                localField: '_id',
                foreignField: 'plan',
                as: 'enrollments'
            }
        },
        {
            $addFields: {
                totalSubscribers: { $size: '$enrollments' },
                activeSubscribers: {
                    $size: {
                        $filter: {
                            input: '$enrollments',
                            as: 'enrollment',
                            cond: { $eq: ['$$enrollment.status', 'active'] }
                        }
                    }
                },
                recentSubscribers: {
                    $slice: [
                        {
                            $filter: {
                                input: '$enrollments',
                                as: 'enrollment',
                                cond: { $eq: ['$$enrollment.status', 'active'] }
                            }
                        },
                        5
                    ]
                }
            }
        },
        {
            $lookup: {
                from: 'courses',
                localField: 'includedCourses',
                foreignField: '_id',
                as: 'courseDetails'
            }
        },
        {
            $lookup: {
                from: 'users',
                localField: 'recentSubscribers.user',
                foreignField: '_id',
                as: 'recentUsers'
            }
        },
        {
            $project: {
                enrollments: 0,
                __v: 0
            }
        }
    ]);

    if (!plan || plan.length === 0) {
        return next(new AppError('No plan found with that ID', 404));
    }

    // Check if plan is inactive and user is not admin
    if (!plan[0].isActive && (!req.user || req.user.role?.key === 'user')) {
        return next(new AppError('This plan is not available', 404));
    }

    res.status(200).json({
        status: 'success',
        data: {
            plan: plan[0]
        }
    });
});

// ============ UPDATE PLAN ============
/**
 * @desc    Update plan details
 * @route   PATCH /api/v1/plans/:id
 * @access  Private (Superadmin/Admin with permission)
 */
export const updatePlan = catchAsync(async (req, res, next) => {
    const { id } = req.params;
    const updateData = { ...req.body };

    // Check if plan exists
    const plan = await Plan.findById(id);
    if (!plan) {
        return next(new AppError('No plan found with that ID', 404));
    }

    // Check if user is creator or has permission
    if (plan.createdBy.toString() !== req.user._id.toString() &&
        req.user.role?.key !== 'superadmin') {
        return next(new AppError('You do not have permission to update this plan', 403));
    }

    // If updating name, check for duplicates
    if (updateData.name && updateData.name !== plan.name) {
        const existingPlan = await Plan.findOne({
            name: { $regex: new RegExp(`^${updateData.name}$`, 'i') },
            _id: { $ne: id }
        });
        if (existingPlan) {
            return next(new AppError('A plan with this name already exists', 400));
        }
    }

    // Validate included courses if updating
    if (updateData.includedCourses) {
        const courses = await Course.find({
            _id: { $in: updateData.includedCourses },
            status: 'published'
        });

        if (courses.length !== updateData.includedCourses.length) {
            return next(new AppError('One or more courses are invalid or not published', 400));
        }
    }

    // Don't allow updating certain fields
    delete updateData.createdBy;
    delete updateData.createdByRole;
    delete updateData.totalSubscribers;

    // Update plan
    const updatedPlan = await Plan.findByIdAndUpdate(
        id,
        {
            ...updateData,
            updatedBy: req.user._id,
            updatedAt: Date.now()
        },
        {
            new: true,
            runValidators: true
        }
    ).populate('includedCourses', 'title thumbnail duration level');

    // If deactivating plan, notify subscribers (optional)
    if (updateData.isActive === false && plan.isActive === true) {
        // You can add notification logic here
        // await notifyPlanDeactivated(plan._id);
    }

    res.status(200).json({
        status: 'success',
        data: {
            plan: updatedPlan
        }
    });
});

// ============ DELETE PLAN ============
/**
 * @desc    Delete a plan (soft delete or permanent)
 * @route   DELETE /api/v1/plans/:id
 * @access  Private (Superadmin/Admin with permission)
 */
export const deletePlan = catchAsync(async (req, res, next) => {
    const { id } = req.params;
    const { permanent } = req.query;

    const plan = await Plan.findById(id);
    if (!plan) {
        return next(new AppError('No plan found with that ID', 404));
    }

    // Check if plan has active subscribers
    const activeSubscribers = await Enrollment.countDocuments({
        plan: id,
        status: 'active'
    });

    if (activeSubscribers > 0 && permanent !== 'true') {
        return next(new AppError(
            `Cannot delete plan with ${activeSubscribers} active subscribers. Deactivate it instead.`,
            400
        ));
    }

    // Permanent delete (superadmin only)
    if (permanent === 'true' && req.user.role?.key === 'superadmin') {
        // Remove plan references from users
        await User.updateMany(
            { 'purchasedPlans.plan': id },
            { $pull: { purchasedPlans: { plan: id } } }
        );

        // Delete all enrollments for this plan
        await Enrollment.deleteMany({ plan: id });

        // Permanently delete plan
        await Plan.findByIdAndDelete(id);

        return res.status(204).json({
            status: 'success',
            data: null
        });
    }

    // Soft delete - just deactivate
    plan.isActive = false;
    plan.deactivatedAt = Date.now();
    plan.deactivatedBy = req.user._id;
    await plan.save();

    res.status(200).json({
        status: 'success',
        message: 'Plan deactivated successfully',
        data: {
            plan
        }
    });
});

// ============ GET PLAN STATISTICS ============
/**
 * @desc    Get detailed plan statistics
 * @route   GET /api/v1/plans/:id/stats
 * @access  Private (Admin/Superadmin)
 */
export const getPlanStats = catchAsync(async (req, res, next) => {
    const { id } = req.params;

    const stats = await Enrollment.aggregate([
        { $match: { plan: mongoose.Types.ObjectId(id) } },
        {
            $facet: {
                overview: [
                    {
                        $group: {
                            _id: null,
                            totalEnrollments: { $sum: 1 },
                            activeEnrollments: {
                                $sum: { $cond: [{ $eq: ['$status', 'active'] }, 1, 0] }
                            },
                            expiredEnrollments: {
                                $sum: { $cond: [{ $eq: ['$status', 'expired'] }, 1, 0] }
                            },
                            cancelledEnrollments: {
                                $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] }
                            },
                            totalRevenue: { $sum: '$amount' },
                            averageAmount: { $avg: '$amount' }
                        }
                    }
                ],
                monthly: [
                    {
                        $group: {
                            _id: {
                                year: { $year: '$createdAt' },
                                month: { $month: '$createdAt' }
                            },
                            count: { $sum: 1 },
                            revenue: { $sum: '$amount' }
                        }
                    },
                    { $sort: { '_id.year': -1, '_id.month': -1 } },
                    { $limit: 12 }
                ],
                recentEnrollments: [
                    { $sort: { createdAt: -1 } },
                    { $limit: 10 },
                    {
                        $lookup: {
                            from: 'users',
                            localField: 'user',
                            foreignField: '_id',
                            as: 'user'
                        }
                    },
                    { $unwind: '$user' },
                    {
                        $project: {
                            'user.password': 0,
                            'user.__v': 0
                        }
                    }
                ]
            }
        }
    ]);

    res.status(200).json({
        status: 'success',
        data: {
            stats: stats[0]
        }
    });
});

// ============ ADD COURSES TO PLAN ============
/**
 * @desc    Add courses to a plan
 * @route   POST /api/v1/plans/:id/courses
 * @access  Private (Superadmin/Admin with permission)
 */
export const addCoursesToPlan = catchAsync(async (req, res, next) => {
    const { id } = req.params;
    const { courseIds } = req.body;

    if (!courseIds || !Array.isArray(courseIds) || courseIds.length === 0) {
        return next(new AppError('Please provide an array of course IDs', 400));
    }

    const plan = await Plan.findById(id);
    if (!plan) {
        return next(new AppError('No plan found with that ID', 404));
    }

    // Validate courses
    const courses = await Course.find({
        _id: { $in: courseIds },
        status: 'published'
    });

    if (courses.length !== courseIds.length) {
        return next(new AppError('One or more courses are invalid or not published', 400));
    }

    // Add new courses to plan (avoid duplicates)
    const newCourseIds = courseIds.filter(
        courseId => !plan.includedCourses.includes(courseId)
    );

    plan.includedCourses = [...plan.includedCourses, ...newCourseIds];
    await plan.save();

    // Populate course details
    await plan.populate('includedCourses', 'title thumbnail duration level');

    res.status(200).json({
        status: 'success',
        data: {
            plan,
            addedCount: newCourseIds.length
        }
    });
});

// ============ REMOVE COURSES FROM PLAN ============
/**
 * @desc    Remove courses from a plan
 * @route   DELETE /api/v1/plans/:id/courses
 * @access  Private (Superadmin/Admin with permission)
 */
export const removeCoursesFromPlan = catchAsync(async (req, res, next) => {
    const { id } = req.params;
    const { courseIds } = req.body;

    const plan = await Plan.findById(id);
    if (!plan) {
        return next(new AppError('No plan found with that ID', 404));
    }

    plan.includedCourses = plan.includedCourses.filter(
        courseId => !courseIds.includes(courseId.toString())
    );

    await plan.save();

    res.status(200).json({
        status: 'success',
        data: {
            plan
        }
    });
});

// ============ DUPLICATE PLAN ============
/**
 * @desc    Create a copy of existing plan
 * @route   POST /api/v1/plans/:id/duplicate
 * @access  Private (Superadmin/Admin with permission)
 */
export const duplicatePlan = catchAsync(async (req, res, next) => {
    const { id } = req.params;

    const originalPlan = await Plan.findById(id);
    if (!originalPlan) {
        return next(new AppError('No plan found with that ID', 404));
    }

    // Create new plan object
    const planData = originalPlan.toObject();
    delete planData._id;
    delete planData.__v;
    delete planData.createdAt;
    delete planData.updatedAt;
    delete planData.totalSubscribers;

    planData.name = `${planData.name} (Copy)`;
    planData.isActive = false; // New copy is inactive by default
    planData.createdBy = req.user._id;
    planData.createdByRole = req.user.role?.key;
    planData.duplicatedFrom = id;

    const newPlan = await Plan.create(planData);

    res.status(201).json({
        status: 'success',
        data: {
            plan: newPlan
        }
    });
});

// ============ TOGGLE PLAN STATUS ============
/**
 * @desc    Toggle plan active status
 * @route   PATCH /api/v1/plans/:id/toggle-status
 * @access  Private (Superadmin/Admin with permission)
 */
export const togglePlanStatus = catchAsync(async (req, res, next) => {
    const { id } = req.params;

    const plan = await Plan.findById(id);
    if (!plan) {
        return next(new AppError('No plan found with that ID', 404));
    }

    plan.isActive = !plan.isActive;
    plan.updatedBy = req.user._id;
    plan.updatedAt = Date.now();

    if (!plan.isActive) {
        plan.deactivatedAt = Date.now();
        plan.deactivatedBy = req.user._id;
    }

    await plan.save();

    res.status(200).json({
        status: 'success',
        data: {
            plan
        }
    });
});

// ============ GET PLAN RECOMMENDATIONS ============
/**
 * @desc    Get plan recommendations based on user
 * @route   GET /api/v1/plans/recommendations/me
 * @access  Private
 */
export const getPlanRecommendations = catchAsync(async (req, res, next) => {
    const userId = req.user._id;

    // Get user's purchased plans
    const user = await User.findById(userId).populate('purchasedPlans.plan');

    // Get user's enrolled courses
    const enrolledCourses = await Enrollment.find({
        user: userId,
        status: 'active'
    }).populate('course');

    const enrolledCourseIds = enrolledCourses.map(e => e.course?._id).filter(Boolean);

    // Find plans that include courses user hasn't taken
    const recommendations = await Plan.aggregate([
        { $match: { isActive: true } },
        {
            $lookup: {
                from: 'courses',
                localField: 'includedCourses',
                foreignField: '_id',
                as: 'courses'
            }
        },
        {
            $addFields: {
                newCourses: {
                    $filter: {
                        input: '$courses',
                        as: 'course',
                        cond: { $not: { $in: ['$$course._id', enrolledCourseIds] } }
                    }
                }
            }
        },
        {
            $match: {
                $expr: { $gt: [{ $size: '$newCourses' }, 0] }
            }
        },
        {
            $project: {
                name: 1,
                price: 1,
                duration: 1,
                features: 1,
                isPopular: 1,
                newCoursesCount: { $size: '$newCourses' },
                newCourses: { $slice: ['$newCourses', 3] }
            }
        },
        { $sort: { isPopular: -1, price: 1 } },
        { $limit: 6 }
    ]);

    res.status(200).json({
        status: 'success',
        data: {
            recommendations
        }
    });
});

// ============ BULK UPDATE PLANS ============
/**
 * @desc    Bulk update multiple plans
 * @route   PATCH /api/v1/plans/bulk
 * @access  Private (Superadmin only)
 */
export const bulkUpdatePlans = catchAsync(async (req, res, next) => {
    const { planIds, updateData } = req.body;

    if (!planIds || !Array.isArray(planIds) || planIds.length === 0) {
        return next(new AppError('Please provide an array of plan IDs', 400));
    }

    const result = await Plan.updateMany(
        { _id: { $in: planIds } },
        {
            ...updateData,
            updatedBy: req.user._id,
            updatedAt: Date.now()
        },
        { runValidators: true }
    );

    res.status(200).json({
        status: 'success',
        data: {
            matchedCount: result.matchedCount,
            modifiedCount: result.modifiedCount
        }
    });
});

// ============ GET PLAN COMPARISON ============
/**
 * @desc    Compare multiple plans
 * @route   GET /api/v1/plans/compare?ids=id1,id2,id3
 * @access  Public
 */
export const comparePlans = catchAsync(async (req, res, next) => {
    const { ids } = req.query;

    if (!ids) {
        return next(new AppError('Please provide plan IDs to compare', 400));
    }

    const planIds = ids.split(',').filter(id => mongoose.Types.ObjectId.isValid(id));

    const plans = await Plan.find({
        _id: { $in: planIds },
        isActive: true
    }).select('name price duration features maxCourses maxStudents trialDays');

    if (plans.length === 0) {
        return next(new AppError('No active plans found', 404));
    }

    // Create comparison matrix
    const comparison = {
        plans,
        columns: ['name', 'price', 'duration', 'maxCourses', 'maxStudents', 'trialDays', 'features'],
        differences: {}
    };

    // Find which features differ
    comparison.columns.forEach(column => {
        const values = plans.map(p => p[column]?.toString() || '');
        const uniqueValues = [...new Set(values)];
        comparison.differences[column] = uniqueValues.length > 1;
    });

    res.status(200).json({
        status: 'success',
        data: comparison
    });
});