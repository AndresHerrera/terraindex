const jwt = require('jsonwebtoken');
const User = require('../models/user.model');
const APIResponse = require('../../../core/utils/response');
const logger = require('../../../core/logger');

const generateToken = (userId) => {
  return jwt.sign(
    { userId },
    process.env.JWT_SECRET || 'your-secret-key',
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
};

const register = async (req, res) => {
  try {
    const { name, email, password, role } = req.body;

    // Check if user exists
    const existingUser = await User.findOne({ where: { email } });
    if (existingUser) {
      return APIResponse.error(res, 'User already exists', 400);
    }

    // Create user
    const user = await User.create({
      name,
      email,
      password,
      role: role || 'user'
    });

    const token = generateToken(user.id);

    return APIResponse.success(res, {
      user,
      token
    }, 'User registered successfully', 201);
  } catch (error) {
    logger.error('Registration error:', error);
    return APIResponse.error(res, error.message, 500);
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body;

    // Find user (password is always included in Sequelize)
    const user = await User.findOne({ where: { email } });
    if (!user) {
      return APIResponse.error(res, 'Invalid credentials', 401);
    }

    // Check password
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return APIResponse.error(res, 'Invalid credentials', 401);
    }

    // Check if user is active
    if (!user.active) {
      return APIResponse.error(res, 'User account is inactive', 401);
    }

    const token = generateToken(user.id);

    return APIResponse.success(res, {
      user: user.toJSON(),
      token
    }, 'Login successful');
  } catch (error) {
    logger.error('Login error:', error);
    return APIResponse.error(res, error.message, 500);
  }
};

const getProfile = async (req, res) => {
  try {
    const user = await User.findByPk(req.user.id);
    return APIResponse.success(res, user, 'Profile retrieved successfully');
  } catch (error) {
    logger.error('Get profile error:', error);
    return APIResponse.error(res, error.message, 500);
  }
};

module.exports = {
  register,
  login,
  getProfile
};

