const { DataTypes } = require('sequelize');
const { sequelize } = require('../../../core/database');

const Map = sequelize.define('Map', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: {
      notEmpty: { msg: 'Map name is required' }
    }
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  center: {
    type: DataTypes.JSONB,
    defaultValue: {
      type: 'Point',
      coordinates: [0, 0]
    }
  },
  zoom: {
    type: DataTypes.INTEGER,
    defaultValue: 2,
    validate: {
      min: 0,
      max: 20
    }
  },
  baseLayer: {
    type: DataTypes.ENUM('osm', 'satellite', 'terrain', 'none'),
    defaultValue: 'osm',
    field: 'base_layer'
  },
  bounds: {
    type: DataTypes.JSONB,
    allowNull: true
  },
  settings: {
    type: DataTypes.JSONB,
    defaultValue: {}
  },
  ownerId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'users',
      key: 'id'
    },
    field: 'owner_id'
  },
  public: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  tags: {
    type: DataTypes.ARRAY(DataTypes.STRING),
    defaultValue: []
  }
}, {
  tableName: 'maps',
  timestamps: true,
  indexes: [
    { fields: ['owner_id'] },
    { fields: ['public'] },
    { fields: ['name'] }
  ]
});

// Associations will be set up after all models are loaded

module.exports = Map;
