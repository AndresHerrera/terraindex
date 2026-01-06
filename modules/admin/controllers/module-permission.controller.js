const User = require('../../base/models/user.model');
const ModulePermission = require('../models/module-permission.model');
const APIResponse = require('../../../core/utils/response');
const { NotFoundError, ValidationError } = require('../../../core/utils/errors');
const logger = require('../../../core/logger');
const ModuleManager = require('../../../core/module-manager');

/**
 * Get all module permissions for a user
 */
const getUserModulePermissions = async (req, res) => {
  try {
    const userId = req.params.userId;
    
    // Admin can access any user's permissions, users can only access their own
    if (req.user.role !== 'admin' && req.user.id !== parseInt(userId)) {
      return APIResponse.error(res, 'Insufficient permissions', 403);
    }

    const user = await User.findByPk(userId);
    if (!user) {
      throw new NotFoundError('User');
    }

    const permissions = await ModulePermission.findAll({
      where: { userId },
      order: [['moduleName', 'ASC']]
    });

    return APIResponse.success(res, permissions, 'Module permissions retrieved successfully');
  } catch (error) {
    logger.error('Get module permissions error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

/**
 * Get available modules list
 */
const getAvailableModules = async (req, res) => {
  try {
    const fs = require('fs');
    const path = require('path');
    const modulesDir = path.join(__dirname, '../../../modules');
    
    let modules = [];
    
    if (fs.existsSync(modulesDir)) {
      const moduleDirs = fs.readdirSync(modulesDir, { withFileTypes: true })
        .filter(dirent => dirent.isDirectory())
        .map(dirent => dirent.name);
      
      // Get module details from manifest files
      modules = moduleDirs.map(moduleName => {
        const manifestPath = path.join(modulesDir, moduleName, 'manifest.json');
        let moduleInfo = {
          name: moduleName,
          version: '1.0.0',
          description: '',
          base_path: `/api/${moduleName}`
        };
        
        if (fs.existsSync(manifestPath)) {
          try {
            const manifest = require(manifestPath);
            moduleInfo = {
              name: manifest.name || moduleName,
              version: manifest.version || '1.0.0',
              description: manifest.description || '',
              base_path: manifest.base_path || `/api/${moduleName}`,
              dependencies: manifest.dependencies || []
            };
          } catch (error) {
            logger.warn(`Error reading manifest for ${moduleName}:`, error);
          }
        }
        
        return moduleInfo;
      });
    } else {
      // Fallback to known modules if directory doesn't exist
      modules = [
        { name: 'base', version: '1.0.0', description: 'Módulo base', base_path: '/api' },
        { name: 'layers', version: '1.0.0', description: 'Gestión de capas', base_path: '/api/layers' },
        { name: 'maps', version: '1.0.0', description: 'Gestión de mapas', base_path: '/api/maps' },
        { name: 'metadata', version: '1.0.0', description: 'Metadatos', base_path: '/api/metadata' },
        { name: 'vectortiles', version: '1.0.0', description: 'Vector Tiles', base_path: '/api/vectortiles' },
        { name: 'databases', version: '1.0.0', description: 'Conexiones de base de datos', base_path: '/api/databases' },
        { name: 'admin', version: '1.0.0', description: 'Administración', base_path: '/api/admin' }
      ];
    }

    return APIResponse.success(res, modules, 'Available modules retrieved successfully');
  } catch (error) {
    logger.error('Get available modules error:', error);
    return APIResponse.error(res, error.message, 500);
  }
};

/**
 * Create or update module permission for a user
 */
const upsertModulePermission = async (req, res) => {
  try {
    const userId = req.params.userId;
    const {
      moduleName,
      canRead,
      canCreate,
      canUpdate,
      canDelete,
      canManage,
      customPermissions,
      restrictions
    } = req.body;

    if (!moduleName) {
      throw new ValidationError('Module name is required');
    }

    const user = await User.findByPk(userId);
    if (!user) {
      throw new NotFoundError('User');
    }

    // Find or create permission
    const [permission, created] = await ModulePermission.findOrCreate({
      where: {
        userId,
        moduleName
      },
      defaults: {
        userId,
        moduleName,
        canRead: canRead !== undefined ? canRead : true,
        canCreate: canCreate !== undefined ? canCreate : false,
        canUpdate: canUpdate !== undefined ? canUpdate : false,
        canDelete: canDelete !== undefined ? canDelete : false,
        canManage: canManage !== undefined ? canManage : false,
        customPermissions: customPermissions || {},
        restrictions: restrictions || {}
      }
    });

    // Update if exists
    if (!created) {
      if (canRead !== undefined) permission.canRead = canRead;
      if (canCreate !== undefined) permission.canCreate = canCreate;
      if (canUpdate !== undefined) permission.canUpdate = canUpdate;
      if (canDelete !== undefined) permission.canDelete = canDelete;
      if (canManage !== undefined) permission.canManage = canManage;
      if (customPermissions !== undefined) {
        permission.customPermissions = { ...permission.customPermissions, ...customPermissions };
      }
      if (restrictions !== undefined) {
        permission.restrictions = { ...permission.restrictions, ...restrictions };
      }

      await permission.save();
    }

    return APIResponse.success(
      res,
      permission,
      created ? 'Module permission created successfully' : 'Module permission updated successfully',
      created ? 201 : 200
    );
  } catch (error) {
    logger.error('Upsert module permission error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

/**
 * Delete module permission
 */
const deleteModulePermission = async (req, res) => {
  try {
    const userId = req.params.userId;
    const moduleName = req.params.moduleName;

    const permission = await ModulePermission.findOne({
      where: {
        userId,
        moduleName
      }
    });

    if (!permission) {
      throw new NotFoundError('Module permission');
    }

    await permission.destroy();

    return APIResponse.success(res, null, 'Module permission deleted successfully');
  } catch (error) {
    logger.error('Delete module permission error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

/**
 * Bulk update module permissions for a user
 */
const bulkUpdateModulePermissions = async (req, res) => {
  try {
    const userId = req.params.userId;
    const { permissions } = req.body;

    if (!Array.isArray(permissions)) {
      throw new ValidationError('Permissions must be an array');
    }

    const user = await User.findByPk(userId);
    if (!user) {
      throw new NotFoundError('User');
    }

    const results = [];

    for (const perm of permissions) {
      const {
        moduleName,
        canRead,
        canCreate,
        canUpdate,
        canDelete,
        canManage,
        customPermissions,
        restrictions
      } = perm;

      if (!moduleName) {
        continue;
      }

      const [permission, created] = await ModulePermission.findOrCreate({
        where: {
          userId,
          moduleName
        },
        defaults: {
          userId,
          moduleName,
          canRead: canRead !== undefined ? canRead : true,
          canCreate: canCreate !== undefined ? canCreate : false,
          canUpdate: canUpdate !== undefined ? canUpdate : false,
          canDelete: canDelete !== undefined ? canDelete : false,
          canManage: canManage !== undefined ? canManage : false,
          customPermissions: customPermissions || {},
          restrictions: restrictions || {}
        }
      });

      if (!created) {
        if (canRead !== undefined) permission.canRead = canRead;
        if (canCreate !== undefined) permission.canCreate = canCreate;
        if (canUpdate !== undefined) permission.canUpdate = canUpdate;
        if (canDelete !== undefined) permission.canDelete = canDelete;
        if (canManage !== undefined) permission.canManage = canManage;
        if (customPermissions !== undefined) {
          permission.customPermissions = { ...permission.customPermissions, ...customPermissions };
        }
        if (restrictions !== undefined) {
          permission.restrictions = { ...permission.restrictions, ...restrictions };
        }
        await permission.save();
      }

      results.push(permission);
    }

    return APIResponse.success(res, results, 'Module permissions updated successfully');
  } catch (error) {
    logger.error('Bulk update module permissions error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

module.exports = {
  getUserModulePermissions,
  getAvailableModules,
  upsertModulePermission,
  deleteModulePermission,
  bulkUpdateModulePermissions
};

