// Set up all model associations after models are loaded
const User = require('../modules/base/models/user.model');
const Layer = require('../modules/layers/models/layer.model');
const Feature = require('../modules/layers/models/feature.model');
const Map = require('../modules/maps/models/map.model');
const MapLayer = require('../modules/maps/models/map-layer.model');
const Metadata = require('../modules/metadata/models/metadata.model');
const VectorTileConfig = require('../modules/vectortiles/models/vectortile-config.model');
const DatabaseConnection = require('../modules/databases/models/database-connection.model');

// Admin module associations
let UserProfile, ModulePermission;
try {
  UserProfile = require('../modules/admin/models/user-profile.model');
  ModulePermission = require('../modules/admin/models/module-permission.model');
} catch (error) {
  // Models may not be loaded yet
}

// User associations
User.hasMany(Layer, { foreignKey: 'ownerId', as: 'layers' });
User.hasMany(Map, { foreignKey: 'ownerId', as: 'maps' });

// Layer associations
Layer.belongsTo(User, { foreignKey: 'ownerId', as: 'owner' });
Layer.hasMany(Feature, { foreignKey: 'layerId', as: 'features' });

// Feature associations
Feature.belongsTo(Layer, { foreignKey: 'layerId', as: 'layer' });

// Map associations
Map.belongsTo(User, { foreignKey: 'ownerId', as: 'owner' });
Map.hasMany(MapLayer, { foreignKey: 'mapId', as: 'mapLayers' });

// MapLayer associations
MapLayer.belongsTo(Map, { foreignKey: 'mapId', as: 'map' });
MapLayer.belongsTo(Layer, { foreignKey: 'layerId', as: 'layer' });
Layer.hasMany(MapLayer, { foreignKey: 'layerId', as: 'mapLayers' });

// Metadata associations
Metadata.belongsTo(Layer, { foreignKey: 'layerId', as: 'layer' });
Layer.hasOne(Metadata, { foreignKey: 'layerId', as: 'layerMetadata' });

// VectorTileConfig associations
VectorTileConfig.belongsTo(Layer, { foreignKey: 'layerId', as: 'layer' });
Layer.hasOne(VectorTileConfig, { foreignKey: 'layerId', as: 'vectorTileConfig' });

// DatabaseConnection associations
DatabaseConnection.belongsTo(User, { foreignKey: 'ownerId', as: 'owner' });
User.hasMany(DatabaseConnection, { foreignKey: 'ownerId', as: 'databaseConnections' });

// Layer-DatabaseConnection associations
Layer.belongsTo(DatabaseConnection, { foreignKey: 'databaseConnectionId', as: 'databaseConnection' });
DatabaseConnection.hasMany(Layer, { foreignKey: 'databaseConnectionId', as: 'layers' });

// Admin module associations
if (UserProfile) {
  User.hasOne(UserProfile, { foreignKey: 'userId', as: 'profile' });
  UserProfile.belongsTo(User, { foreignKey: 'userId', as: 'user' });
}

if (ModulePermission) {
  User.hasMany(ModulePermission, { foreignKey: 'userId', as: 'modulePermissions' });
  ModulePermission.belongsTo(User, { foreignKey: 'userId', as: 'user' });
}

module.exports = {};

