const DatabaseConnection = require('../models/database-connection.model');
const { Pool } = require('pg');
const APIResponse = require('../../../core/utils/response');
const { ValidationError, NotFoundError } = require('../../../core/utils/errors');
const logger = require('../../../core/logger');

/**
 * Get all database connections
 */
const getAllConnections = async (req, res) => {
  try {
    const where = {};
    
    // Check permissions
    if (req.user.role !== 'admin') {
      where.ownerId = req.user.id;
    }

    const connections = await DatabaseConnection.findAll({
      where,
      order: [['createdAt', 'DESC']]
    });

    // Remove password from response
    const safeConnections = connections.map(conn => {
      const connData = conn.toJSON();
      delete connData.password;
      return connData;
    });

    return APIResponse.success(res, safeConnections, 'Connections retrieved successfully');
  } catch (error) {
    logger.error('Get connections error:', error);
    return APIResponse.error(res, error.message, 500);
  }
};

/**
 * Get connection by ID
 */
const getConnectionById = async (req, res) => {
  try {
    const where = { id: req.params.id };
    
    // Check permissions
    if (req.user.role !== 'admin') {
      where.ownerId = req.user.id;
    }

    const connection = await DatabaseConnection.findOne({ where });
    
    if (!connection) {
      throw new NotFoundError('Database connection');
    }

    const connData = connection.toJSON();
    delete connData.password;

    return APIResponse.success(res, connData, 'Connection retrieved successfully');
  } catch (error) {
    logger.error('Get connection error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

/**
 * Test database connection
 */
const testConnection = async (req, res) => {
  try {
    const { id } = req.params;
    
    const where = { id };
    if (req.user.role !== 'admin') {
      where.ownerId = req.user.id;
    }

    const connection = await DatabaseConnection.findOne({ where });
    
    if (!connection) {
      throw new NotFoundError('Database connection');
    }

    const config = connection.getConnectionConfig();
    const pool = new Pool(config);

    try {
      // Test connection
      const client = await pool.connect();
      await client.query('SELECT NOW()');
      client.release();
      
      // Check PostGIS extension
      const postgisCheck = await pool.query(
        "SELECT EXISTS(SELECT 1 FROM pg_extension WHERE extname = 'postgis') as has_postgis"
      );
      
      await pool.end();

      return APIResponse.success(res, {
        connected: true,
        hasPostGIS: postgisCheck.rows[0]?.has_postgis || false
      }, 'Connection test successful');
    } catch (error) {
      await pool.end();
      throw new ValidationError('Connection failed: ' + error.message);
    }
  } catch (error) {
    logger.error('Test connection error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

/**
 * Get tables from database
 */
const getTables = async (req, res) => {
  try {
    const { id } = req.params;
    
    const where = { id };
    if (req.user.role !== 'admin') {
      where.ownerId = req.user.id;
    }

    const connection = await DatabaseConnection.findOne({ where });
    
    if (!connection) {
      throw new NotFoundError('Database connection');
    }

    const config = connection.getConnectionConfig();
    const pool = new Pool(config);

    try {
      // Get tables with geometry columns
      const query = `
        SELECT 
          t.table_schema,
          t.table_name,
          c.column_name as geometry_column,
          c.data_type,
          c.udt_name
        FROM information_schema.tables t
        LEFT JOIN information_schema.columns c 
          ON t.table_schema = c.table_schema 
          AND t.table_name = c.table_name
          AND c.udt_name IN ('geometry', 'geography')
        WHERE t.table_schema = $1
          AND t.table_type = 'BASE TABLE'
        ORDER BY t.table_name, c.column_name;
      `;

      const result = await pool.query(query, [config.schema]);
      await pool.end();

      // Group by table
      const tables = {};
      result.rows.forEach(row => {
        if (!tables[row.table_name]) {
          tables[row.table_name] = {
            schema: row.table_schema,
            name: row.table_name,
            geometryColumns: []
          };
        }
        if (row.geometry_column) {
          tables[row.table_name].geometryColumns.push({
            name: row.geometry_column,
            type: row.data_type,
            udtName: row.udt_name
          });
        }
      });

      return APIResponse.success(res, Object.values(tables), 'Tables retrieved successfully');
    } catch (error) {
      await pool.end();
      throw new ValidationError('Failed to get tables: ' + error.message);
    }
  } catch (error) {
    logger.error('Get tables error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

/**
 * Create database connection
 */
const createConnection = async (req, res) => {
  try {
    // Only admin can create connections
    if (req.user.role !== 'admin') {
      throw new ValidationError('Solo los administradores pueden crear conexiones a bases de datos');
    }

    const connectionData = {
      ...req.body,
      ownerId: req.user.id
    };

    const connection = await DatabaseConnection.create(connectionData);
    
    const connData = connection.toJSON();
    delete connData.password;

    return APIResponse.success(res, connData, 'Connection created successfully', 201);
  } catch (error) {
    logger.error('Create connection error:', error);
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
 * Update database connection
 */
const updateConnection = async (req, res) => {
  try {
    // Only admin can update connections
    if (req.user.role !== 'admin') {
      throw new ValidationError('Solo los administradores pueden editar conexiones a bases de datos');
    }

    const connection = await DatabaseConnection.findOne({ 
      where: { id: req.params.id } 
    });
    
    if (!connection) {
      throw new NotFoundError('Database connection');
    }

    await connection.update(req.body);
    
    const connData = connection.toJSON();
    delete connData.password;

    return APIResponse.success(res, connData, 'Connection updated successfully');
  } catch (error) {
    logger.error('Update connection error:', error);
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
 * Delete database connection
 */
const deleteConnection = async (req, res) => {
  try {
    // Only admin can delete connections
    if (req.user.role !== 'admin') {
      throw new ValidationError('Solo los administradores pueden eliminar conexiones a bases de datos');
    }

    const connection = await DatabaseConnection.findOne({ 
      where: { id: req.params.id } 
    });
    
    if (!connection) {
      throw new NotFoundError('Database connection');
    }

    await connection.destroy();

    return APIResponse.success(res, null, 'Connection deleted successfully');
  } catch (error) {
    logger.error('Delete connection error:', error);
    if (error.isOperational) {
      return APIResponse.error(res, error.message, error.statusCode);
    }
    return APIResponse.error(res, error.message, 500);
  }
};

module.exports = {
  getAllConnections,
  getConnectionById,
  testConnection,
  getTables,
  createConnection,
  updateConnection,
  deleteConnection
};

