const fs = require('fs');
const path = require('path');
const logger = require('./logger');

class ModuleManager {
  constructor(app) {
    this.app = app;
    this.modules = new Map();
    this.loadedModules = [];
  }

  loadModules() {
    const modulesDir = path.join(__dirname, '..', 'modules');
    
    if (!fs.existsSync(modulesDir)) {
      logger.warn('Modules directory not found');
      return;
    }

    const moduleDirs = fs.readdirSync(modulesDir, { withFileTypes: true })
      .filter(dirent => dirent.isDirectory())
      .map(dirent => dirent.name);

    moduleDirs.forEach(moduleName => {
      try {
        this.loadModule(moduleName);
      } catch (error) {
        logger.error(`Error loading module ${moduleName}:`, error);
      }
    });

    logger.info(`Loaded ${this.loadedModules.length} modules: ${this.loadedModules.join(', ')}`);
  }

  loadModule(moduleName) {
    const modulePath = path.join(__dirname, '..', 'modules', moduleName);
    const manifestPath = path.join(modulePath, 'manifest.json');

    if (!fs.existsSync(manifestPath)) {
      logger.warn(`Module ${moduleName} has no manifest.json`);
      return;
    }

    const manifest = require(manifestPath);
    
    // Load models
    if (manifest.models) {
      manifest.models.forEach(modelFile => {
        const modelPath = path.join(modulePath, 'models', modelFile);
        if (fs.existsSync(modelPath)) {
          require(modelPath);
          logger.debug(`Loaded model: ${modelFile}`);
        }
      });
    }

    // Load routes
    if (manifest.routes) {
      manifest.routes.forEach(routeConfig => {
        let routeFile, routePath;
        
        // Support both string (filename) and object (filename + path) formats
        if (typeof routeConfig === 'string') {
          routeFile = routeConfig;
          routePath = path.join(modulePath, 'routes', routeFile);
        } else {
          routeFile = routeConfig.file;
          routePath = path.join(modulePath, 'routes', routeFile);
        }
        
        if (fs.existsSync(routePath)) {
          const router = require(routePath);
          // Use specific path if provided, otherwise use base_path
          const mountPath = routeConfig.path || manifest.base_path || `/${moduleName}`;
          this.app.use(mountPath, router);
          logger.debug(`Loaded route: ${mountPath}`);
        }
      });
    }

    // Load controllers
    if (manifest.controllers) {
      manifest.controllers.forEach(controllerFile => {
        const controllerPath = path.join(modulePath, 'controllers', controllerFile);
        if (fs.existsSync(controllerPath)) {
          require(controllerPath);
          logger.debug(`Loaded controller: ${controllerFile}`);
        }
      });
    }

    this.modules.set(moduleName, manifest);
    this.loadedModules.push(moduleName);
  }

  getModule(name) {
    return this.modules.get(name);
  }

  getAllModules() {
    return Array.from(this.modules.values());
  }
}

module.exports = ModuleManager;

