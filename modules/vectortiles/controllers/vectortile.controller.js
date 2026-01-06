const VectorTileConfig = require('../models/vectortile-config.model');
const Layer = require('../../layers/models/layer.model');
const Feature = require('../../layers/models/feature.model');
const APIResponse = require('../../../core/utils/response');
const { NotFoundError, ValidationError } = require('../../../core/utils/errors');
const logger = require('../../../core/logger');
const geojsonvt = require('geojson-vt');
const crypto = require('crypto');
const path = require('path');
const fs = require('fs');

// Cache for tile indexes
const tileIndexCache = new Map();

/**
 * Get or create vector tile configuration for a layer
 */
const getConfig = async (req, res) => {
  try {
    const layerId = req.params.layerId;
    
    // Verify layer exists and user has access
    const layer = await Layer.findOne({
      where: { id: layerId }
    });

    if (!layer) {
      throw new NotFoundError('Layer');
    }

    // Check permissions
    if (req.user.role !== 'admin' && layer.ownerId !== req.user.id) {
      throw new ValidationError('You do not have permission to access this layer');
    }

    let config = await VectorTileConfig.findOne({
      where: { layerId }
    });

    if (!config) {
      // Create default configuration
      config = await VectorTileConfig.create({
        layerId,
        enabled: false
      });
    }

    return APIResponse.success(res, config, 'Vector tile configuration retrieved successfully');
  } catch (error) {
    logger.error('Get vector tile config error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

/**
 * Update vector tile configuration
 */
const updateConfig = async (req, res) => {
  try {
    const layerId = req.params.layerId;
    
    // Verify layer exists and user has access
    const layer = await Layer.findOne({
      where: { id: layerId }
    });

    if (!layer) {
      throw new NotFoundError('Layer');
    }

    // Check permissions
    if (req.user.role !== 'admin' && layer.ownerId !== req.user.id) {
      throw new ValidationError('You do not have permission to update this layer');
    }

    let config = await VectorTileConfig.findOne({
      where: { layerId }
    });

    const updateData = { ...req.body };

    // Generate public token if enabled and public
    if (updateData.enabled && layer.public && !config?.publicToken) {
      updateData.publicToken = crypto.randomBytes(16).toString('hex');
    }

    if (config) {
      await config.update(updateData);
    } else {
      config = await VectorTileConfig.create({
        layerId,
        ...updateData
      });
    }

    // Clear cache when config changes
    tileIndexCache.delete(layerId);

    await config.reload();
    return APIResponse.success(res, config, 'Vector tile configuration updated successfully');
  } catch (error) {
    logger.error('Update vector tile config error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

/**
 * Get tile index for a layer (cached)
 */
const getTileIndex = async (layerId, config) => {
  if (!config) return null;
  
  const cacheKey = `${layerId}_${config.maxZoom}_${config.tolerance}`;
  
  if (tileIndexCache.has(cacheKey)) {
    return tileIndexCache.get(cacheKey);
  }

  // Load layer features
  const layer = await Layer.findOne({
    where: { id: layerId },
    include: [{
      model: Feature,
      as: 'features'
    }]
  });

  if (!layer) {
    throw new NotFoundError('Layer');
  }

  // Convert features to GeoJSON
  let features = [];
  if (layer.features && layer.features.length > 0) {
    features = layer.features.map(f => ({
      type: 'Feature',
      geometry: f.geometry,
      properties: f.properties || {}
    }));
  } else if (layer.filePath && (layer.fileType === '.geojson' || layer.fileType === '.json')) {
    // Try to load from file
    try {
      const filePath = path.join(__dirname, '..', '..', '..', layer.filePath.replace(/^\//, ''));
      if (fs.existsSync(filePath)) {
        const fileContent = fs.readFileSync(filePath, 'utf8');
        const geoJsonData = JSON.parse(fileContent);
        
        if (geoJsonData.type === 'FeatureCollection' && geoJsonData.features) {
          features = geoJsonData.features;
        } else if (geoJsonData.type === 'Feature') {
          features = [geoJsonData];
        }
      }
    } catch (error) {
      logger.error('Error loading GeoJSON from file:', error);
    }
  }

  if (features.length === 0) {
    return null;
  }

  const geoJson = {
    type: 'FeatureCollection',
    features: features
  };

  // Create tile index
  const tileIndex = geojsonvt(geoJson, {
    maxZoom: config.maxZoom,
    tolerance: parseFloat(config.tolerance),
    extent: config.extent,
    buffer: config.buffer,
    indexMaxZoom: config.maxZoom,
    indexMaxPoints: 100000
  });

  // Cache the index
  tileIndexCache.set(cacheKey, tileIndex);
  
  return tileIndex;
};

/**
 * Serve vector tile as GeoJSON (simplified for Leaflet compatibility)
 */
const serveTile = async (req, res) => {
  try {
    const { layerId, z, x, y } = req.params;
    const token = req.query.token;

    // Get configuration
    const config = await VectorTileConfig.findOne({
      where: { layerId },
      include: [{
        model: Layer,
        as: 'layer'
      }]
    });

    if (!config || !config.enabled) {
      return res.status(404).json({ error: 'Vector tiles not enabled for this layer' });
    }

    // Check access
    const layer = config.layer;
    if (!layer.public) {
      // Require authentication for private layers
      if (!req.user) {
        // Check token if provided
        if (!token || token !== config.publicToken) {
          return res.status(401).json({ error: 'Unauthorized' });
        }
      } else {
        // Check user permissions
        if (req.user.role !== 'admin' && layer.ownerId !== req.user.id) {
          return res.status(403).json({ error: 'Forbidden' });
        }
      }
    } else if (token && token !== config.publicToken) {
      // Invalid token for public layer
      return res.status(401).json({ error: 'Invalid token' });
    }

    // Get tile index
    const tileIndex = await getTileIndex(layerId, config);
    
    if (!tileIndex) {
      return res.status(404).json({ error: 'No features found for this layer' });
    }

    // Get tile
    const zNum = parseInt(z);
    const xNum = parseInt(x);
    const yNum = parseInt(y);

    const tile = tileIndex.getTile(zNum, xNum, yNum);

    if (!tile || !tile.features || tile.features.length === 0) {
      // Return empty GeoJSON
      return res.json({
        type: 'FeatureCollection',
        features: []
      });
    }

    // Convert to GeoJSON format
    // geojson-vt returns coordinates in tile space (0-4096), need to convert to lat/lng
    const extent = config.extent || 4096;
    
    // Helper to convert tile coordinates to lat/lng
    const tileToLngLat = (x, y, z, tileX, tileY) => {
      // Convert from tile-relative coordinates (0-4096) to world coordinates
      const worldX = (tileX + x / extent) / Math.pow(2, z);
      const worldY = (tileY + y / extent) / Math.pow(2, z);
      
      // Convert to lat/lng
      const lng = worldX * 360 - 180;
      const latRad = Math.atan(Math.sinh(Math.PI * (1 - 2 * worldY)));
      const lat = latRad * 180 / Math.PI;
      
      return [lng, lat];
    };
    
    // Helper to convert coordinate array
    const convertCoords = (coords, isPoint = false) => {
      if (isPoint) {
        return tileToLngLat(coords[0], coords[1], zNum, xNum, yNum);
      }
      if (Array.isArray(coords[0]) && !Array.isArray(coords[0][0])) {
        // Array of [x, y] pairs
        return coords.map(c => tileToLngLat(c[0], c[1], zNum, xNum, yNum));
      }
      if (Array.isArray(coords[0][0])) {
        // Nested array (polygon rings)
        return coords.map(ring => ring.map(c => tileToLngLat(c[0], c[1], zNum, xNum, yNum)));
      }
      return coords;
    };
    
    const features = tile.features.map(f => {
      let geometry;
      
      if (f.type === 1) {
        // Point - coordinates are [x, y] in tile space
        geometry = {
          type: 'Point',
          coordinates: convertCoords(f.geometry, true)
        };
      } else if (f.type === 2) {
        // LineString - coordinates are array of [x, y]
        geometry = {
          type: 'LineString',
          coordinates: convertCoords(f.geometry)
        };
      } else if (f.type === 3) {
        // Polygon - coordinates are array of rings, each ring is array of [x, y]
        geometry = {
          type: 'Polygon',
          coordinates: f.geometry.map(ring => convertCoords(ring))
        };
      } else {
        // Unknown, try to infer
        const coords = Array.isArray(f.geometry[0]) ? f.geometry[0] : f.geometry;
        geometry = {
          type: 'Point',
          coordinates: convertCoords(coords, true)
        };
      }
      
      return {
        type: 'Feature',
        geometry: geometry,
        properties: f.tags || {}
      };
    });
    
    const geoJson = {
      type: 'FeatureCollection',
      features: features
    };

    // Set headers
    res.setHeader('Content-Type', 'application/json');
    
    if (config.cacheEnabled) {
      res.setHeader('Cache-Control', `public, max-age=${config.cacheMaxAge}`);
    }

    return res.json(geoJson);
  } catch (error) {
    logger.error('Serve tile error:', error);
    return res.status(500).json({ error: 'Error generating tile' });
  }
};

/**
 * Get tile JSON (for Mapbox/Leaflet compatibility)
 */
const getTileJson = async (req, res) => {
  try {
    const layerId = req.params.layerId;
    const token = req.query.token;

    const config = await VectorTileConfig.findOne({
      where: { layerId },
      include: [{
        model: Layer,
        as: 'layer'
      }]
    });

    if (!config || !config.enabled) {
      throw new NotFoundError('Vector tile configuration');
    }

    const layer = config.layer;
    
    // Check access
    if (!layer.public) {
      if (!req.user) {
        if (!token || token !== config.publicToken) {
          throw new ValidationError('Unauthorized');
        }
      } else {
        if (req.user.role !== 'admin' && layer.ownerId !== req.user.id) {
          throw new ValidationError('Forbidden');
        }
      }
    }

    const baseUrl = `${req.protocol}://${req.get('host')}`;
    const tileUrl = `${baseUrl}/api/vectortiles/tiles/${layerId}/{z}/{x}/{y}.json${token ? `?token=${token}` : ''}`;

    const bounds = layer.bounds && layer.bounds.coordinates ? [
      layer.bounds.coordinates[0][0][0],
      layer.bounds.coordinates[0][0][1],
      layer.bounds.coordinates[0][2][0],
      layer.bounds.coordinates[0][2][1]
    ] : [-180, -85, 180, 85];

    const center = layer.bounds && layer.bounds.coordinates ? [
      (layer.bounds.coordinates[0][0][0] + layer.bounds.coordinates[0][2][0]) / 2,
      (layer.bounds.coordinates[0][0][1] + layer.bounds.coordinates[0][2][1]) / 2,
      5
    ] : [0, 0, 2];

    const styleUrl = `${baseUrl}/api/vectortiles/style/${layerId}${token ? `?token=${token}` : ''}`;
    const layerName = layer.name.replace(/[^a-zA-Z0-9_]/g, '_');
    
    const tileJson = {
      tilejson: '2.2.0',
      tiles: [tileUrl],
      minzoom: config.minZoom,
      maxzoom: config.maxZoom,
      bounds: bounds,
      center: center,
      style: styleUrl,
      vector_layers: [{
        id: layerName,
        description: layer.description || '',
        minzoom: config.minZoom,
        maxzoom: config.maxZoom,
        fields: {}
      }]
    };

    return APIResponse.success(res, tileJson, 'TileJSON retrieved successfully');
  } catch (error) {
    logger.error('Get tile JSON error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

/**
 * Clear tile cache for a layer
 */
const clearCache = async (req, res) => {
  try {
    const layerId = req.params.layerId;
    
    const layer = await Layer.findOne({
      where: { id: layerId }
    });

    if (!layer) {
      throw new NotFoundError('Layer');
    }

    // Check permissions
    if (req.user.role !== 'admin' && layer.ownerId !== req.user.id) {
      throw new ValidationError('You do not have permission to clear cache for this layer');
    }

    // Clear cache
    const keysToDelete = [];
    for (const key of tileIndexCache.keys()) {
      if (key.startsWith(`${layerId}_`)) {
        keysToDelete.push(key);
      }
    }
    keysToDelete.forEach(key => tileIndexCache.delete(key));

    return APIResponse.success(res, { cleared: keysToDelete.length }, 'Cache cleared successfully');
  } catch (error) {
    logger.error('Clear cache error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

/**
 * Get style JSON (Mapbox Style format for QGIS compatibility)
 */
const getStyle = async (req, res) => {
  try {
    const layerId = req.params.layerId;
    const token = req.query.token;

    const config = await VectorTileConfig.findOne({
      where: { layerId },
      include: [{
        model: Layer,
        as: 'layer'
      }]
    });

    if (!config || !config.enabled) {
      throw new NotFoundError('Vector tile configuration');
    }

    const layer = config.layer;
    
    // Check access
    if (!layer.public) {
      if (!req.user) {
        if (!token || token !== config.publicToken) {
          throw new ValidationError('Unauthorized');
        }
      } else {
        if (req.user.role !== 'admin' && layer.ownerId !== req.user.id) {
          throw new ValidationError('Forbidden');
        }
      }
    }

    const baseUrl = `${req.protocol}://${req.get('host')}`;
    // Use .pbf extension for QGIS compatibility (even though we serve JSON)
    const tileUrl = `${baseUrl}/api/vectortiles/tiles/${layerId}/{z}/{x}/{y}.pbf${token ? `?token=${token}` : ''}`;
    const layerName = layer.name.replace(/[^a-zA-Z0-9_]/g, '_');
    
    // Get bounds
    const bounds = layer.bounds && layer.bounds.coordinates ? [
      layer.bounds.coordinates[0][0][0],
      layer.bounds.coordinates[0][0][1],
      layer.bounds.coordinates[0][2][0],
      layer.bounds.coordinates[0][2][1]
    ] : [-180, -85, 180, 85];

    const style = {
      version: 8,
      name: layer.name,
      metadata: {
        'oddo-gis:layer-id': layerId.toString()
      },
      center: layer.bounds && layer.bounds.coordinates ? [
        (layer.bounds.coordinates[0][0][0] + layer.bounds.coordinates[0][2][0]) / 2,
        (layer.bounds.coordinates[0][0][1] + layer.bounds.coordinates[0][2][1]) / 2
      ] : [0, 0],
      zoom: 5,
      bearing: 0,
      pitch: 0,
      sources: {
        [layerName]: {
          type: 'vector',
          tiles: [tileUrl],
          minzoom: config.minZoom,
          maxzoom: config.maxZoom,
          bounds: bounds
        }
      },
      layers: [
        {
          id: `${layerName}-fill`,
          type: 'fill',
          source: layerName,
          'source-layer': layerName,
          paint: {
            'fill-color': config.tileStyle?.fillColor || '#3388ff',
            'fill-opacity': config.tileStyle?.fillOpacity || 0.5
          },
          filter: ['==', '$type', 'Polygon']
        },
        {
          id: `${layerName}-stroke`,
          type: 'line',
          source: layerName,
          'source-layer': layerName,
          paint: {
            'line-color': config.tileStyle?.color || '#3388ff',
            'line-width': config.tileStyle?.weight || 2,
            'line-opacity': config.tileStyle?.opacity !== undefined ? config.tileStyle.opacity : 1
          },
          filter: ['in', '$type', 'LineString', 'Polygon']
        },
        {
          id: `${layerName}-circle`,
          type: 'circle',
          source: layerName,
          'source-layer': layerName,
          paint: {
            'circle-color': config.tileStyle?.fillColor || '#3388ff',
            'circle-radius': config.tileStyle?.radius || 8,
            'circle-opacity': config.tileStyle?.fillOpacity || 0.5,
            'circle-stroke-color': config.tileStyle?.color || '#3388ff',
            'circle-stroke-width': config.tileStyle?.weight || 2
          },
          filter: ['==', '$type', 'Point']
        }
      ],
      glyphs: 'https://fonts.openmaptiles.org/{fontstack}/{range}.pbf',
      sprite: 'https://openmaptiles.github.io/klokantech-basic-gl-style/sprite'
    };

    res.setHeader('Content-Type', 'application/json');
    if (config.cacheEnabled) {
      res.setHeader('Cache-Control', `public, max-age=${config.cacheMaxAge}`);
    }

    return res.json(style);
  } catch (error) {
    logger.error('Get style error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

module.exports = {
  getConfig,
  updateConfig,
  serveTile,
  getTileJson,
  getStyle,
  clearCache
};
