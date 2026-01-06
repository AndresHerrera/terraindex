const User = require('../../base/models/user.model');
const bcrypt = require('bcryptjs');
const APIResponse = require('../../../core/utils/response');
const { NotFoundError, ValidationError } = require('../../../core/utils/errors');
const logger = require('../../../core/logger');

/**
 * Update user password (Admin can update any user's password)
 */
const updatePassword = async (req, res) => {
  try {
    const userId = req.params.userId;
    const { newPassword, currentPassword } = req.body;

    if (!newPassword) {
      throw new ValidationError('New password is required');
    }

    if (newPassword.length < 6) {
      throw new ValidationError('Password must be at least 6 characters');
    }

    const user = await User.findByPk(userId);
    if (!user) {
      throw new NotFoundError('User');
    }

    // Check permissions: users can only update their own password, admins can update any
    if (req.user.role !== 'admin' && req.user.id !== parseInt(userId)) {
      throw new ValidationError('You can only update your own password');
    }

    // If user is updating their own password, require current password
    if (req.user.id === parseInt(userId) && req.user.role !== 'admin') {
      if (!currentPassword) {
        throw new ValidationError('Current password is required');
      }

      const isMatch = await user.comparePassword(currentPassword);
      if (!isMatch) {
        throw new ValidationError('Current password is incorrect');
      }
    }

    // Update password (will be hashed by the model hook)
    user.password = newPassword;
    await user.save();

    logger.info(`Password updated for user ${user.email} by ${req.user.email}`);

    return APIResponse.success(res, null, 'Password updated successfully');
  } catch (error) {
    logger.error('Update password error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

/**
 * Reset user password (Admin only, no current password required)
 */
const resetPassword = async (req, res) => {
  try {
    const userId = req.params.userId;
    const { newPassword } = req.body;

    if (!newPassword) {
      throw new ValidationError('New password is required');
    }

    if (newPassword.length < 6) {
      throw new ValidationError('Password must be at least 6 characters');
    }

    const user = await User.findByPk(userId);
    if (!user) {
      throw new NotFoundError('User');
    }

    // Reset password (will be hashed by the model hook)
    user.password = newPassword;
    await user.save();

    logger.info(`Password reset for user ${user.email} by admin ${req.user.email}`);

    return APIResponse.success(res, null, 'Password reset successfully');
  } catch (error) {
    logger.error('Reset password error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

module.exports = {
  updatePassword,
  resetPassword
};

