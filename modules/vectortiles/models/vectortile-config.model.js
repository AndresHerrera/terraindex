const { DataTypes } = require('sequelize');
const { sequelize } = require('../../../core/database');

const VectorTileConfig = sequelize.define('VectorTileConfig', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  layerId: {
    type: DataTypes.INTEGER,
    allowNull: false,
    unique: true,
    references: {
      model: 'layers',
      key: 'id'
    },
    field: 'layer_id',
    onDelete: 'CASCADE'
  },
  enabled: {
    type: DataTypes.BOOLEAN,
    defaultValue: false
  },
  // Tile generation parameters
  maxZoom: {
    type: DataTypes.INTEGER,
    defaultValue: 14,
    validate: {
      min: 0,
      max: 24
    },
    field: 'max_zoom'
  },
  minZoom: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
    validate: {
      min: 0,
      max: 24
    },
    field: 'min_zoom'
  },
  tileSize: {
    type: DataTypes.INTEGER,
    defaultValue: 512,
    validate: {
      min: 256,
      max: 2048
    },
    field: 'tile_size'
  },
  buffer: {
    type: DataTypes.INTEGER,
    defaultValue: 64,
    validate: {
      min: 0,
      max: 512
    }
  },
  tolerance: {
    type: DataTypes.DECIMAL(10, 6),
    defaultValue: 3.0,
    validate: {
      min: 0
    }
  },
  extent: {
    type: DataTypes.INTEGER,
    defaultValue: 4096
  },
  // Style configuration for tiles
  tileStyle: {
    type: DataTypes.JSONB,
    defaultValue: {
      color: '#3388ff',
      fillColor: '#3388ff',
      fillOpacity: 0.5,
      weight: 2,
      opacity: 1,
      radius: 8
    },
    field: 'tile_style'
  },
  // Public access token (optional, for public layers)
  publicToken: {
    type: DataTypes.STRING,
    allowNull: true,
    unique: true,
    field: 'public_token'
  },
  // Cache configuration
  cacheEnabled: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
    field: 'cache_enabled'
  },
  cacheMaxAge: {
    type: DataTypes.INTEGER,
    defaultValue: 3600, // 1 hour in seconds
    field: 'cache_max_age'
  }
}, {
  tableName: 'vector_tile_configs',
  timestamps: true,
  indexes: [
    { fields: ['layer_id'] },
    { fields: ['enabled'] },
    { fields: ['public_token'] }
  ]
});

// Instance method to generate tile URL
VectorTileConfig.prototype.getTileUrl = function(baseUrl) {
  const token = this.publicToken || '';
  return `${baseUrl}/api/vectortiles/tiles/${this.layerId}/{z}/{x}/{y}.json${token ? `?token=${token}` : ''}`;
};

// Instance method to get Leaflet configuration
VectorTileConfig.prototype.getLeafletConfig = function(baseUrl) {
  return {
    url: this.getTileUrl(baseUrl),
    options: {
      maxZoom: this.maxZoom,
      minZoom: this.minZoom,
      tileSize: this.tileSize,
      style: this.tileStyle
    }
  };
};

module.exports = VectorTileConfig;

