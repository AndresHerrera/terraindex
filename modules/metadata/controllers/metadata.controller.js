const Metadata = require('../models/metadata.model');
const Layer = require('../../layers/models/layer.model');
const { Op } = require('sequelize');
const APIResponse = require('../../../core/utils/response');
const { NotFoundError, ValidationError } = require('../../../core/utils/errors');
const logger = require('../../../core/logger');

/**
 * Genera metadatos automáticamente desde una capa
 */
const generateMetadataFromLayer = async (layer) => {
  const metadata = {
    title: layer.name,
    abstract: layer.description || '',
    keywords: layer.tags || [],
    spatialReferenceSystem: layer.crs || 'EPSG:4326',
    spatialExtent: layer.bounds || null,
    distributionFormat: layer.fileType || layer.type,
    dateCreated: layer.createdAt,
    dateModified: layer.updatedAt,
    datePublished: layer.public ? layer.updatedAt : null,
    status: layer.public ? 'published' : 'draft'
  };

  // Obtener información del propietario para contacto
  if (layer.owner) {
    metadata.contactPerson = layer.owner.name;
    metadata.contactEmail = layer.owner.email;
  }

  return metadata;
};

/**
 * Obtener todos los metadatos
 */
const getAllMetadata = async (req, res) => {
  try {
    const { page = 1, limit = 10, search, status, layerId } = req.query;
    const skip = (page - 1) * limit;

    const where = {};
    
    // Filtros
    if (search) {
      where[Op.or] = [
        { title: { [Op.iLike]: `%${search}%` } },
        { abstract: { [Op.iLike]: `%${search}%` } }
      ];
    }

    if (status) where.status = status;
    if (layerId) where.layerId = layerId;

    // Verificar permisos - solo metadatos de capas públicas o del usuario
    if (req.user.role !== 'admin') {
      const layerWhere = {
        [Op.or]: [
          { public: true },
          { ownerId: req.user.id }
        ]
      };
      
      const { count, rows: metadataList } = await Metadata.findAndCountAll({
        where,
        include: [{
          model: Layer,
          as: 'layer',
          where: layerWhere,
          attributes: ['id', 'name', 'public', 'ownerId']
        }],
        limit: parseInt(limit),
        offset: skip,
        order: [['updatedAt', 'DESC']]
      });

      return APIResponse.paginated(res, metadataList, {
        page: parseInt(page),
        limit: parseInt(limit),
        total: count,
        pages: Math.ceil(count / limit)
      }, 'Metadata retrieved successfully');
    }

    const { count, rows: metadataList } = await Metadata.findAndCountAll({
      where,
      include: [{
        model: Layer,
        as: 'layer',
        attributes: ['id', 'name', 'public', 'ownerId']
      }],
      limit: parseInt(limit),
      offset: skip,
      order: [['updatedAt', 'DESC']]
    });

    return APIResponse.paginated(res, metadataList, {
      page: parseInt(page),
      limit: parseInt(limit),
      total: count,
      pages: Math.ceil(count / limit)
    }, 'Metadata retrieved successfully');
  } catch (error) {
    logger.error('Get metadata error:', error);
    return APIResponse.error(res, error.message, 500);
  }
};

/**
 * Obtener metadatos por ID
 */
const getMetadataById = async (req, res) => {
  try {
    const metadata = await Metadata.findOne({
      where: { id: req.params.id },
      include: [{
        model: Layer,
        as: 'layer',
        include: [{
          model: require('../../base/models/user.model'),
          as: 'owner',
          attributes: ['id', 'name', 'email']
        }]
      }]
    });

    if (!metadata) {
      throw new NotFoundError('Metadata');
    }

    // Verificar permisos
    if (req.user.role !== 'admin') {
      if (!metadata.layer.public && metadata.layer.ownerId !== req.user.id) {
        throw new NotFoundError('Metadata');
      }
    }

    return APIResponse.success(res, metadata, 'Metadata retrieved successfully');
  } catch (error) {
    logger.error('Get metadata error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

/**
 * Obtener metadatos por ID de capa
 */
const getMetadataByLayerId = async (req, res) => {
  try {
    const layer = await Layer.findOne({
      where: { id: req.params.layerId },
      include: [{
        model: require('../../base/models/user.model'),
        as: 'owner',
        attributes: ['id', 'name', 'email']
      }]
    });

    if (!layer) {
      throw new NotFoundError('Layer');
    }

    // Verificar permisos
    if (req.user.role !== 'admin') {
      if (!layer.public && layer.ownerId !== req.user.id) {
        throw new NotFoundError('Layer');
      }
    }

    let metadata = await Metadata.findOne({
      where: { layerId: req.params.layerId },
      include: [{
        model: Layer,
        as: 'layer'
      }]
    });

    // Si no existe, generar automáticamente
    if (!metadata) {
      const metadataData = await generateMetadataFromLayer(layer);
      metadata = await Metadata.create({
        ...metadataData,
        layerId: layer.id
      });
      await metadata.reload({
        include: [{
          model: Layer,
          as: 'layer'
        }]
      });
    }

    return APIResponse.success(res, metadata, 'Metadata retrieved successfully');
  } catch (error) {
    logger.error('Get metadata by layer error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

/**
 * Crear metadatos para una capa
 */
const createMetadata = async (req, res) => {
  try {
    // Only admin can create metadata
    if (req.user.role !== 'admin') {
      throw new ValidationError('Solo los administradores pueden crear metadatos');
    }
    
    const layerId = req.body.layerId || req.params.layerId;
    
    if (!layerId) {
      throw new ValidationError('Layer ID is required');
    }

    // Verificar que la capa existe y tiene permisos
    const layer = await Layer.findOne({
      where: { id: layerId },
      include: [{
        model: require('../../base/models/user.model'),
        as: 'owner',
        attributes: ['id', 'name', 'email']
      }]
    });

    if (!layer) {
      throw new NotFoundError('Layer');
    }

    // Only admin can create metadata
    if (req.user.role !== 'admin') {
      throw new ValidationError('Solo los administradores pueden crear metadatos');
    }

    // Verificar si ya existe metadatos para esta capa
    const existingMetadata = await Metadata.findOne({
      where: { layerId }
    });

    if (existingMetadata) {
      throw new ValidationError('Metadata already exists for this layer. Use update instead.');
    }

    // Generar metadatos base desde la capa
    const baseMetadata = await generateMetadataFromLayer(layer);
    
    // Combinar con datos proporcionados
    const metadataData = {
      ...baseMetadata,
      ...req.body,
      layerId
    };

    // Validar campos requeridos
    if (!metadataData.title) {
      metadataData.title = layer.name;
    }

    const metadata = await Metadata.create(metadataData);
    
    await metadata.reload({
      include: [{
        model: Layer,
        as: 'layer'
      }]
    });

    return APIResponse.success(res, metadata, 'Metadata created successfully', 201);
  } catch (error) {
    logger.error('Create metadata error:', error);
    if (error.name === 'SequelizeValidationError') {
      const errors = error.errors.map(e => e.message);
      return APIResponse.error(res, 'Validation error', 400, errors);
    }
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

/**
 * Actualizar metadatos
 */
const updateMetadata = async (req, res) => {
  try {
    const metadata = await Metadata.findOne({
      where: { id: req.params.id },
      include: [{
        model: Layer,
        as: 'layer'
      }]
    });

    if (!metadata) {
      throw new NotFoundError('Metadata');
    }

    // Only admin can update metadata
    if (req.user.role !== 'admin') {
      throw new ValidationError('Solo los administradores pueden editar metadatos');
    }

    // Actualizar fecha de modificación
    const updateData = {
      ...req.body,
      dateModified: new Date()
    };

    await metadata.update(updateData);
    
    await metadata.reload({
      include: [{
        model: Layer,
        as: 'layer'
      }]
    });

    return APIResponse.success(res, metadata, 'Metadata updated successfully');
  } catch (error) {
    logger.error('Update metadata error:', error);
    if (error.name === 'SequelizeValidationError') {
      const errors = error.errors.map(e => e.message);
      return APIResponse.error(res, 'Validation error', 400, errors);
    }
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

/**
 * Eliminar metadatos
 */
const deleteMetadata = async (req, res) => {
  try {
    const metadata = await Metadata.findOne({
      where: { id: req.params.id },
      include: [{
        model: Layer,
        as: 'layer'
      }]
    });

    if (!metadata) {
      throw new NotFoundError('Metadata');
    }

    // Only admin can delete metadata
    if (req.user.role !== 'admin') {
      throw new ValidationError('Solo los administradores pueden eliminar metadatos');
    }

    await metadata.destroy();

    return APIResponse.success(res, null, 'Metadata deleted successfully');
  } catch (error) {
    logger.error('Delete metadata error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

/**
 * Generar metadatos en formato NTC 5661
 */
const getMetadataNTC5661 = async (req, res) => {
  try {
    const metadata = await Metadata.findOne({
      where: { id: req.params.id },
      include: [{
        model: Layer,
        as: 'layer'
      }]
    });

    if (!metadata) {
      throw new NotFoundError('Metadata');
    }

    // Verificar permisos
    if (req.user.role !== 'admin') {
      if (!metadata.layer.public && metadata.layer.ownerId !== req.user.id) {
        throw new NotFoundError('Metadata');
      }
    }

    const ntc5661Format = metadata.toNTC5661();

    // Configurar headers para descarga XML si se solicita
    if (req.query.format === 'xml') {
      res.setHeader('Content-Type', 'application/xml');
      res.setHeader('Content-Disposition', `attachment; filename="metadata_${metadata.id}_ntc5661.xml"`);
      
      // Convertir a XML (formato simplificado)
      const xml = convertToXML(ntc5661Format);
      return res.send(xml);
    }

    return APIResponse.success(res, ntc5661Format, 'Metadata in NTC 5661 format retrieved successfully');
  } catch (error) {
    logger.error('Get NTC 5661 metadata error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

/**
 * Regenerar metadatos desde la capa
 */
const regenerateMetadata = async (req, res) => {
  try {
    const metadata = await Metadata.findOne({
      where: { id: req.params.id },
      include: [{
        model: Layer,
        as: 'layer',
        include: [{
          model: require('../../base/models/user.model'),
          as: 'owner',
          attributes: ['id', 'name', 'email']
        }]
      }]
    });

    if (!metadata) {
      throw new NotFoundError('Metadata');
    }

    // Only admin can regenerate metadata
    if (req.user.role !== 'admin') {
      throw new ValidationError('Solo los administradores pueden regenerar metadatos');
    }

    // Recargar la capa para obtener datos actualizados
    await metadata.layer.reload();
    
    // Generar nuevos metadatos base
    const baseMetadata = await generateMetadataFromLayer(metadata.layer);
    
    // Preservar campos personalizados que no deben sobrescribirse
    const preservedFields = ['title', 'abstract', 'purpose', 'contactOrganization', 
                            'contactPerson', 'contactPosition', 'contactPhone', 
                            'contactEmail', 'contactAddress', 'lineage', 'useConstraints'];
    
    const updateData = {
      ...baseMetadata,
      dateModified: new Date()
    };

    // Preservar campos personalizados si existen
    preservedFields.forEach(field => {
      if (metadata[field] && !req.body[field]) {
        updateData[field] = metadata[field];
      }
    });

    await metadata.update(updateData);
    
    await metadata.reload({
      include: [{
        model: Layer,
        as: 'layer'
      }]
    });

    return APIResponse.success(res, metadata, 'Metadata regenerated successfully');
  } catch (error) {
    logger.error('Regenerate metadata error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

/**
 * Convertir objeto a XML (formato simplificado para NTC 5661)
 */
function convertToXML(obj, rootName = 'metadata') {
  let xml = `<?xml version="1.0" encoding="UTF-8"?>\n<${rootName}>\n`;
  
  function objToXML(o, indent = '  ') {
    let result = '';
    for (const [key, value] of Object.entries(o)) {
      if (value === null || value === undefined) continue;
      
      const xmlKey = key.replace(/([A-Z])/g, '-$1').toLowerCase();
      
      if (Array.isArray(value)) {
        value.forEach(item => {
          if (typeof item === 'object') {
            result += `${indent}<${xmlKey}>\n${objToXML(item, indent + '  ')}${indent}</${xmlKey}>\n`;
          } else {
            result += `${indent}<${xmlKey}>${escapeXML(String(item))}</${xmlKey}>\n`;
          }
        });
      } else if (typeof value === 'object' && value !== null && !(value instanceof Date)) {
        result += `${indent}<${xmlKey}>\n${objToXML(value, indent + '  ')}${indent}</${xmlKey}>\n`;
      } else {
        const val = value instanceof Date ? value.toISOString() : String(value);
        result += `${indent}<${xmlKey}>${escapeXML(val)}</${xmlKey}>\n`;
      }
    }
    return result;
  }
  
  xml += objToXML(obj);
  xml += `</${rootName}>`;
  return xml;
}

function escapeXML(str) {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

module.exports = {
  getAllMetadata,
  getMetadataById,
  getMetadataByLayerId,
  createMetadata,
  updateMetadata,
  deleteMetadata,
  getMetadataNTC5661,
  regenerateMetadata
};

