const express = require('express');
const {
  getUserModulePermissions,
  getAvailableModules,
  upsertModulePermission,
  deleteModulePermission,
  bulkUpdateModulePermissions
} = require('../controllers/module-permission.controller');
const { authenticate, authorize } = require('../../../core/middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Get available modules (admin only)
router.get('/modules', authorize('admin'), getAvailableModules);

// Get user module permissions (admin or own permissions)
router.get('/:userId', getUserModulePermissions);

// Bulk update module permissions (admin only)
router.put('/:userId/bulk', authorize('admin'), bulkUpdateModulePermissions);

// Create or update module permission (admin only)
router.put('/:userId/:moduleName', authorize('admin'), upsertModulePermission);

// Delete module permission (admin only)
router.delete('/:userId/:moduleName', authorize('admin'), deleteModulePermission);

module.exports = router;

