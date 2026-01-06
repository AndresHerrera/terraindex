const express = require('express');
const { getAllUsers, getUserById, updateUser, deleteUser } = require('../controllers/user.controller');
const { authenticate, authorize } = require('../../../core/middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Get all users (admin only)
router.get('/', authorize('admin'), getAllUsers);

// Get user by ID
router.get('/:id', getUserById);

// Update user (admin or own profile)
router.put('/:id', async (req, res, next) => {
  if (req.user.role === 'admin' || req.user.id.toString() === req.params.id) {
    return updateUser(req, res, next);
  }
  return res.status(403).json({ error: 'Insufficient permissions' });
}, updateUser);

// Delete user (admin only)
router.delete('/:id', authorize('admin'), deleteUser);

module.exports = router;

