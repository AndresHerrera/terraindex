const User = require('../models/user.model');
const APIResponse = require('../../../core/utils/response');
const { NotFoundError } = require('../../../core/utils/errors');
const logger = require('../../../core/logger');

const getAllUsers = async (req, res) => {
  try {
    const { page = 1, limit = 10, search } = req.query;
    const skip = (page - 1) * limit;

    const { Op } = require('sequelize');
    const where = {};
    if (search) {
      where[Op.or] = [
        { name: { [Op.iLike]: `%${search}%` } },
        { email: { [Op.iLike]: `%${search}%` } }
      ];
    }

    const { count, rows: users } = await User.findAndCountAll({
      where,
      limit: parseInt(limit),
      offset: skip,
      order: [['createdAt', 'DESC']]
    });

    const total = count;

    return APIResponse.paginated(res, users, {
      page: parseInt(page),
      limit: parseInt(limit),
      total,
      pages: Math.ceil(total / limit)
    }, 'Users retrieved successfully');
  } catch (error) {
    logger.error('Get users error:', error);
    return APIResponse.error(res, error.message, 500);
  }
};

const getUserById = async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) {
      throw new NotFoundError('User');
    }
    return APIResponse.success(res, user, 'User retrieved successfully');
  } catch (error) {
    logger.error('Get user error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

const updateUser = async (req, res) => {
  try {
    const { name, email, role, active, preferences } = req.body;
    const userId = req.params.id;

    // Check if user exists
    const user = await User.findByPk(userId);
    if (!user) {
      throw new NotFoundError('User');
    }

    // Update fields
    if (name) user.name = name;
    if (email) user.email = email;
    if (role) user.role = role;
    if (typeof active === 'boolean') user.active = active;
    if (preferences) user.preferences = preferences;

    await user.save();

    return APIResponse.success(res, user, 'User updated successfully');
  } catch (error) {
    logger.error('Update user error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

const deleteUser = async (req, res) => {
  try {
    const user = await User.findByPk(req.params.id);
    if (!user) {
      throw new NotFoundError('User');
    }
    await user.destroy();
    return APIResponse.success(res, null, 'User deleted successfully');
  } catch (error) {
    logger.error('Delete user error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

module.exports = {
  getAllUsers,
  getUserById,
  updateUser,
  deleteUser
};

