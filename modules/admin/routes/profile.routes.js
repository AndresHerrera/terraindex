const express = require('express');
const {
  getProfile,
  upsertProfile,
  deleteProfile
} = require('../controllers/profile.controller');
const { authenticate, authorize } = require('../../../core/middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Get user profile (admin or own profile)
router.get('/:userId', getProfile);

// Create or update profile (admin or own profile)
router.put('/:userId', upsertProfile);

// Delete profile (admin only)
router.delete('/:userId', authorize('admin'), deleteProfile);

module.exports = router;

