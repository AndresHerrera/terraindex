const { DataTypes } = require('sequelize');
const { sequelize } = require('../../../core/database');

const Layer = sequelize.define('Layer', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
    validate: {
      notEmpty: { msg: 'Layer name is required' }
    }
  },
  description: {
    type: DataTypes.TEXT,
    allowNull: true
  },
  type: {
    type: DataTypes.ENUM('vector', 'raster', 'wms', 'wfs', 'postgis'),
    defaultValue: 'vector'
  },
  geometryType: {
    type: DataTypes.ENUM('Point', 'LineString', 'Polygon', 'MultiPoint', 'MultiLineString', 'MultiPolygon', 'Mixed'),
    defaultValue: 'Mixed'
  },
  style: {
    type: DataTypes.JSONB,
    defaultValue: {}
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
    defaultValue: 0
  },
  bounds: {
    type: DataTypes.JSONB,
    allowNull: true
  },
  metadata: {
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
  },
  // URL for WMS/WFS layers
  serviceUrl: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'service_url',
    validate: {
      isUrl: {
        msg: 'Service URL must be a valid URL',
        args: { require_protocol: true }
      }
    }
  },
  // Layer name for WMS/WFS
  serviceLayerName: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'service_layer_name'
  },
  // File path for uploaded files (vector/raster)
  filePath: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'file_path'
  },
  // Original file name
  fileName: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'file_name'
  },
  // File type (geojson, shapefile, kml, etc.)
  fileType: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'file_type'
  },
  // Coordinate Reference System (CRS/SRS)
  crs: {
    type: DataTypes.STRING,
    allowNull: true,
    defaultValue: 'EPSG:4326'
  },
  // Database connection for PostGIS layers
  databaseConnectionId: {
    type: DataTypes.INTEGER,
    allowNull: true,
    references: {
      model: 'database_connections',
      key: 'id'
    },
    field: 'database_connection_id'
  },
  // Table name for PostGIS layers
  databaseTable: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'database_table'
  },
  // Schema name for PostGIS layers
  databaseSchema: {
    type: DataTypes.STRING,
    allowNull: true,
    defaultValue: 'public',
    field: 'database_schema'
  },
  // Geometry column name for PostGIS layers
  databaseGeometryColumn: {
    type: DataTypes.STRING,
    allowNull: true,
    field: 'database_geometry_column'
  },
  // SQL WHERE clause for filtering PostGIS data
  databaseWhere: {
    type: DataTypes.TEXT,
    allowNull: true,
    field: 'database_where'
  }
}, {
  tableName: 'layers',
  timestamps: true,
  indexes: [
    { fields: ['owner_id'] },
    { fields: ['public'] },
    { fields: ['name'] },
    { fields: ['type'] }
  ]
});

// Associations will be set up after all models are loaded

// Instance method to calculate bounds
Layer.prototype.calculateBounds = async function() {
  const Feature = require('./feature.model');
  const features = await Feature.findAll({
    where: { layerId: this.id }
  });

  if (!features || features.length === 0) {
    return null;
  }

  let minLon = Infinity, minLat = Infinity;
  let maxLon = -Infinity, maxLat = -Infinity;

  features.forEach(feature => {
    if (feature.geometry && feature.geometry.coordinates) {
      this.extractBounds(feature.geometry.coordinates, (lon, lat) => {
        minLon = Math.min(minLon, lon);
        minLat = Math.min(minLat, lat);
        maxLon = Math.max(maxLon, lon);
        maxLat = Math.max(maxLat, lat);
      });
    }
  });

  if (minLon !== Infinity) {
    this.bounds = {
      type: 'Polygon',
      coordinates: [[
        [minLon, minLat],
        [maxLon, minLat],
        [maxLon, maxLat],
        [minLon, maxLat],
        [minLon, minLat]
      ]]
    };
    await this.save();
  }
};

Layer.prototype.extractBounds = function(coords, callback) {
  if (Array.isArray(coords[0])) {
    coords.forEach(coord => this.extractBounds(coord, callback));
  } else {
    callback(coords[0], coords[1]);
  }
};

module.exports = Layer;
