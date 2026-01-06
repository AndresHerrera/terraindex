const express = require('express');
const {
  updatePassword,
  resetPassword
} = require('../controllers/password.controller');
const { authenticate, authorize } = require('../../../core/middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Update password (admin or own password with current password)
router.put('/:userId', updatePassword);

// Reset password (admin only, no current password required)
router.post('/:userId/reset', authorize('admin'), resetPassword);

module.exports = router;

