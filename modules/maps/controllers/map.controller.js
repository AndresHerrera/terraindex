const Map = require('../models/map.model');
const MapLayer = require('../models/map-layer.model');
const Layer = require('../../layers/models/layer.model');
const { Op } = require('sequelize');
const APIResponse = require('../../../core/utils/response');
const { NotFoundError, ValidationError } = require('../../../core/utils/errors');
const logger = require('../../../core/logger');

const getAllMaps = async (req, res) => {
  try {
    const { page = 1, limit = 10, search, public: isPublic, owner } = req.query;
    const skip = (page - 1) * limit;

    const where = {};
    
    // Public maps or user's own maps
    if (req.user.role !== 'admin') {
      where[Op.or] = [
        { public: true },
        { ownerId: req.user.id }
      ];
    }

    if (search) {
      const searchCondition = {
        [Op.or]: [
          { name: { [Op.iLike]: `%${search}%` } },
          { description: { [Op.iLike]: `%${search}%` } }
        ]
      };
      if (where[Op.or]) {
        where[Op.and] = [
          { [Op.or]: where[Op.or] },
          searchCondition
        ];
        delete where[Op.or];
      } else {
        Object.assign(where, searchCondition);
      }
    }

    if (isPublic !== undefined) where.public = isPublic === 'true';
    if (owner && req.user.role === 'admin') where.ownerId = owner;

    const { count, rows: maps } = await Map.findAndCountAll({
      where,
      include: [
        {
          model: require('../../base/models/user.model'),
          as: 'owner',
          attributes: ['id', 'name', 'email']
        },
        {
          model: MapLayer,
          as: 'mapLayers',
          include: [{
            model: Layer,
            as: 'layer',
            attributes: ['id', 'name', 'type', 'geometryType']
          }]
        }
      ],
      limit: parseInt(limit),
      offset: skip,
      order: [['createdAt', 'DESC']]
    });

    return APIResponse.paginated(res, maps, {
      page: parseInt(page),
      limit: parseInt(limit),
      total: count,
      pages: Math.ceil(count / limit)
    }, 'Maps retrieved successfully');
  } catch (error) {
    logger.error('Get maps error:', error);
    return APIResponse.error(res, error.message, 500);
  }
};

const getMapById = async (req, res) => {
  try {
    const where = { id: req.params.id };
    
    // Check permissions
    if (req.user.role !== 'admin') {
      where[Op.or] = [
        { public: true },
        { ownerId: req.user.id }
      ];
    }

    const map = await Map.findOne({
      where,
      include: [
        {
          model: require('../../base/models/user.model'),
          as: 'owner',
          attributes: ['id', 'name', 'email']
        },
        {
          model: MapLayer,
          as: 'mapLayers',
          include: [{
            model: Layer,
            as: 'layer'
          }]
        }
      ]
    });
    
    if (!map) {
      throw new NotFoundError('Map');
    }

    return APIResponse.success(res, map, 'Map retrieved successfully');
  } catch (error) {
    logger.error('Get map error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

const createMap = async (req, res) => {
  try {
    const mapData = {
      ...req.body,
      ownerId: req.user.id
    };

    // Extract layers from mapData
    const { layers, ...mapFields } = mapData;

    // Validate layers if provided
    if (layers && Array.isArray(layers)) {
      for (const mapLayer of layers) {
        const layer = await Layer.findByPk(mapLayer.layer || mapLayer.layerId);
        if (!layer) {
          throw new ValidationError(`Layer ${mapLayer.layer || mapLayer.layerId} not found`);
        }
        // Check permissions
        if (req.user.role !== 'admin' && layer.ownerId !== req.user.id && !layer.public) {
          throw new ValidationError(`No access to layer ${mapLayer.layer || mapLayer.layerId}`);
        }
      }
    }

    const map = await Map.create(mapFields);
    
    // Create map layers if provided
    if (layers && Array.isArray(layers)) {
      const mapLayerPromises = layers.map((mapLayer, index) => 
        MapLayer.create({
          mapId: map.id,
          layerId: mapLayer.layer || mapLayer.layerId,
          visible: mapLayer.visible !== undefined ? mapLayer.visible : true,
          opacity: mapLayer.opacity !== undefined ? mapLayer.opacity : 1,
          zIndex: mapLayer.zIndex !== undefined ? mapLayer.zIndex : index,
          style: mapLayer.style || {}
        })
      );
      await Promise.all(mapLayerPromises);
    }

    // Reload with associations
    await map.reload({
      include: [
        {
          model: require('../../base/models/user.model'),
          as: 'owner',
          attributes: ['id', 'name', 'email']
        },
        {
          model: MapLayer,
          as: 'mapLayers',
          include: [{
            model: Layer,
            as: 'layer',
            attributes: ['id', 'name', 'type', 'geometryType']
          }]
        }
      ]
    });

    return APIResponse.success(res, map, 'Map created successfully', 201);
  } catch (error) {
    logger.error('Create map error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    if (error.name === 'SequelizeValidationError') {
      const errors = error.errors.map(e => e.message);
      return APIResponse.error(res, 'Validation error', 400, errors);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

const updateMap = async (req, res) => {
  try {
    const where = { id: req.params.id };
    
    // Check permissions
    if (req.user.role !== 'admin') {
      where.ownerId = req.user.id;
    }

    const map = await Map.findOne({ where });
    if (!map) {
      throw new NotFoundError('Map');
    }

    // Validate layers if provided
    if (req.body.layers && Array.isArray(req.body.layers)) {
      for (const mapLayer of req.body.layers) {
        const layer = await Layer.findByPk(mapLayer.layer || mapLayer.layerId);
        if (!layer) {
          throw new ValidationError(`Layer ${mapLayer.layer || mapLayer.layerId} not found`);
        }
        // Check permissions
        if (req.user.role !== 'admin' && layer.ownerId !== req.user.id && !layer.public) {
          throw new ValidationError(`No access to layer ${mapLayer.layer || mapLayer.layerId}`);
        }
      }
    }

    // Update fields (excluding layers which are handled separately)
    const { layers, ...updateData } = req.body;
    if (updateData.ownerId && req.user.role !== 'admin') {
      delete updateData.ownerId;
    }
    if (updateData.owner) {
      updateData.ownerId = updateData.owner;
      delete updateData.owner;
    }

    await map.update(updateData);

    // Update layers if provided
    if (layers && Array.isArray(layers)) {
      // Delete existing map layers
      await MapLayer.destroy({ where: { mapId: map.id } });
      
      // Create new map layers
      const mapLayerPromises = layers.map((mapLayer, index) => 
        MapLayer.create({
          mapId: map.id,
          layerId: mapLayer.layer || mapLayer.layerId,
          visible: mapLayer.visible !== undefined ? mapLayer.visible : true,
          opacity: mapLayer.opacity !== undefined ? mapLayer.opacity : 1,
          zIndex: mapLayer.zIndex !== undefined ? mapLayer.zIndex : index,
          style: mapLayer.style || {}
        })
      );
      await Promise.all(mapLayerPromises);
    }

    // Reload with associations
    await map.reload({
      include: [
        {
          model: require('../../base/models/user.model'),
          as: 'owner',
          attributes: ['id', 'name', 'email']
        },
        {
          model: MapLayer,
          as: 'mapLayers',
          include: [{
            model: Layer,
            as: 'layer',
            attributes: ['id', 'name', 'type', 'geometryType']
          }]
        }
      ]
    });

    return APIResponse.success(res, map, 'Map updated successfully');
  } catch (error) {
    logger.error('Update map error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

const deleteMap = async (req, res) => {
  try {
    const where = { id: req.params.id };
    
    // Check permissions
    if (req.user.role !== 'admin') {
      where.ownerId = req.user.id;
    }

    const map = await Map.findOne({ where });
    if (!map) {
      throw new NotFoundError('Map');
    }

    await map.destroy();

    return APIResponse.success(res, null, 'Map deleted successfully');
  } catch (error) {
    logger.error('Delete map error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

const addLayerToMap = async (req, res) => {
  try {
    const where = { id: req.params.id };
    
    // Check permissions
    if (req.user.role !== 'admin') {
      where.ownerId = req.user.id;
    }

    const map = await Map.findOne({ where });
    if (!map) {
      throw new NotFoundError('Map');
    }

    const { layer, visible, opacity, zIndex, style } = req.body;
    
    // Validate layer exists and user has access
    const layerDoc = await Layer.findByPk(layer);
    if (!layerDoc) {
      throw new NotFoundError('Layer');
    }
    
    if (req.user.role !== 'admin' && layerDoc.ownerId !== req.user.id && !layerDoc.public) {
      throw new ValidationError('No access to this layer');
    }

    // Get current max zIndex
    const maxZIndex = await MapLayer.max('zIndex', { where: { mapId: map.id } }) || 0;

    await MapLayer.create({
      mapId: map.id,
      layerId: layer,
      visible: visible !== undefined ? visible : true,
      opacity: opacity !== undefined ? opacity : 1,
      zIndex: zIndex !== undefined ? zIndex : maxZIndex + 1,
      style: style || {}
    });

    // Reload map with associations
    await map.reload({
      include: [
        {
          model: require('../../base/models/user.model'),
          as: 'owner',
          attributes: ['id', 'name', 'email']
        },
        {
          model: MapLayer,
          as: 'mapLayers',
          include: [{
            model: Layer,
            as: 'layer',
            attributes: ['id', 'name', 'type', 'geometryType']
          }]
        }
      ]
    });

    return APIResponse.success(res, map, 'Layer added to map successfully');
  } catch (error) {
    logger.error('Add layer to map error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

const removeLayerFromMap = async (req, res) => {
  try {
    const where = { id: req.params.id };
    
    // Check permissions
    if (req.user.role !== 'admin') {
      where.ownerId = req.user.id;
    }

    const map = await Map.findOne({ where });
    if (!map) {
      throw new NotFoundError('Map');
    }

    const mapLayer = await MapLayer.findOne({
      where: {
        mapId: map.id,
        layerId: req.params.layerId
      }
    });

    if (!mapLayer) {
      throw new NotFoundError('Layer in map');
    }

    await mapLayer.destroy();

    // Reload map with associations
    await map.reload({
      include: [
        {
          model: require('../../base/models/user.model'),
          as: 'owner',
          attributes: ['id', 'name', 'email']
        },
        {
          model: MapLayer,
          as: 'mapLayers',
          include: [{
            model: Layer,
            as: 'layer',
            attributes: ['id', 'name', 'type', 'geometryType']
          }]
        }
      ]
    });

    return APIResponse.success(res, map, 'Layer removed from map successfully');
  } catch (error) {
    logger.error('Remove layer from map error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

module.exports = {
  getAllMaps,
  getMapById,
  createMap,
  updateMap,
  deleteMap,
  addLayerToMap,
  removeLayerFromMap
};
