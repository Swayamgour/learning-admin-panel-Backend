import Course from '../models/Course.js';
import AppError from '../utils/AppError.js';
import catchAsync from '../utils/catchAsync.js';

// @desc    Create course (Requires permission)
// @route   POST /api/v1/courses
export const createCourse = catchAsync(async (req, res, next) => {
  const courseData = {
    ...req.body,
    createdBy: req.user.id
  };
  
  const course = await Course.create(courseData);
  
  res.status(201).json({
    status: 'success',
    data: { course }
  });
});

// @desc    Get all courses
// @route   GET /api/v1/courses
export const getAllCourses = catchAsync(async (req, res, next) => {
  const courses = await Course.find({ status: 'published' })
    .populate('createdBy', 'name email')
    .populate('quiz');
  
  res.status(200).json({
    status: 'success',
    results: courses.length,
    data: { courses }
  });
});

// @desc    Get single course
// @route   GET /api/v1/courses/:id
export const getCourse = catchAsync(async (req, res, next) => {
  const course = await Course.findById(req.params.id)
    .populate('createdBy', 'name email')
    .populate('quiz');
  
  if (!course) {
    return next(new AppError('Course not found', 404));
  }
  
  res.status(200).json({
    status: 'success',
    data: { course }
  });
});

// @desc    Update course (Requires permission)
// @route   PATCH /api/v1/courses/:id
export const updateCourse = catchAsync(async (req, res, next) => {
  const course = await Course.findById(req.params.id);
  
  if (!course) {
    return next(new AppError('Course not found', 404));
  }
  
  // Check if user is creator or has edit permission
  const hasEditPermission = await req.user.hasPermission('edit_course');
  
  if (course.createdBy.toString() !== req.user.id && !hasEditPermission) {
    return next(new AppError('You cannot edit this course', 403));
  }
  
  const updatedCourse = await Course.findByIdAndUpdate(
    req.params.id,
    { ...req.body, updatedAt: Date.now() },
    { new: true, runValidators: true }
  );
  
  res.status(200).json({
    status: 'success',
    data: { course: updatedCourse }
  });
});

// @desc    Delete course (Requires permission)
// @route   DELETE /api/v1/courses/:id
export const deleteCourse = catchAsync(async (req, res, next) => {
  const course = await Course.findById(req.params.id);
  
  if (!course) {
    return next(new AppError('Course not found', 404));
  }
  
  const hasDeletePermission = await req.user.hasPermission('delete_course');
  
  if (course.createdBy.toString() !== req.user.id && !hasDeletePermission) {
    return next(new AppError('You cannot delete this course', 403));
  }
  
  await Course.findByIdAndDelete(req.params.id);
  
  res.status(204).json({
    status: 'success',
    data: null
  });
});

// @desc    Get my created courses
// @route   GET /api/v1/courses/my/list
export const getMyCourses = catchAsync(async (req, res, next) => {
  const courses = await Course.find({ createdBy: req.user.id });
  
  res.status(200).json({
    status: 'success',
    results: courses.length,
    data: { courses }
  });
});