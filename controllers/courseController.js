import Course from '../models/Course.js';
import Module from '../models/Module.js';
import Lesson from '../models/Lesson.js';
import Category from '../models/Category.js';
import User from '../models/User.js';
import Plan from '../models/Plan.js';
import AppError from '../utils/AppError.js';
import catchAsync from '../utils/catchAsync.js';
import mongoose from 'mongoose';

// ============ CREATE COURSE ============
export const createCourse = catchAsync(async (req, res, next) => {
  const {
    title,
    subtitle,
    description,
    shortDescription,
    category,
    level,
    language,
    price,
    discountPrice,
    currency,
    isFree,
    requirements,
    outcomes,
    tags,
    accessiblePlans
  } = req.body;

  // Check if user has permission
  if (!['superadmin', 'admin', 'manager'].includes(req.user.role?.key)) {
    return next(new AppError('You do not have permission to create courses', 403));
  }

  // Validate category
  const categoryExists = await Category.findById(category);
  if (!categoryExists) {
    return next(new AppError('Category not found', 404));
  }

  // Validate plans if provided
  if (accessiblePlans && accessiblePlans.length > 0) {
    const plans = await Plan.find({ _id: { $in: accessiblePlans }, isActive: true });
    if (plans.length !== accessiblePlans.length) {
      return next(new AppError('One or more plans are invalid or inactive', 400));
    }
  }

  // Create course
  const course = await Course.create({
    title,
    subtitle,
    description,
    shortDescription,
    category,
    level,
    courseLanguage: language,
    price: isFree ? 0 : price,
    discountPrice: isFree ? null : discountPrice,
    currency,
    isFree,
    requirements: requirements || [],
    outcomes: outcomes || [],
    tags: tags || [],
    accessiblePlans: accessiblePlans || [],
    instructor: req.user.id,
    createdBy: req.user.id,
    creatorRole: req.user.role.key,
    status: 'draft'
  });

  res.status(201).json({
    status: 'success',
    data: { course }
  });
});

// ============ GET ALL COURSES ============
export const getAllCourses = catchAsync(async (req, res, next) => {
  const {
    page = 1,
    limit = 10,
    search,
    category,
    level,
    language,
    priceMin,
    priceMax,
    isFree,
    hasCertificate,
    sort = '-createdAt',
    status = 'published',
    instructor
  } = req.query;

  // Build filter
  const filter = {};

  console.log(status, "jhgf")

  // Only show published courses to public, but admins can see all
  // const isAdmin = req.user && ['superadmin', 'admin'].includes(req.user.role?.key);

  // // Public users
  // if (!isAdmin) {
  //   filter.status = 'published';
  //   filter.isApproved = true;
  // }

  // // Admin filters
  // if (isAdmin) {
  //   if (status && status !== 'all') {
  //     filter.status = status;
  //   }
  // }


  // console.log("=================================");
  // console.log("REQ.USER:", req.user);
  // console.log("ROLE:", req.user?.role?.key);
  // console.log("STATUS PARAM:", status);
  // console.log("IS ADMIN:", isAdmin);
  // console.log("=================================");

  const isAdmin = req.user && ['superadmin', 'admin'].includes(req.user.role?.key);

  // Public users
  if (!isAdmin) {
    filter.status = 'published';
    filter.isApproved = true;
  }



  // Admin filters
  if (isAdmin && status && status !== 'all') {
    filter.status = status;
  }

  // Filter by instructor
  if (instructor) {
    filter.instructor = instructor;
  }

  // Category filter
  if (category) {
    filter.category = category;
  }

  // Level filter
  if (level) {
    filter.level = level;
  }

  // Language filter
  if (language) {
    filter.language = language;
  }

  // Price filters
  if (isFree === 'true') {
    filter.isFree = true;
  } else if (priceMin || priceMax) {
    filter.price = {};
    if (priceMin) filter.price.$gte = parseFloat(priceMin);
    if (priceMax) filter.price.$lte = parseFloat(priceMax);
  }

  // Search
  if (search) {
    filter.$text = { $search: search };
  }

  // Pagination
  const pageNum = parseInt(page);
  const limitNum = parseInt(limit);
  const skip = (pageNum - 1) * limitNum;

  // Sorting
  const sortObj = {};
  if (sort.startsWith('-')) {
    sortObj[sort.substring(1)] = -1;
  } else {
    sortObj[sort] = 1;
  }

  // Execute query
  const courses = await Course.find(filter)
    .populate('instructor', 'name email profileImage')
    .populate('category', 'name slug')
    .sort(sortObj)
    .skip(skip)
    .limit(limitNum)
    .lean();

  // Get total count
  const totalCourses = await Course.countDocuments(filter);

  res.status(200).json({
    status: 'success',
    results: courses.length,
    total: totalCourses,
    page: pageNum,
    pages: Math.ceil(totalCourses / limitNum),
    data: { courses }
  });
});

// ============ GET SINGLE COURSE ============
export const getCourse = catchAsync(async (req, res, next) => {
  const { id } = req.params;

  if (!mongoose.Types.ObjectId.isValid(id)) {
    return next(new AppError('Invalid course ID', 400));
  }

  const course = await Course.findById(id)
    .populate('instructor', 'name email profileImage bio')
    .populate('category', 'name description')
    .populate({
      path: 'modules',
      match: { isPublished: true },
      options: { sort: { order: 1 } },
      populate: {
        path: 'lessons',
        match: { isPublished: true },
        options: { sort: { order: 1 } },
        select: 'title contentType duration isPreview'
      }
    })
    .populate('reviews')
    .lean();

  if (!course) {
    return next(new AppError('Course not found', 404));
  }

  // Check if course is published or user has access
  if (course.status !== 'published' &&
    req.user?.role?.key === 'user') {
    return next(new AppError('Course not available', 404));
  }

  res.status(200).json({
    status: 'success',
    data: { course }
  });
});

// ============ UPDATE COURSE ============
export const updateCourse = catchAsync(async (req, res, next) => {
  const { id } = req.params;

  const course = await Course.findById(id);
  if (!course) {
    return next(new AppError('Course not found', 404));
  }

  // Check permission
  if (course.createdBy.toString() !== req.user.id &&
    !['superadmin', 'admin'].includes(req.user.role?.key)) {
    return next(new AppError('You do not have permission to update this course', 403));
  }

  // Validate category if being updated
  if (req.body.category) {
    const categoryExists = await Category.findById(req.body.category);
    if (!categoryExists) {
      return next(new AppError('Category not found', 404));
    }
  }

  // Update course
  const updatedCourse = await Course.findByIdAndUpdate(
    id,
    {
      ...course.toObject(),   // existing data
      ...req.body,            // new data overwrite kare
      lastUpdated: Date.now()
    },
    { new: true, runValidators: true }
  ).populate('instructor', 'name email')
    .populate('category', 'name');

  res.status(200).json({
    status: 'success',
    data: { course: updatedCourse }
  });
});

// ============ DELETE COURSE ============
export const deleteCourse = catchAsync(async (req, res, next) => {
  const { id } = req.params;
  const { permanent } = req.query;

  console.log("USER:", req.user);
  console.log("ROLE:", req.user?.role?.key);
  console.log("PERMISSIONS:", req.user?.permissions);

  const course = await Course.findById(id);
  if (!course) {
    return next(new AppError('Course not found', 404));
  }

  // Check permission
  if (course.createdBy.toString() !== req.user.id &&
    !['superadmin', 'admin'].includes(req.user.role?.key)) {
    return next(new AppError('You do not have permission to delete this course', 403));
  }

  // Check if course has students
  if (course.totalStudents > 0 && permanent !== 'true') {
    return next(new AppError('Cannot delete course with enrolled students. Archive it instead.', 400));
  }

  // Permanent delete (superadmin only)
  if (permanent === 'true' && req.user.role?.key === 'superadmin') {
    // Delete all modules and lessons
    await Module.deleteMany({ course: id });
    await Lesson.deleteMany({ course: id });
    await Course.findByIdAndDelete(id);

    return res.status(204).json({
      status: 'success',
      data: null
    });
  }

  // Soft delete - archive
  course.status = 'archived';
  await course.save();

  res.status(200).json({
    status: 'success',
    message: 'Course archived successfully',
    data: { course }
  });
});

// ============ PUBLISH COURSE ============
export const publishCourse = catchAsync(async (req, res, next) => {
  const { id } = req.params;

  const course = await Course.findById(id);
  if (!course) {
    return next(new AppError('Course not found', 404));
  }

  // Check permission
  if (course.createdBy.toString() !== req.user.id &&
    !['superadmin', 'admin'].includes(req.user.role?.key)) {
    return next(new AppError('You do not have permission to publish this course', 403));
  }

  // Check if course has modules
  const modules = await Module.find({ course: id });
  if (modules.length === 0) {
    return next(new AppError('Cannot publish course without modules', 400));
  }

  // Update status
  course.status = 'published';
  course.publishedAt = Date.now();
  course.isApproved = true;
  await course.save();

  res.status(200).json({
    status: 'success',
    data: { course }
  });
});

// ============ GET MY COURSES ============
export const getMyCourses = catchAsync(async (req, res, next) => {
  const {
    page = 1,
    limit = 10,
    status
  } = req.query;

  const filter = { createdBy: req.user.id };
  if (status) filter.status = status;

  const pageNum = parseInt(page);
  const limitNum = parseInt(limit);
  const skip = (pageNum - 1) * limitNum;

  const courses = await Course.find(filter)
    .populate('category', 'name')
    .sort('-createdAt')
    .skip(skip)
    .limit(limitNum);

  const totalCourses = await Course.countDocuments(filter);

  res.status(200).json({
    status: 'success',
    results: courses.length,
    total: totalCourses,
    page: pageNum,
    pages: Math.ceil(totalCourses / limitNum),
    data: { courses }
  });
});

// ============ ADD MODULE TO COURSE ============
export const addModule = catchAsync(async (req, res, next) => {
  const { courseId } = req.params;
  const { title, description } = req.body;

  const course = await Course.findById(courseId);
  if (!course) {
    return next(new AppError('Course not found', 404));
  }

  // Check permission
  if (course.createdBy.toString() !== req.user.id &&
    !['superadmin', 'admin'].includes(req.user.role?.key)) {
    return next(new AppError('You do not have permission to modify this course', 403));
  }

  // Get module count for order
  const moduleCount = await Module.countDocuments({ course: courseId });

  // Create module
  const module = await Module.create({
    title,
    description,
    course: courseId,
    createdBy: req.user.id,
    order: moduleCount + 1
  });

  // Add module to course
  course.modules.push(module._id);
  await course.save();

  res.status(201).json({
    status: 'success',
    data: { module }
  });
});

// ============ ADD LESSON TO MODULE ============
export const addLesson = catchAsync(async (req, res, next) => {
  const { moduleId } = req.params;
  const {
    title,
    description,
    contentType,
    content,
    resources,
    duration,
    isPreview
  } = req.body;

  const module = await Module.findById(moduleId).populate('course');
  if (!module) {
    return next(new AppError('Module not found', 404));
  }

  // Check permission
  if (module.createdBy.toString() !== req.user.id &&
    !['superadmin', 'admin'].includes(req.user.role?.key)) {
    return next(new AppError('You do not have permission to modify this module', 403));
  }

  // Get lesson count for order
  const lessonCount = await Lesson.countDocuments({ module: moduleId });

  // Create lesson
  const lesson = await Lesson.create({
    title,
    description,
    module: moduleId,
    course: module.course._id,
    createdBy: req.user.id,
    contentType,
    content,
    resources: resources || [],
    duration: duration || 0,
    isPreview: isPreview || false,
    order: lessonCount + 1
  });

  // Add lesson to module
  module.lessons.push(lesson._id);
  await module.save();

  // Update course duration
  const course = await Course.findById(module.course._id);
  course.totalDuration += duration || 0;
  course.totalLessons += 1;
  await course.save();

  res.status(201).json({
    status: 'success',
    data: { lesson }
  });
});

// ============ REORDER MODULES ============
export const reorderModules = catchAsync(async (req, res, next) => {
  const { courseId } = req.params;
  const { moduleOrders } = req.body; // [{ moduleId, order }]

  const course = await Course.findById(courseId);
  if (!course) {
    return next(new AppError('Course not found', 404));
  }

  // Update each module's order
  await Promise.all(moduleOrders.map(async ({ moduleId, order }) => {
    await Module.findByIdAndUpdate(moduleId, { order });
  }));

  res.status(200).json({
    status: 'success',
    message: 'Modules reordered successfully'
  });
});

// ============ GET COURSE STATS ============
export const getCourseStats = catchAsync(async (req, res, next) => {
  const { id } = req.params;

  const stats = await Course.aggregate([
    { $match: { _id: new mongoose.Types.ObjectId(id) } },
    {
      $lookup: {
        from: 'enrollments',
        localField: '_id',
        foreignField: 'course',
        as: 'enrollments'
      }
    },
    {
      $lookup: {
        from: 'progress',
        localField: '_id',
        foreignField: 'course',
        as: 'progress'
      }
    },
    {
      $addFields: {
        totalEnrollments: { $size: '$enrollments' },
        activeEnrollments: {
          $size: {
            $filter: {
              input: '$enrollments',
              as: 'enrollment',
              cond: { $eq: ['$$enrollment.status', 'active'] }
            }
          }
        },
        completionRate: {
          $multiply: [
            {
              $divide: [
                {
                  $size: {
                    $filter: {
                      input: '$progress',
                      as: 'p',
                      cond: { $eq: ['$$p.isCompleted', true] }
                    }
                  }
                },
                { $max: [{ $size: '$progress' }, 1] }
              ]
            },
            100
          ]
        }
      }
    }
  ]);

  res.status(200).json({
    status: 'success',
    data: { stats: stats[0] || {} }
  });
});