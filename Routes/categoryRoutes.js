import express from 'express';
import {
    createCategory,
    getAllCategories,
    getCategoryTree,
    getCategory,
    updateCategory,
    deleteCategory,
    bulkUpdateCategories,
    getCategoryStats
} from '../controllers/categoryController.js';
import { protect, restrictTo, checkPermission } from '../middleware/auth.js';

const router = express.Router();

// ============ PUBLIC ROUTES ============
router.get('/', getAllCategories);
router.get('/tree', getCategoryTree);
router.get('/stats', getCategoryStats);
router.get('/:id', getCategory);

// ============ PROTECTED ROUTES ============
router.use(protect);

// ============ ADMIN ONLY ROUTES ============
router.post('/',
    restrictTo('superadmin', 'admin'),
    checkPermission('create_category'),
    createCategory
);

router.patch('/:id',
    restrictTo('superadmin', 'admin'),
    checkPermission('edit_category'),
    updateCategory
);

router.delete('/:id',
    restrictTo('superadmin', 'admin'),
    checkPermission('delete_category'),
    deleteCategory
);

router.post('/bulk/update',
    restrictTo('superadmin', 'admin'),
    checkPermission('edit_category'),
    bulkUpdateCategories
);

export default router;