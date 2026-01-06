const { DataTypes } = require('sequelize');
const { sequelize } = require('../../../core/database');

const ModulePermission = sequelize.define('ModulePermission', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  userId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'users',
      key: 'id'
    },
    field: 'user_id',
    onDelete: 'CASCADE'
  },
  moduleName: {
    type: DataTypes.STRING,
    allowNull: false,
    field: 'module_name',
    validate: {
      notEmpty: { msg: 'Module name is required' }
    }
  },
  canRead: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    field: 'can_read'
  },
  canCreate: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    field: 'can_create'
  },
  canUpdate: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    field: 'can_update'
  },
  canDelete: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    field: 'can_delete'
  },
  canManage: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
    field: 'can_manage'
  },
  customPermissions: {
    type: DataTypes.JSONB,
    defaultValue: {},
    allowNull: true,
    field: 'custom_permissions'
  },
  restrictions: {
    type: DataTypes.JSONB,
    defaultValue: {},
    allowNull: true
  }
}, {
  tableName: 'module_permissions',
  timestamps: true,
  indexes: [
    { fields: ['user_id'] },
    { fields: ['module_name'] },
    { 
      fields: ['user_id', 'module_name'],
      unique: true,
      name: 'unique_user_module'
    }
  ]
});

module.exports = ModulePermission;

