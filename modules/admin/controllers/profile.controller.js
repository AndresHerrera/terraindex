const User = require('../../base/models/user.model');
const UserProfile = require('../models/user-profile.model');
const APIResponse = require('../../../core/utils/response');
const { NotFoundError, ValidationError } = require('../../../core/utils/errors');
const logger = require('../../../core/logger');

/**
 * Get user profile
 */
const getProfile = async (req, res) => {
  try {
    const userId = req.params.userId;
    
    // Admin can access any profile, users can only access their own
    if (req.user.role !== 'admin' && req.user.id !== parseInt(userId)) {
      return APIResponse.error(res, 'Insufficient permissions', 403);
    }

    const profile = await UserProfile.findOne({ 
      where: { userId },
      include: [{
        model: User,
        as: 'user',
        attributes: ['id', 'name', 'email', 'role', 'active']
      }]
    });

    if (!profile) {
      // Return empty profile structure if not found
      const user = await User.findByPk(userId);
      if (!user) {
        throw new NotFoundError('User');
      }
      return APIResponse.success(res, {
        userId: user.id,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role,
          active: user.active
        }
      }, 'Profile retrieved successfully (empty)');
    }

    return APIResponse.success(res, profile, 'Profile retrieved successfully');
  } catch (error) {
    logger.error('Get profile error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

/**
 * Create or update user profile
 */
const upsertProfile = async (req, res) => {
  try {
    const userId = req.params.userId;
    
    // Admin can update any profile, users can only update their own
    if (req.user.role !== 'admin' && req.user.id !== parseInt(userId)) {
      return APIResponse.error(res, 'Insufficient permissions', 403);
    }

    // Verify user exists
    const user = await User.findByPk(userId);
    if (!user) {
      throw new NotFoundError('User');
    }

    const {
      phone,
      address,
      city,
      country,
      postalCode,
      organization,
      position,
      bio,
      avatar,
      timezone,
      language,
      metadata
    } = req.body;

    // Find or create profile
    const [profile, created] = await UserProfile.findOrCreate({
      where: { userId },
      defaults: {
        userId,
        phone,
        address,
        city,
        country,
        postalCode,
        organization,
        position,
        bio,
        avatar,
        timezone: timezone || 'UTC',
        language: language || 'es',
        metadata: metadata || {}
      }
    });

    // Update if exists
    if (!created) {
      if (phone !== undefined) profile.phone = phone;
      if (address !== undefined) profile.address = address;
      if (city !== undefined) profile.city = city;
      if (country !== undefined) profile.country = country;
      if (postalCode !== undefined) profile.postalCode = postalCode;
      if (organization !== undefined) profile.organization = organization;
      if (position !== undefined) profile.position = position;
      if (bio !== undefined) profile.bio = bio;
      if (avatar !== undefined) profile.avatar = avatar;
      if (timezone !== undefined) profile.timezone = timezone;
      if (language !== undefined) profile.language = language;
      if (metadata !== undefined) {
        profile.metadata = { ...profile.metadata, ...metadata };
      }

      await profile.save();
    }

    // Reload with user
    await profile.reload({
      include: [{
        model: User,
        as: 'user',
        attributes: ['id', 'name', 'email', 'role', 'active']
      }]
    });

    return APIResponse.success(
      res, 
      profile, 
      created ? 'Profile created successfully' : 'Profile updated successfully',
      created ? 201 : 200
    );
  } catch (error) {
    logger.error('Upsert profile error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

/**
 * Delete user profile
 */
const deleteProfile = async (req, res) => {
  try {
    const userId = req.params.userId;
    
    // Only admin can delete profiles
    if (req.user.role !== 'admin') {
      return APIResponse.error(res, 'Insufficient permissions', 403);
    }

    const profile = await UserProfile.findOne({ where: { userId } });
    if (!profile) {
      throw new NotFoundError('Profile');
    }

    await profile.destroy();

    return APIResponse.success(res, null, 'Profile deleted successfully');
  } catch (error) {
    logger.error('Delete profile error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

module.exports = {
  getProfile,
  upsertProfile,
  deleteProfile
};

