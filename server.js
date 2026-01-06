require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { sequelize, testConnection } = require('./core/database');
const ModuleManager = require('./core/module-manager');
const logger = require('./core/logger');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors({
  origin: process.env.CORS_ORIGIN || '*',
  credentials: true
}));
app.use(express.json({ limit: '500mb' })); // Increased for large raster files
app.use(express.urlencoded({ extended: true, limit: '500mb' })); // Increased for large raster files

// Serve static files from public directory
app.use(express.static('public'));

// Serve uploaded files
app.use('/uploads', express.static('uploads'));

// Logger middleware
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path}`);
  next();
});

// Health check
app.get('/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Store module manager globally for access in routes
let globalModuleManager = null;

// Initialize database and start server
(async () => {
  try {
    // Test database connection
    await testConnection();
    
    // Initialize module manager (loads models first)
    const moduleManager = new ModuleManager(app);
    moduleManager.loadModules();
    globalModuleManager = moduleManager; // Store for API access
    
    // Set up associations after all models are loaded
    require('./core/associations');
    
    // Sync database models (create tables if they don't exist, alter to add new columns)
    await sequelize.sync({ alter: true });
    logger.info('Database models synchronized');
    
    // API endpoint to get modules (after modules are loaded)
    app.get('/api/modules', (req, res) => {
      try {
        const modules = globalModuleManager.getAllModules();
        const modulesWithDetails = modules.map(module => {
          const fs = require('fs');
          const path = require('path');
          const modulePath = path.join(__dirname, 'modules', module.name);
          
          // Get additional info
          let models = [];
          let routes = [];
          let controllers = [];
          
          if (fs.existsSync(modulePath)) {
            const modelsPath = path.join(modulePath, 'models');
            const routesPath = path.join(modulePath, 'routes');
            const controllersPath = path.join(modulePath, 'controllers');
            
            if (fs.existsSync(modelsPath)) {
              models = fs.readdirSync(modelsPath)
                .filter(file => file.endsWith('.js'))
                .map(file => file.replace('.js', ''));
            }
            
            if (fs.existsSync(routesPath)) {
              routes = fs.readdirSync(routesPath)
                .filter(file => file.endsWith('.js'))
                .map(file => file.replace('.js', ''));
            }
            
            if (fs.existsSync(controllersPath)) {
              controllers = fs.readdirSync(controllersPath)
                .filter(file => file.endsWith('.js'))
                .map(file => file.replace('.js', ''));
            }
          }
          
          return {
            name: module.name,
            version: module.version || '1.0.0',
            description: module.description || 'Sin descripción',
            base_path: module.base_path || `/api/${module.name}`,
            dependencies: module.dependencies || [],
            models: models,
            routes: routes,
            controllers: controllers,
            status: 'active'
          };
        });
        
        res.json({
          success: true,
          data: modulesWithDetails,
          total: modulesWithDetails.length
        });
      } catch (error) {
        logger.error('Error getting modules:', error);
        res.status(500).json({
          success: false,
          message: 'Error al obtener módulos',
          error: error.message
        });
      }
    });
    
    // Error handler (must be last, after all routes)
    const errorHandler = require('./core/middleware/error-handler');
    app.use(errorHandler);
    
    // Start server
    app.listen(PORT, () => {
      logger.info(`TerraIndex Server running on port ${PORT}`);
    });
  } catch (error) {
    logger.error('Database connection error:', error);
    process.exit(1);
  }
})();

module.exports = app;

