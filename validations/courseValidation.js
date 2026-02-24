import { body } from 'express-validator';

export const validateCourse = [
    body('title')
        .notEmpty().withMessage('Course title is required')
        .isLength({ max: 100 }).withMessage('Title cannot exceed 100 characters'),
    
    body('description')
        .notEmpty().withMessage('Course description is required'),
    
    body('category')
        .notEmpty().withMessage('Category is required')
        .isMongoId().withMessage('Invalid category ID'),
    
    body('level')
        .optional()
        .isIn(['beginner', 'intermediate', 'advanced', 'all-levels'])
        .withMessage('Invalid course level'),
    
    body('price')
        .notEmpty().withMessage('Price is required')
        .isFloat({ min: 0 }).withMessage('Price must be a positive number'),
    
    body('discountPrice')
        .optional()
        .isFloat({ min: 0 }).withMessage('Discount price must be a positive number')
        .custom((value, { req }) => {
            if (value && value >= req.body.price) {
                throw new Error('Discount price must be less than regular price');
            }
            return true;
        }),
    
    body('isFree')
        .optional()
        .isBoolean().withMessage('isFree must be a boolean'),
    
    body('accessiblePlans')
        .optional()
        .isArray().withMessage('Accessible plans must be an array'),
    
    body('accessiblePlans.*')
        .optional()
        .isMongoId().withMessage('Invalid plan ID'),
    
    body('requirements')
        .optional()
        .isArray().withMessage('Requirements must be an array'),
    
    body('outcomes')
        .optional()
        .isArray().withMessage('Outcomes must be an array'),
    
    body('tags')
        .optional()
        .isArray().withMessage('Tags must be an array')
];

export const validateModule = [
    body('title')
        .notEmpty().withMessage('Module title is required'),
    
    body('description')
        .optional()
        .isLength({ max: 500 }).withMessage('Description cannot exceed 500 characters')
];

export const validateLesson = [
    body('title')
        .notEmpty().withMessage('Lesson title is required'),
    
    body('contentType')
        .notEmpty().withMessage('Content type is required')
        .isIn(['video', 'article', 'quiz', 'assignment', 'presentation'])
        .withMessage('Invalid content type'),
    
    body('duration')
        .optional()
        .isFloat({ min: 0 }).withMessage('Duration must be a positive number'),
    
    body('isPreview')
        .optional()
        .isBoolean().withMessage('isPreview must be a boolean')
];