const express = require('express');
const { body } = require('express-validator');
const {
  getAllLayers,
  getLayerById,
  createLayer,
  updateLayer,
  deleteLayer,
  addFeature,
  updateFeature,
  deleteFeature,
  getLayerAsService
} = require('../controllers/layer.controller');
const { authenticate, authenticateOptional, authorize } = require('../../../core/middleware/auth');
const { handleUpload, handleUploadFields } = require('../../../core/middleware/upload');

const router = express.Router();

// Public service endpoint (with optional auth)
router.get('/:id/service', authenticateOptional, getLayerAsService);
router.get('/:id/geojson', authenticateOptional, getLayerAsService);

// All other routes require authentication
router.use(authenticate);

// Layer CRUD - Read operations available to all authenticated users
router.get('/', getAllLayers);
router.get('/:id', getLayerById);

// Create, Update, Delete operations - Admin only
router.post('/', authorize('admin'), handleUploadFields, [
  body('name').trim().notEmpty().withMessage('Layer name is required')
], createLayer);
router.put('/:id', authorize('admin'), handleUploadFields, updateLayer);
router.delete('/:id', authorize('admin'), deleteLayer);

// Feature operations - Admin only
router.post('/:id/features', authorize('admin'), [
  body('geometry.type').notEmpty().withMessage('Geometry type is required'),
  body('geometry.coordinates').notEmpty().withMessage('Geometry coordinates are required')
], addFeature);
router.put('/:id/features/:featureIndex', authorize('admin'), updateFeature);
router.delete('/:id/features/:featureIndex', authorize('admin'), deleteFeature);

module.exports = router;

