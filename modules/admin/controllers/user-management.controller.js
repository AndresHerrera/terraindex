const User = require('../../base/models/user.model');
const UserProfile = require('../models/user-profile.model');
const ModulePermission = require('../models/module-permission.model');
const APIResponse = require('../../../core/utils/response');
const { ValidationError, NotFoundError } = require('../../../core/utils/errors');
const logger = require('../../../core/logger');
const { Op } = require('sequelize');

/**
 * Get all users with pagination and filters (Admin only)
 */
const getAllUsers = async (req, res) => {
  try {
    const { 
      page = 1, 
      limit = 10, 
      search, 
      role, 
      active,
      sortBy = 'createdAt',
      sortOrder = 'DESC'
    } = req.query;
    
    const skip = (page - 1) * limit;
    const where = {};

    // Search filter - optimize for better performance
    if (search && search.trim()) {
      const searchTerm = search.trim();
      // Use ILIKE for case-insensitive search (PostgreSQL optimized)
      where[Op.or] = [
        { name: { [Op.iLike]: `%${searchTerm}%` } },
        { email: { [Op.iLike]: `%${searchTerm}%` } }
      ];
    }

    // Role filter
    if (role) {
      where.role = role;
    }

    // Active filter
    if (typeof active !== 'undefined') {
      where.active = active === 'true' || active === true;
    }

    // Optimize query: separate count and data queries for better performance
    // Use distinct count to avoid loading all data for count
    const countPromise = User.count({ 
      where,
      distinct: true,
      col: 'id'
    });

    // Optimize data query: only select needed attributes, no includes for list view
    const usersPromise = User.findAll({
      where,
      limit: parseInt(limit),
      offset: skip,
      order: [[sortBy, sortOrder.toUpperCase()]],
      attributes: ['id', 'name', 'email', 'role', 'active', 'createdAt', 'updatedAt'],
      // Use raw: true for plain objects (much faster, no Sequelize instance overhead)
      raw: true,
      // Don't include profile in list view - it's only needed for individual user view
      // This significantly improves performance
    });

    // Execute both queries in parallel
    const [count, users] = await Promise.all([countPromise, usersPromise]);

    return APIResponse.paginated(res, users, {
      page: parseInt(page),
      limit: parseInt(limit),
      total: count,
      pages: Math.ceil(count / limit)
    }, 'Users retrieved successfully');
  } catch (error) {
    logger.error('Get users error:', error);
    return APIResponse.error(res, error.message, 500);
  }
};

/**
 * Get user by ID with profile and permissions
 */
const getUserById = async (req, res) => {
  try {
    // Only load includes when viewing individual user (not in list)
    const user = await User.findByPk(req.params.id, {
      attributes: ['id', 'name', 'email', 'role', 'active', 'preferences', 'createdAt', 'updatedAt'],
      include: [
        {
          model: UserProfile,
          as: 'profile',
          required: false,
          attributes: ['id', 'userId', 'phone', 'organization', 'city', 'country', 'position']
        },
        {
          model: ModulePermission,
          as: 'modulePermissions',
          required: false,
          attributes: ['id', 'moduleName', 'canRead', 'canCreate', 'canUpdate', 'canDelete', 'canManage']
        }
      ]
    });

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

/**
 * Create new user
 */
const createUser = async (req, res) => {
  try {
    const { name, email, password, role, active, preferences, profile } = req.body;

    // Validate required fields
    if (!name || !email || !password) {
      throw new ValidationError('Name, email, and password are required');
    }

    // Check if email already exists
    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) {
      throw new ValidationError('Email already exists');
    }

    // Create user
    const user = await User.create({
      name,
      email,
      password,
      role: role || 'user',
      active: active !== undefined ? active : true,
      preferences: preferences || {}
    });

    // Create profile if provided
    if (profile) {
      await UserProfile.create({
        userId: user.id,
        ...profile
      });
    }

    // Reload user with profile
    const userWithProfile = await User.findByPk(user.id, {
      include: [
        {
          model: UserProfile,
          as: 'profile',
          required: false
        }
      ]
    });

    return APIResponse.success(res, userWithProfile, 'User created successfully', 201);
  } catch (error) {
    logger.error('Create user error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

/**
 * Update user
 */
const updateUser = async (req, res) => {
  try {
    const { name, email, role, active, preferences } = req.body;
    const userId = req.params.id;

    const user = await User.findByPk(userId);
    if (!user) {
      throw new NotFoundError('User');
    }

    const isOwnAccount = req.user.id === parseInt(userId);

    // Prevent changing own role or deactivating own account
    if (isOwnAccount) {
      if (role && role !== user.role) {
        throw new ValidationError('You cannot change your own role');
      }
      if (active === false) {
        throw new ValidationError('You cannot deactivate your own account');
      }
    }

    // Check email uniqueness if changing email
    if (email) {
      if (email !== user.email) {
        const existingUser = await User.findOne({ where: { email } });
        if (existingUser) {
          throw new ValidationError('Email already exists');
        }
      }
      user.email = email;
    }

    // Update fields
    if (name) {
      user.name = name.trim();
    }
    
    // Update role (only if not own account)
    if (role && !isOwnAccount) {
      user.role = role;
    }
    
    if (typeof active === 'boolean') {
      user.active = active;
    }
    
    if (preferences) {
      user.preferences = { ...user.preferences, ...preferences };
    }

    await user.save();

    // Reload with profile
    const updatedUser = await User.findByPk(user.id, {
      include: [
        {
          model: UserProfile,
          as: 'profile',
          required: false
        }
      ]
    });

    return APIResponse.success(res, updatedUser, 'User updated successfully');
  } catch (error) {
    logger.error('Update user error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

/**
 * Delete user
 */
const deleteUser = async (req, res) => {
  try {
    const userId = req.params.id;

    // Prevent deleting own account
    if (req.user.id === parseInt(userId)) {
      throw new ValidationError('You cannot delete your own account');
    }

    const user = await User.findByPk(userId);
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

/**
 * Get user statistics
 */
const getUserStats = async (req, res) => {
  try {
    const totalUsers = await User.count();
    const activeUsers = await User.count({ where: { active: true } });
    const inactiveUsers = await User.count({ where: { active: false } });
    
    const roleStats = await User.findAll({
      attributes: [
        'role',
        [require('sequelize').fn('COUNT', require('sequelize').col('id')), 'count']
      ],
      group: ['role'],
      raw: true
    });

    const stats = {
      total: totalUsers,
      active: activeUsers,
      inactive: inactiveUsers,
      byRole: roleStats.reduce((acc, item) => {
        acc[item.role] = parseInt(item.count);
        return acc;
      }, {})
    };

    return APIResponse.success(res, stats, 'User statistics retrieved successfully');
  } catch (error) {
    logger.error('Get user stats error:', error);
    return APIResponse.error(res, error.message, 500);
  }
};

module.exports = {
  getAllUsers,
  getUserById,
  createUser,
  updateUser,
  deleteUser,
  getUserStats
};

