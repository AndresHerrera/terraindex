const express = require('express');
const {
  getConfig,
  updateConfig,
  serveTile,
  getTileJson,
  getStyle,
  clearCache
} = require('../controllers/vectortile.controller');
const { authenticate, authenticateOptional, authorize } = require('../../../core/middleware/auth');

const router = express.Router();

// Public routes for tiles (may require token, use optional auth)
router.get('/tiles/:layerId/:z/:x/:y.json', authenticateOptional, serveTile);
router.get('/tiles/:layerId/:z/:x/:y.pbf', authenticateOptional, serveTile);
router.get('/tilejson/:layerId', authenticateOptional, getTileJson);
router.get('/style/:layerId', authenticateOptional, getStyle);

// Protected routes for configuration
router.use(authenticate);
router.get('/config/:layerId', getConfig);
router.put('/config/:layerId', authorize('admin'), updateConfig);
router.post('/cache/:layerId/clear', authorize('admin'), clearCache);

module.exports = router;

