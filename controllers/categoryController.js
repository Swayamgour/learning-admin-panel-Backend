import Category from '../models/Category.js';
import Course from '../models/Course.js';
import AppError from '../utils/AppError.js';
import catchAsync from '../utils/catchAsync.js';
import mongoose from 'mongoose';

// ============ CREATE CATEGORY ============
export const createCategory = catchAsync(async (req, res, next) => {
    const { name, description, icon, parent, order, isFeatured, metaTitle, metaDescription } = req.body;

    // Check if category with same name exists
    const existingCategory = await Category.findOne({ 
        name: { $regex: new RegExp(`^${name}$`, 'i') } 
    });
    
    if (existingCategory) {
        return next(new AppError('Category with this name already exists', 400));
    }

    // If parent is provided, check if it exists
    if (parent) {
        const parentCategory = await Category.findById(parent);
        if (!parentCategory) {
            return next(new AppError('Parent category not found', 404));
        }
    }

    const category = await Category.create({
        name,
        description,
        icon: icon || '📚',
        parent: parent || null,
        order: order || 0,
        isFeatured: isFeatured || false,
        metaTitle: metaTitle || name,
        metaDescription,
        createdBy: req.user.id
    });

    res.status(201).json({
        status: 'success',
        data: { category }
    });
});

// ============ GET ALL CATEGORIES ============
export const getAllCategories = catchAsync(async (req, res, next) => {
    const { 
        isActive, 
        isFeatured, 
        parent, 
        search,
        page = 1, 
        limit = 50 
    } = req.query;

    // Build filter
    const filter = {};
    if (isActive !== undefined) filter.isActive = isActive === 'true';
    if (isFeatured !== undefined) filter.isFeatured = isFeatured === 'true';
    if (parent === 'null') filter.parent = null;
    else if (parent) filter.parent = parent;
    
    if (search) {
        filter.$or = [
            { name: { $regex: search, $options: 'i' } },
            { description: { $regex: search, $options: 'i' } }
        ];
    }

    // Pagination
    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    // Get categories with subcategory counts
    const categories = await Category.aggregate([
        { $match: filter },
        {
            $lookup: {
                from: 'categories',
                localField: '_id',
                foreignField: 'parent',
                as: 'subcategories'
            }
        },
        {
            $lookup: {
                from: 'courses',
                localField: '_id',
                foreignField: 'category',
                as: 'courses'
            }
        },
        {
            $addFields: {
                subcategoryCount: { $size: '$subcategories' },
                courseCount: { $size: '$courses' }
            }
        },
        { $sort: { order: 1, name: 1 } },
        { $skip: skip },
        { $limit: limitNum },
        {
            $project: {
                subcategories: 0,
                courses: 0
            }
        }
    ]);

    const totalCategories = await Category.countDocuments(filter);

    res.status(200).json({
        status: 'success',
        results: categories.length,
        total: totalCategories,
        page: pageNum,
        pages: Math.ceil(totalCategories / limitNum),
        data: { categories }
    });
});

// ============ GET CATEGORY TREE ============
export const getCategoryTree = catchAsync(async (req, res, next) => {
    const categories = await Category.aggregate([
        { $match: { parent: null, isActive: true } },
        { $sort: { order: 1, name: 1 } },
        {
            $lookup: {
                from: 'categories',
                localField: '_id',
                foreignField: 'parent',
                as: 'children',
                pipeline: [
                    { $match: { isActive: true } },
                    { $sort: { order: 1, name: 1 } },
                    {
                        $lookup: {
                            from: 'categories',
                            localField: '_id',
                            foreignField: 'parent',
                            as: 'grandChildren',
                            pipeline: [
                                { $match: { isActive: true } },
                                { $sort: { order: 1, name: 1 } }
                            ]
                        }
                    }
                ]
            }
        }
    ]);

    res.status(200).json({
        status: 'success',
        data: { categories }
    });
});

// ============ GET SINGLE CATEGORY ============
export const getCategory = catchAsync(async (req, res, next) => {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
        return next(new AppError('Invalid category ID', 400));
    }

    const category = await Category.aggregate([
        { $match: { _id: mongoose.Types.ObjectId(id) } },
        {
            $lookup: {
                from: 'categories',
                localField: '_id',
                foreignField: 'parent',
                as: 'subcategories',
                pipeline: [
                    { $match: { isActive: true } },
                    { $sort: { order: 1, name: 1 } }
                ]
            }
        },
        {
            $lookup: {
                from: 'categories',
                localField: 'parent',
                foreignField: '_id',
                as: 'parentCategory'
            }
        },
        {
            $lookup: {
                from: 'courses',
                localField: '_id',
                foreignField: 'category',
                as: 'courses',
                pipeline: [
                    { $match: { status: 'published' } },
                    { $limit: 10 },
                    { $project: { title: 1, thumbnail: 1, price: 1, level: 1 } }
                ]
            }
        },
        {
            $addFields: {
                parentCategory: { $arrayElemAt: ['$parentCategory', 0] }
            }
        }
    ]);

    if (!category || category.length === 0) {
        return next(new AppError('Category not found', 404));
    }

    res.status(200).json({
        status: 'success',
        data: { category: category[0] }
    });
});

// ============ UPDATE CATEGORY ============
export const updateCategory = catchAsync(async (req, res, next) => {
    const { id } = req.params;
    const { name, description, icon, parent, order, isActive, isFeatured, metaTitle, metaDescription } = req.body;

    const category = await Category.findById(id);
    if (!category) {
        return next(new AppError('Category not found', 404));
    }

    // Check if name is being changed and if it already exists
    if (name && name !== category.name) {
        const existingCategory = await Category.findOne({ 
            name: { $regex: new RegExp(`^${name}$`, 'i') },
            _id: { $ne: id }
        });
        
        if (existingCategory) {
            return next(new AppError('Category with this name already exists', 400));
        }
    }

    // Check if trying to set parent to itself
    if (parent && parent === id) {
        return next(new AppError('Category cannot be its own parent', 400));
    }

    // If parent is provided, check if it exists
    if (parent) {
        const parentCategory = await Category.findById(parent);
        if (!parentCategory) {
            return next(new AppError('Parent category not found', 404));
        }

        // Check for circular reference
        let checkParent = parentCategory;
        while (checkParent.parent) {
            if (checkParent.parent.toString() === id) {
                return next(new AppError('Circular reference detected in category hierarchy', 400));
            }
            checkParent = await Category.findById(checkParent.parent);
            if (!checkParent) break;
        }
    }

    const updatedCategory = await Category.findByIdAndUpdate(
        id,
        {
            name,
            description,
            icon,
            parent: parent === '' ? null : parent,
            order,
            isActive,
            isFeatured,
            metaTitle,
            metaDescription,
            updatedBy: req.user.id
        },
        { new: true, runValidators: true }
    );

    res.status(200).json({
        status: 'success',
        data: { category: updatedCategory }
    });
});

// ============ DELETE CATEGORY ============
export const deleteCategory = catchAsync(async (req, res, next) => {
    const { id } = req.params;

    const category = await Category.findById(id);
    if (!category) {
        return next(new AppError('Category not found', 404));
    }

    // Check if category has subcategories
    const subcategories = await Category.countDocuments({ parent: id });
    if (subcategories > 0) {
        return next(new AppError('Cannot delete category with subcategories. Delete subcategories first.', 400));
    }

    // Check if category has courses
    const courses = await Course.countDocuments({ category: id });
    if (courses > 0) {
        return next(new AppError('Cannot delete category with associated courses', 400));
    }

    await Category.findByIdAndDelete(id);

    res.status(204).json({
        status: 'success',
        data: null
    });
});

// ============ BULK UPDATE CATEGORIES ============
export const bulkUpdateCategories = catchAsync(async (req, res, next) => {
    const { updates } = req.body; // [{ id, order, isActive, isFeatured }]

    if (!updates || !Array.isArray(updates)) {
        return next(new AppError('Please provide an array of updates', 400));
    }

    await Promise.all(updates.map(async (update) => {
        await Category.findByIdAndUpdate(update.id, {
            order: update.order,
            isActive: update.isActive,
            isFeatured: update.isFeatured,
            updatedBy: req.user.id
        });
    }));

    res.status(200).json({
        status: 'success',
        message: 'Categories updated successfully'
    });
});

// ============ GET CATEGORY STATS ============
export const getCategoryStats = catchAsync(async (req, res, next) => {
    const stats = await Category.aggregate([
        {
            $lookup: {
                from: 'courses',
                localField: '_id',
                foreignField: 'category',
                as: 'courses'
            }
        },
        {
            $addFields: {
                totalCourses: { $size: '$courses' },
                publishedCourses: {
                    $size: {
                        $filter: {
                            input: '$courses',
                            as: 'course',
                            cond: { $eq: ['$$course.status', 'published'] }
                        }
                    }
                }
            }
        },
        {
            $group: {
                _id: null,
                totalCategories: { $sum: 1 },
                activeCategories: {
                    $sum: { $cond: [{ $eq: ['$isActive', true] }, 1, 0] }
                },
                totalCourses: { $sum: '$totalCourses' },
                publishedCourses: { $sum: '$publishedCourses' }
            }
        }
    ]);

    res.status(200).json({
        status: 'success',
        data: { stats: stats[0] || {} }
    });
});