const { Sequelize } = require('sequelize');
const logger = require('./logger');

const sequelize = new Sequelize(
  process.env.DB_NAME || 'oddolike',
  process.env.DB_USER || 'postgres',
  process.env.DB_PASSWORD || 'postgres',
  {
    host: process.env.DB_HOST || 'localhost',
    port: process.env.DB_PORT || 5432,
    dialect: 'postgres',
    logging: process.env.NODE_ENV === 'development' ? (msg) => logger.debug(msg) : false,
    pool: {
      max: 5,
      min: 0,
      acquire: 30000,
      idle: 10000
    }
  }
);

// Test connection
const testConnection = async () => {
  try {
    await sequelize.authenticate();
    logger.info('PostgreSQL connection established successfully');
    
    // Enable PostGIS extension if available
    try {
      await sequelize.query('CREATE EXTENSION IF NOT EXISTS postgis;');
      logger.info('PostGIS extension enabled');
    } catch (error) {
      logger.warn('PostGIS extension not available:', error.message);
    }
    
    // Enable pg_trgm extension for text search (if available)
    try {
      await sequelize.query('CREATE EXTENSION IF NOT EXISTS pg_trgm;');
      logger.info('pg_trgm extension enabled');
    } catch (error) {
      logger.warn('pg_trgm extension not available:', error.message);
    }
    
    return true;
  } catch (error) {
    logger.error('Unable to connect to PostgreSQL:', error);
    throw error;
  }
};

module.exports = { sequelize, testConnection };

