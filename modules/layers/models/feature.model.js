const { DataTypes } = require('sequelize');
const { sequelize } = require('../../../core/database');

const Feature = sequelize.define('Feature', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  layerId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    references: {
      model: 'layers',
      key: 'id'
    },
    onDelete: 'CASCADE'
  },
  type: {
    type: DataTypes.STRING,
    defaultValue: 'Feature',
    validate: {
      isIn: [['Feature']]
    }
  },
  geometry: {
    type: DataTypes.JSONB,
    allowNull: false,
    validate: {
      isValidGeometry(value) {
        if (!value || !value.type || !value.coordinates) {
          throw new Error('Geometry must have type and coordinates');
        }
        const validTypes = ['Point', 'LineString', 'Polygon', 'MultiPoint', 'MultiLineString', 'MultiPolygon'];
        if (!validTypes.includes(value.type)) {
          throw new Error(`Invalid geometry type: ${value.type}`);
        }
      }
    }
  },
  properties: {
    type: DataTypes.JSONB,
    defaultValue: {}
  }
}, {
  tableName: 'features',
  timestamps: true
});

module.exports = Feature;

