const { DataTypes } = require('sequelize');
const { sequelize } = require('../../../core/database');

const MapLayer = sequelize.define('MapLayer', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  mapId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'maps',
      key: 'id'
    },
    onDelete: 'CASCADE',
    field: 'map_id'
  },
  layerId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'layers',
      key: 'id'
    },
    onDelete: 'CASCADE',
    field: 'layer_id'
  },
  visible: {
    type: DataTypes.BOOLEAN,
    defaultValue: true
  },
  opacity: {
    type: DataTypes.DECIMAL(3, 2),
    defaultValue: 1.0,
    validate: {
      min: 0,
      max: 1
    }
  },
  zIndex: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    field: 'z_index'
  },
  style: {
    type: DataTypes.JSONB,
    defaultValue: {}
  }
}, {
  tableName: 'map_layers',
  timestamps: false
});

// Associations will be set up after all models are loaded

module.exports = MapLayer;

