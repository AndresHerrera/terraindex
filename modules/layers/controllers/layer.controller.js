const Layer = require('../models/layer.model');
const Feature = require('../models/feature.model');
const { Op } = require('sequelize');
const APIResponse = require('../../../core/utils/response');
const { NotFoundError, ValidationError } = require('../../../core/utils/errors');
const logger = require('../../../core/logger');
const path = require('path');
const fs = require('fs');

/**
 * Get raster format name from extension
 */
const getRasterFormat = (extension) => {
  const formatMap = {
    '.tif': 'GeoTIFF',
    '.tiff': 'GeoTIFF',
    '.geotiff': 'GeoTIFF',
    '.jpg': 'JPEG',
    '.jpeg': 'JPEG',
    '.jp2': 'JPEG2000',
    '.j2k': 'JPEG2000',
    '.png': 'PNG',
    '.gif': 'GIF',
    '.bmp': 'BMP',
    '.nc': 'NetCDF',
    '.hdf': 'HDF',
    '.h5': 'HDF5',
    '.img': 'ERDAS Imagine',
    '.dat': 'ENVI',
    '.bil': 'Band Interleaved by Line',
    '.bsq': 'Band Sequential',
    '.bip': 'Band Interleaved by Pixel',
    '.dem': 'Digital Elevation Model',
    '.ecw': 'ECW',
    '.ers': 'ERDAS',
    '.grd': 'GMT Grid',
    '.hdr': 'ENVI Header',
    '.vrt': 'GDAL Virtual Dataset'
  };
  
  return formatMap[extension.toLowerCase()] || 'Raster';
};

/**
 * Process raster file and extract metadata
 * Supports common GDAL formats: GeoTIFF, JPEG, PNG, etc.
 */
const processRasterFile = async (filePath, fileExtension) => {
  const stats = fs.statSync(filePath);
  const fileSize = stats.size;
  
  const rasterInfo = {
    format: getRasterFormat(fileExtension),
    fileSize: fileSize,
    fileSizeMB: (fileSize / (1024 * 1024)).toFixed(2),
    extension: fileExtension,
    processed: new Date().toISOString()
  };
  
  // Try to extract metadata from GeoTIFF using geotiff library if available
  if (fileExtension === '.tif' || fileExtension === '.tiff' || fileExtension === '.geotiff') {
    try {
      const GeoTIFF = require('geotiff');
      const arrayBuffer = fs.readFileSync(filePath);
      const tiff = await GeoTIFF.fromArrayBuffer(arrayBuffer);
      const image = await tiff.getImage();
      const bbox = image.getBoundingBox();
      // bbox format: [minX, minY, maxX, maxY] in the CRS of the image
      const [minX, minY, maxX, maxY] = bbox;
      
      // Get CRS from image
      const geoKeys = image.getGeoKeys();
      let crs = 'EPSG:4326';
      if (geoKeys && geoKeys.GeographicTypeGeoKey) {
        const epsgCode = geoKeys.GeographicTypeGeoKey;
        if (epsgCode !== 32767) { // 32767 = user-defined
          crs = `EPSG:${epsgCode}`;
        }
      } else if (geoKeys && geoKeys.ProjectedCSTypeGeoKey) {
        const epsgCode = geoKeys.ProjectedCSTypeGeoKey;
        if (epsgCode !== 32767) {
          crs = `EPSG:${epsgCode}`;
        }
      }
      
      // Get image dimensions
      const width = image.getWidth();
      const height = image.getHeight();
      const samplesPerPixel = image.getSamplesPerPixel();
      
      rasterInfo.width = width;
      rasterInfo.height = height;
      rasterInfo.bands = samplesPerPixel;
      rasterInfo.crs = crs;
      
      // Store bounds as Polygon in GeoJSON format: [lng, lat] for each coordinate
      // For EPSG:4326, minX/minY are lng/lat, but for projected CRS we may need conversion
      // For now, assume the bbox is in the CRS coordinates and store as-is
      // Leaflet will need [lat, lng] format, so we'll handle conversion in the frontend
      rasterInfo.bounds = {
        type: 'Polygon',
        coordinates: [[
          [minX, minY],  // Southwest
          [maxX, minY],  // Southeast
          [maxX, maxY],  // Northeast
          [minX, maxY],  // Northwest
          [minX, minY]   // Close polygon
        ]]
      };
      
      // Also store as simple bbox for easier access
      rasterInfo.bbox = [minX, minY, maxX, maxY];
      
      rasterInfo.pixelSize = {
        x: (maxX - minX) / width,
        y: (maxY - minY) / height
      };
      
      logger.info(`GeoTIFF metadata extracted: ${width}x${height}, CRS: ${crs}, Bounds: [${minX}, ${minY}, ${maxX}, ${maxY}]`);
    } catch (error) {
      logger.warn('Could not extract GeoTIFF metadata (geotiff library may not be available):', error.message);
      // Continue without detailed metadata
    }
  }
  
  // For other raster formats, try to get basic image info using sharp if available
  else if (['.jpg', '.jpeg', '.png', '.gif', '.bmp', '.webp'].includes(fileExtension)) {
    try {
      const sharp = require('sharp');
      const metadata = await sharp(filePath).metadata();
      
      rasterInfo.width = metadata.width;
      rasterInfo.height = metadata.height;
      rasterInfo.channels = metadata.channels;
      rasterInfo.density = metadata.density;
      rasterInfo.format = metadata.format;
      rasterInfo.hasProfile = metadata.hasProfile;
      rasterInfo.hasAlpha = metadata.hasAlpha;
      
      // Try to extract EXIF data for CRS if available
      if (metadata.exif) {
        // EXIF data might contain location info, but CRS is usually in GeoTIFF tags
        rasterInfo.hasExif = true;
      }
      
      logger.info(`Image metadata extracted: ${metadata.width}x${metadata.height}`);
    } catch (error) {
      logger.warn('Could not extract image metadata (sharp library may not be available):', error.message);
      // Continue without detailed metadata
    }
  }
  
  return rasterInfo;
};

/**
 * Process shapefile and convert to GeoJSON
 */
const processShapefile = async (files, uploadsDir) => {
  const shapefile = require('shapefile');
  
  // Find required files
  const shpFile = files.shp?.[0];
  const shxFile = files.shx?.[0];
  const dbfFile = files.dbf?.[0];
  const prjFile = files.prj?.[0];
  
  if (!shpFile || !shxFile || !dbfFile) {
    throw new ValidationError('Shapefile requiere al menos los archivos .shp, .shx y .dbf');
  }
  
  // Get base name without extension for all files
  const baseName = path.basename(shpFile.filename, path.extname(shpFile.filename));
  
  // Build paths to uploaded files
  const shpPath = path.join(uploadsDir, shpFile.filename);
  const shxPath = path.join(uploadsDir, shxFile.filename);
  const dbfPath = path.join(uploadsDir, dbfFile.filename);
  const prjPath = prjFile ? path.join(uploadsDir, prjFile.filename) : null;
  
  // Verify all required files exist
  if (!fs.existsSync(shpPath) || !fs.existsSync(shxPath) || !fs.existsSync(dbfPath)) {
    throw new ValidationError('No se encontraron todos los archivos requeridos del shapefile');
  }
  
  // Read shapefile using shapefile library
  // shapefile.open expects (shp, dbf, options) where shp can be a path or stream
  const source = await shapefile.open(shpPath, dbfPath, {
    encoding: 'utf8'
  });
  
  const features = [];
  let result;
  
  // Read all features
  while ((result = await source.read()) && !result.done) {
    if (result.value) {
      features.push(result.value);
    }
  }
  
  // Extract CRS from .prj file if available
  let crs = 'EPSG:4326';
  if (prjPath && fs.existsSync(prjPath)) {
    try {
      const prjContent = fs.readFileSync(prjPath, 'utf8');
      // Try to extract EPSG code from PRJ (simplified - could be improved)
      const epsgMatch = prjContent.match(/EPSG["\s]*["\s]*(\d+)/i);
      if (epsgMatch) {
        crs = `EPSG:${epsgMatch[1]}`;
      } else {
        // Try other common patterns
        const wktMatch = prjContent.match(/PROJCS\["([^"]+)"/i);
        if (wktMatch) {
          logger.info('Found WKT projection, defaulting to EPSG:4326');
        }
      }
    } catch (error) {
      logger.warn('Could not parse .prj file:', error);
    }
  }
  
  return {
    features,
    crs,
    baseName
  };
};

const getAllLayers = async (req, res) => {
  try {
    const { page = 1, limit = 10, search, type, public: isPublic, owner } = req.query;
    const skip = (page - 1) * limit;

    const where = {};
    
    // Public layers or user's own layers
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

    if (type) where.type = type;
    if (isPublic !== undefined) where.public = isPublic === 'true';
    if (owner && req.user.role === 'admin') where.ownerId = owner;

    const { count, rows: layers } = await Layer.findAndCountAll({
      where,
      include: [{
        model: require('../../base/models/user.model'),
        as: 'owner',
        attributes: ['id', 'name', 'email']
      }],
      limit: parseInt(limit),
      offset: skip,
      order: [['createdAt', 'DESC']]
    });

    return APIResponse.paginated(res, layers, {
      page: parseInt(page),
      limit: parseInt(limit),
      total: count,
      pages: Math.ceil(count / limit)
    }, 'Layers retrieved successfully');
  } catch (error) {
    logger.error('Get layers error:', error);
    return APIResponse.error(res, error.message, 500);
  }
};

/**
 * Load features from PostGIS database
 */
const loadFeaturesFromPostGIS = async (layer) => {
  if (layer.type !== 'postgis' || !layer.databaseConnectionId) {
    return [];
  }

  try {
    const DatabaseConnection = require('../../databases/models/database-connection.model');
    const { Pool } = require('pg');
    
    const dbConnection = await DatabaseConnection.findByPk(layer.databaseConnectionId);
    if (!dbConnection) {
      logger.warn(`Database connection ${layer.databaseConnectionId} not found for layer ${layer.id}`);
      return [];
    }

    const config = dbConnection.getConnectionConfig();
    const pool = new Pool(config);

    try {
      const schema = layer.databaseSchema || config.schema || 'public';
      const table = layer.databaseTable;
      const geomColumn = layer.databaseGeometryColumn || 'geom';
      const whereClause = layer.databaseWhere || '1=1';

      // First, get all column names from the table
      const columnsQuery = `
        SELECT column_name 
        FROM information_schema.columns 
        WHERE table_schema = $1 
          AND table_name = $2
        ORDER BY ordinal_position;
      `;
      
      const columnsResult = await pool.query(columnsQuery, [schema, table]);
      const allColumns = columnsResult.rows.map(r => r.column_name);
      const otherColumns = allColumns.filter(col => col !== geomColumn);
      
      // Build column list for properties (explicitly reference table alias)
      const propertiesColumns = otherColumns.map(col => `t."${col}"`).join(', ');
      
      // Build query to get features as GeoJSON with explicit column references
      const query = `
        SELECT 
          ST_AsGeoJSON(t."${geomColumn}")::json as geometry,
          jsonb_build_object(
            ${otherColumns.map((col, idx) => `'${col}', t."${col}"`).join(',\n            ')}
          ) as properties
        FROM ${schema}."${table}" t
        WHERE ${whereClause}
        LIMIT 10000;
      `;

      const result = await pool.query(query);
      await pool.end();

      // Convert to Feature format
      const features = result.rows.map(row => ({
        type: 'Feature',
        geometry: row.geometry,
        properties: row.properties || {}
      }));

      return features;
    } catch (error) {
      await pool.end();
      logger.error('Error loading features from PostGIS:', error);
      return [];
    }
  } catch (error) {
    logger.error('Error connecting to PostGIS database:', error);
    return [];
  }
};

const getLayerById = async (req, res) => {
  try {
    const where = { id: req.params.id };
    
    // Check permissions
    if (req.user.role !== 'admin') {
      where[Op.or] = [
        { public: true },
        { ownerId: req.user.id }
      ];
    }

    const layer = await Layer.findOne({
      where,
      include: [
        {
          model: require('../../base/models/user.model'),
          as: 'owner',
          attributes: ['id', 'name', 'email']
        },
        {
          model: Feature,
          as: 'features'
        },
        {
          model: require('../../databases/models/database-connection.model'),
          as: 'databaseConnection',
          attributes: ['id', 'name', 'host', 'database']
        }
      ]
    });
    
    if (!layer) {
      throw new NotFoundError('Layer');
    }

    // Convert layer to JSON to ensure all fields are included
    let layerData = layer.toJSON();
    
    // If layer is PostGIS type, load features from database
    if (layer.type === 'postgis') {
      const postgisFeatures = await loadFeaturesFromPostGIS(layer);
      layerData.features = postgisFeatures || [];
    }
    
    // Ensure bounds and metadata are properly included for raster layers
    if (layer.type === 'raster') {
      // Ensure bounds are included
      if (layer.bounds) {
        layerData.bounds = layer.bounds;
      }
      // Ensure metadata with rasterInfo is included
      if (layer.metadata && layer.metadata.rasterInfo) {
        layerData.metadata = layer.metadata;
      }
    }
    // If layer has a GeoJSON file but no features, try to load them
    else if (layer.filePath && (layer.fileType === '.geojson' || layer.fileType === '.json') && (!layer.features || layer.features.length === 0)) {
      try {
        const path = require('path');
        const fs = require('fs');
        const filePath = path.join(__dirname, '..', '..', '..', layer.filePath.replace(/^\//, ''));
        
        if (fs.existsSync(filePath)) {
          const fileContent = fs.readFileSync(filePath, 'utf8');
          const geoJsonData = JSON.parse(fileContent);
          
          let extractedFeatures = [];
          if (geoJsonData.type === 'FeatureCollection' && geoJsonData.features) {
            extractedFeatures = geoJsonData.features;
          } else if (geoJsonData.type === 'Feature') {
            extractedFeatures = [geoJsonData];
          }
          
          // Create features from file
          if (extractedFeatures.length > 0) {
            const featurePromises = extractedFeatures.map(feature => 
              Feature.create({
                ...feature,
                layerId: layer.id,
                type: 'Feature'
              })
            );
            await Promise.all(featurePromises);
            
            // Recalculate bounds
            await layer.calculateBounds();
            
            // Reload layer with new features
            await layer.reload({
              include: [
                {
                  model: require('../../base/models/user.model'),
                  as: 'owner',
                  attributes: ['id', 'name', 'email']
                },
                {
                  model: Feature,
                  as: 'features'
                }
              ]
            });
          }
        }
      } catch (error) {
        logger.warn('Could not load features from GeoJSON file:', error.message);
        // Continue without features - don't fail the request
      }
    }

    return APIResponse.success(res, layerData, 'Layer retrieved successfully');
  } catch (error) {
    logger.error('Get layer error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

const createLayer = async (req, res) => {
  try {
    // Only admin can create layers
    if (req.user.role !== 'admin') {
      throw new ValidationError('Solo los administradores pueden crear capas');
    }
    
    const layerData = {
      ...req.body,
      ownerId: req.user.id
    };

    // Handle file upload for vector/raster types
    const uploadsDir = path.join(__dirname, '..', '..', '..', 'uploads', 'layers');
    
    // Check if shapefile was uploaded (multiple files)
    if (req.files && (req.files.shp || req.files.shx || req.files.dbf)) {
      if (layerData.type !== 'vector') {
        layerData.type = 'vector';
      }
      
      try {
        const shapefileData = await processShapefile(req.files, uploadsDir);
        layerData.features = shapefileData.features;
        layerData.crs = shapefileData.crs;
        layerData.fileType = '.shp';
        layerData.fileName = `${shapefileData.baseName}.shp`;
        layerData.filePath = `/uploads/layers/${req.files.shp[0].filename}`;
        
        // Auto-detect geometry type
        if (layerData.features && layerData.features.length > 0 && !layerData.geometryType) {
          const geometryTypes = new Set(layerData.features.map(f => f.geometry?.type).filter(Boolean));
          if (geometryTypes.size === 1) {
            layerData.geometryType = Array.from(geometryTypes)[0];
          } else {
            layerData.geometryType = 'Mixed';
          }
        }
      } catch (error) {
        logger.error('Error processing shapefile:', error);
        throw new ValidationError('Error al procesar el shapefile: ' + error.message);
      }
    } else if (req.file && (layerData.type === 'vector' || layerData.type === 'raster')) {
      layerData.filePath = `/uploads/layers/${req.file.filename}`;
      layerData.fileName = req.file.originalname;
      layerData.fileType = path.extname(req.file.originalname).toLowerCase();
      
      // Process raster files
      if (layerData.type === 'raster') {
        try {
          const filePath = path.join(uploadsDir, req.file.filename);
          const rasterInfo = await processRasterFile(filePath, layerData.fileType);
          
          // Store raster metadata
          if (!layerData.metadata) {
            layerData.metadata = {};
          }
          layerData.metadata.rasterInfo = rasterInfo;
          
          // Set CRS from raster if available
          if (rasterInfo.crs && !layerData.crs) {
            layerData.crs = rasterInfo.crs;
          }
          
          // Set bounds from raster if available
          if (rasterInfo.bounds) {
            layerData.bounds = rasterInfo.bounds;
          }
          
          logger.info(`Raster file processed: ${req.file.originalname}`, rasterInfo);
        } catch (error) {
          logger.warn('Could not extract raster metadata, continuing with basic info:', error.message);
          // Continue without metadata - file is still uploaded
        }
      }
      // Process GeoJSON files to extract features
      else if (layerData.fileType === '.geojson' || layerData.fileType === '.json') {
        try {
          const filePath = path.join(uploadsDir, req.file.filename);
          const fileContent = fs.readFileSync(filePath, 'utf8');
          const geoJsonData = JSON.parse(fileContent);
          
          // Extract features from FeatureCollection or single Feature
          if (geoJsonData.type === 'FeatureCollection' && geoJsonData.features) {
            layerData.features = geoJsonData.features;
          } else if (geoJsonData.type === 'Feature') {
            layerData.features = [geoJsonData];
          }
          
          // Auto-detect geometry type if not set
          if (layerData.features && layerData.features.length > 0 && !layerData.geometryType) {
            const geometryTypes = new Set(layerData.features.map(f => f.geometry?.type).filter(Boolean));
            if (geometryTypes.size === 1) {
              layerData.geometryType = Array.from(geometryTypes)[0];
            } else {
              layerData.geometryType = 'Mixed';
            }
          }
        } catch (error) {
          logger.error('Error processing GeoJSON file:', error);
          throw new ValidationError('Error al procesar el archivo GeoJSON: ' + error.message);
        }
      }
    }

    // Handle PostGIS type
    if (layerData.type === 'postgis') {
      if (!layerData.databaseConnectionId || !layerData.databaseTable || !layerData.databaseGeometryColumn) {
        throw new ValidationError('Database connection, table, and geometry column are required for PostGIS layers');
      }
      // Validate database connection exists
      const DatabaseConnection = require('../../databases/models/database-connection.model');
      const dbConnection = await DatabaseConnection.findByPk(layerData.databaseConnectionId);
      if (!dbConnection) {
        throw new ValidationError('Database connection not found');
      }
    }

    // Handle service URL for WMS/WFS types
    if (layerData.type === 'wms' || layerData.type === 'wfs') {
      if (!layerData.serviceUrl) {
        throw new ValidationError('Service URL is required for WMS/WFS layers');
      }
      // Validate URL format
      try {
        new URL(layerData.serviceUrl);
      } catch (error) {
        throw new ValidationError('Service URL must be a valid URL');
      }
    }

    // Remove features from layer data (they'll be created separately)
    const { features, ...layerFields } = layerData;

    const layer = await Layer.create(layerFields);
    
    // Create features if provided
    if (features && Array.isArray(features) && features.length > 0) {
      const featurePromises = features.map(feature => 
        Feature.create({
          ...feature,
          layerId: layer.id,
          type: 'Feature'
        })
      );
      await Promise.all(featurePromises);
      
      // Calculate bounds after features are created
      await layer.calculateBounds();
    }

    // Reload with associations
    await layer.reload({
      include: [
        {
          model: require('../../base/models/user.model'),
          as: 'owner',
          attributes: ['id', 'name', 'email']
        },
        {
          model: Feature,
          as: 'features'
        }
      ]
    });

    return APIResponse.success(res, layer, 'Layer created successfully', 201);
  } catch (error) {
    logger.error('Create layer error:', error);
    if (error.name === 'SequelizeValidationError') {
      const errors = error.errors.map(e => e.message);
      return APIResponse.error(res, 'Validation error', 400, errors);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

const updateLayer = async (req, res) => {
  try {
    // Only admin can update layers
    if (req.user.role !== 'admin') {
      throw new ValidationError('Solo los administradores pueden editar capas');
    }
    
    const layer = await Layer.findOne({ where: { id: req.params.id } });
    if (!layer) {
      throw new NotFoundError('Layer');
    }

    // Update fields
    const updateData = { ...req.body };
    if (updateData.ownerId && req.user.role !== 'admin') {
      delete updateData.ownerId;
    }
    if (updateData.owner) {
      updateData.ownerId = updateData.owner;
      delete updateData.owner;
    }

    // Handle file upload for vector/raster types
    const uploadsDir = path.join(__dirname, '..', '..', '..', 'uploads', 'layers');
    
    // Check if shapefile was uploaded (multiple files)
    if (req.files && (req.files.shp || req.files.shx || req.files.dbf)) {
      if (updateData.type !== 'vector' && layer.type !== 'vector') {
        updateData.type = 'vector';
      }
      
      // Delete old shapefile files if exists
      if (layer.filePath && layer.fileType === '.shp') {
        const oldBasePath = path.join(uploadsDir, path.basename(layer.filePath));
        const oldBaseName = path.basename(oldBasePath, '.shp');
        const oldFiles = ['.shp', '.shx', '.dbf', '.prj', '.cpg', '.sbn', '.sbx'];
        oldFiles.forEach(ext => {
          const oldFile = oldBasePath.replace(/\.shp$/, ext);
          if (fs.existsSync(oldFile)) {
            try {
              fs.unlinkSync(oldFile);
            } catch (err) {
              logger.warn(`Could not delete old file ${oldFile}:`, err);
            }
          }
        });
      }
      
      try {
        const shapefileData = await processShapefile(req.files, uploadsDir);
        
        // Delete existing features for this layer
        await Feature.destroy({ where: { layerId: layer.id } });
        
        // Create new features
        if (shapefileData.features && shapefileData.features.length > 0) {
          const featurePromises = shapefileData.features.map(feature => 
            Feature.create({
              ...feature,
              layerId: layer.id,
              type: 'Feature'
            })
          );
          await Promise.all(featurePromises);
        }
        
        updateData.crs = shapefileData.crs;
        updateData.fileType = '.shp';
        updateData.fileName = `${shapefileData.baseName}.shp`;
        updateData.filePath = `/uploads/layers/${req.files.shp[0].filename}`;
        
        // Auto-detect geometry type
        if (shapefileData.features && shapefileData.features.length > 0 && !updateData.geometryType) {
          const geometryTypes = new Set(shapefileData.features.map(f => f.geometry?.type).filter(Boolean));
          if (geometryTypes.size === 1) {
            updateData.geometryType = Array.from(geometryTypes)[0];
          } else {
            updateData.geometryType = 'Mixed';
          }
        }
      } catch (error) {
        logger.error('Error processing shapefile:', error);
        throw new ValidationError('Error al procesar el shapefile: ' + error.message);
      }
    } else if (req.file && (updateData.type === 'vector' || updateData.type === 'raster' || layer.type === 'vector' || layer.type === 'raster')) {
      // Delete old file if exists
      if (layer.filePath) {
        const oldFilePath = path.join(uploadsDir, path.basename(layer.filePath));
        if (fs.existsSync(oldFilePath)) {
          try {
            fs.unlinkSync(oldFilePath);
          } catch (err) {
            logger.warn(`Could not delete old file ${oldFilePath}:`, err);
          }
        }
      }
      
      updateData.filePath = `/uploads/layers/${req.file.filename}`;
      updateData.fileName = req.file.originalname;
      updateData.fileType = path.extname(req.file.originalname).toLowerCase();
      
      // Process raster files
      if ((updateData.type === 'raster' || layer.type === 'raster') && updateData.type !== 'vector' && layer.type !== 'vector') {
        try {
          const filePath = path.join(uploadsDir, req.file.filename);
          const rasterInfo = await processRasterFile(filePath, updateData.fileType);
          
          // Store raster metadata
          if (!updateData.metadata) {
            updateData.metadata = layer.metadata || {};
          } else if (typeof updateData.metadata === 'string') {
            try {
              updateData.metadata = JSON.parse(updateData.metadata);
            } catch (e) {
              updateData.metadata = layer.metadata || {};
            }
          }
          updateData.metadata.rasterInfo = rasterInfo;
          
          // Set CRS from raster if available
          if (rasterInfo.crs && !updateData.crs) {
            updateData.crs = rasterInfo.crs;
          }
          
          // Set bounds from raster if available
          if (rasterInfo.bounds) {
            updateData.bounds = rasterInfo.bounds;
          }
          
          logger.info(`Raster file processed: ${req.file.originalname}`, rasterInfo);
        } catch (error) {
          logger.warn('Could not extract raster metadata, continuing with basic info:', error.message);
          // Continue without metadata - file is still uploaded
        }
      }
      // Process GeoJSON files to extract features
      else if (updateData.fileType === '.geojson' || updateData.fileType === '.json') {
        try {
          const filePath = path.join(uploadsDir, req.file.filename);
          const fileContent = fs.readFileSync(filePath, 'utf8');
          const geoJsonData = JSON.parse(fileContent);
          
          // Extract features from FeatureCollection or single Feature
          let extractedFeatures = [];
          if (geoJsonData.type === 'FeatureCollection' && geoJsonData.features) {
            extractedFeatures = geoJsonData.features;
          } else if (geoJsonData.type === 'Feature') {
            extractedFeatures = [geoJsonData];
          }
          
          // Delete existing features for this layer
          if (extractedFeatures.length > 0) {
            await Feature.destroy({ where: { layerId: layer.id } });
            
            // Create new features
            const featurePromises = extractedFeatures.map(feature => 
              Feature.create({
                ...feature,
                layerId: layer.id,
                type: 'Feature'
              })
            );
            await Promise.all(featurePromises);
          }
          
          // Auto-detect geometry type if not set
          if (extractedFeatures.length > 0 && !updateData.geometryType) {
            const geometryTypes = new Set(extractedFeatures.map(f => f.geometry?.type).filter(Boolean));
            if (geometryTypes.size === 1) {
              updateData.geometryType = Array.from(geometryTypes)[0];
            } else {
              updateData.geometryType = 'Mixed';
            }
          }
        } catch (error) {
          logger.error('Error processing GeoJSON file:', error);
          throw new ValidationError('Error al procesar el archivo GeoJSON: ' + error.message);
        }
      }
    }

    // Handle service URL for WMS/WFS types
    if (updateData.type === 'wms' || updateData.type === 'wfs' || layer.type === 'wms' || layer.type === 'wfs') {
      if (updateData.serviceUrl) {
        // Validate URL format
        try {
          new URL(updateData.serviceUrl);
        } catch (error) {
          throw new ValidationError('Service URL must be a valid URL');
        }
      } else if (layer.type === 'wms' || layer.type === 'wfs') {
        // Keep existing URL if not provided
        updateData.serviceUrl = layer.serviceUrl;
      }
    }
    
    // Convert string booleans to actual booleans (from FormData)
    if (typeof updateData.public === 'string') {
      updateData.public = updateData.public === 'true';
    }

    await layer.update(updateData);
    
    // Recalculate bounds if features were updated
    if (req.file && (updateData.type === 'vector' || updateData.type === 'raster' || layer.type === 'vector' || layer.type === 'raster')) {
      await layer.calculateBounds();
    }

    // Reload with associations
    await layer.reload({
      include: [
        {
          model: require('../../base/models/user.model'),
          as: 'owner',
          attributes: ['id', 'name', 'email']
        },
        {
          model: Feature,
          as: 'features'
        }
      ]
    });

    return APIResponse.success(res, layer, 'Layer updated successfully');
  } catch (error) {
    logger.error('Update layer error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

const deleteLayer = async (req, res) => {
  try {
    // Only admin can delete layers
    if (req.user.role !== 'admin') {
      throw new ValidationError('Solo los administradores pueden eliminar capas');
    }
    
    const layer = await Layer.findOne({ where: { id: req.params.id } });
    if (!layer) {
      throw new NotFoundError('Layer');
    }

    await layer.destroy();

    return APIResponse.success(res, null, 'Layer deleted successfully');
  } catch (error) {
    logger.error('Delete layer error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

const addFeature = async (req, res) => {
  try {
    // Only admin can add features
    if (req.user.role !== 'admin') {
      throw new ValidationError('Solo los administradores pueden agregar features');
    }
    
    const layer = await Layer.findOne({ where: { id: req.params.id } });
    if (!layer) {
      throw new NotFoundError('Layer');
    }

    const featureData = req.body;
    if (!featureData.geometry || !featureData.geometry.type || !featureData.geometry.coordinates) {
      throw new ValidationError('Feature must have valid geometry');
    }

    const feature = await Feature.create({
      ...featureData,
      layerId: layer.id,
      type: 'Feature'
    });

    // Recalculate bounds
    await layer.calculateBounds();

    // Reload layer with features
    await layer.reload({
      include: [
        {
          model: require('../../base/models/user.model'),
          as: 'owner',
          attributes: ['id', 'name', 'email']
        },
        {
          model: Feature,
          as: 'features'
        }
      ]
    });

    return APIResponse.success(res, layer, 'Feature added successfully');
  } catch (error) {
    logger.error('Add feature error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

const updateFeature = async (req, res) => {
  try {
    // Only admin can update features
    if (req.user.role !== 'admin') {
      throw new ValidationError('Solo los administradores pueden editar features');
    }
    
    const layer = await Layer.findOne({ where: { id: req.params.id } });
    if (!layer) {
      throw new NotFoundError('Layer');
    }

    const feature = await Feature.findByPk(req.params.featureIndex);
    if (!feature || feature.layerId !== layer.id) {
      throw new NotFoundError('Feature');
    }

    await feature.update(req.body);

    // Recalculate bounds
    await layer.calculateBounds();

    // Reload layer with features
    await layer.reload({
      include: [
        {
          model: require('../../base/models/user.model'),
          as: 'owner',
          attributes: ['id', 'name', 'email']
        },
        {
          model: Feature,
          as: 'features'
        }
      ]
    });

    return APIResponse.success(res, layer, 'Feature updated successfully');
  } catch (error) {
    logger.error('Update feature error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

const deleteFeature = async (req, res) => {
  try {
    // Only admin can delete features
    if (req.user.role !== 'admin') {
      throw new ValidationError('Solo los administradores pueden eliminar features');
    }
    
    const layer = await Layer.findOne({ where: { id: req.params.id } });
    if (!layer) {
      throw new NotFoundError('Layer');
    }

    const feature = await Feature.findByPk(req.params.featureIndex);
    if (!feature || feature.layerId !== layer.id) {
      throw new NotFoundError('Feature');
    }

    await feature.destroy();

    // Recalculate bounds
    await layer.calculateBounds();

    // Reload layer with features
    await layer.reload({
      include: [
        {
          model: require('../../base/models/user.model'),
          as: 'owner',
          attributes: ['id', 'name', 'email']
        },
        {
          model: Feature,
          as: 'features'
        }
      ]
    });

    return APIResponse.success(res, layer, 'Feature deleted successfully');
  } catch (error) {
    logger.error('Delete feature error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

/**
 * Get layer as GeoJSON service (public endpoint)
 */
const getLayerAsService = async (req, res) => {
  try {
    const layerId = req.params.id;
    const token = req.query.token;

    const layer = await Layer.findOne({
      where: { id: layerId },
      include: [{
        model: Feature,
        as: 'features'
      }]
    });

    if (!layer) {
      return res.status(404).json({ error: 'Layer not found' });
    }

    // Check access
    if (!layer.public) {
      // For private layers, require authentication or token
      if (!req.user) {
        // Check if there's a public token (could be from VectorTileConfig)
        const VectorTileConfig = require('../../vectortiles/models/vectortile-config.model');
        const vtConfig = await VectorTileConfig.findOne({
          where: { layerId }
        });
        
        if (!token || !vtConfig || token !== vtConfig.publicToken) {
          return res.status(401).json({ error: 'Unauthorized' });
        }
      } else {
        // Check user permissions
        if (req.user.role !== 'admin' && layer.ownerId !== req.user.id) {
          return res.status(403).json({ error: 'Forbidden' });
        }
      }
    }

    // Convert layer and features to GeoJSON
    const features = [];
    
    // Load from PostGIS if applicable
    if (layer.type === 'postgis') {
      const postgisFeatures = await loadFeaturesFromPostGIS(layer);
      features.push(...postgisFeatures);
    }
    // Load from stored features
    else if (layer.features && layer.features.length > 0) {
      features.push(...layer.features.map(f => ({
        type: 'Feature',
        geometry: f.geometry,
        properties: f.properties || {}
      })));
    }
    // Load from file
    else if (layer.filePath && (layer.fileType === '.geojson' || layer.fileType === '.json')) {
      // Try to load from file
      try {
        const path = require('path');
        const fs = require('fs');
        const filePath = path.join(__dirname, '..', '..', '..', layer.filePath.replace(/^\//, ''));
        
        if (fs.existsSync(filePath)) {
          const fileContent = fs.readFileSync(filePath, 'utf8');
          const geoJsonData = JSON.parse(fileContent);
          
          if (geoJsonData.type === 'FeatureCollection' && geoJsonData.features) {
            features.push(...geoJsonData.features);
          } else if (geoJsonData.type === 'Feature') {
            features.push(geoJsonData);
          }
        }
      } catch (error) {
        logger.error('Error loading GeoJSON from file:', error);
      }
    }

    const geoJson = {
      type: 'FeatureCollection',
      features: features,
      metadata: {
        name: layer.name,
        description: layer.description,
        crs: layer.crs || 'EPSG:4326',
        bounds: layer.bounds,
        geometryType: layer.geometryType,
        properties: layer.metadata || {}
      }
    };

    // Set headers
    res.setHeader('Content-Type', 'application/geo+json');
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    
    return res.json(geoJson);
  } catch (error) {
    logger.error('Get layer as service error:', error);
    return res.status(500).json({ error: 'Error retrieving layer service' });
  }
};

module.exports = {
  getAllLayers,
  getLayerById,
  createLayer,
  updateLayer,
  deleteLayer,
  addFeature,
  updateFeature,
  deleteFeature,
  getLayerAsService
};
