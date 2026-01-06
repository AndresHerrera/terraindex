const express = require('express');
const { body } = require('express-validator');
const {
  getAllMetadata,
  getMetadataById,
  getMetadataByLayerId,
  createMetadata,
  updateMetadata,
  deleteMetadata,
  getMetadataNTC5661,
  regenerateMetadata
} = require('../controllers/metadata.controller');
const { authenticate, authorize } = require('../../../core/middleware/auth');

const router = express.Router();

// Todas las rutas requieren autenticación
router.use(authenticate);

// Rutas de metadatos - Read operations available to all authenticated users
router.get('/', getAllMetadata);
router.get('/ntc5661/:id', getMetadataNTC5661);
router.get('/layer/:layerId', getMetadataByLayerId);
router.get('/:id', getMetadataById);

// Create, Update, Delete operations - Admin only
router.post('/', authorize('admin'), [
  body('layerId').notEmpty().withMessage('Layer ID is required'),
  body('title').optional().trim().notEmpty().withMessage('Title cannot be empty')
], createMetadata);
router.post('/layer/:layerId', authorize('admin'), [
  body('title').optional().trim().notEmpty().withMessage('Title cannot be empty')
], createMetadata);
router.put('/:id', authorize('admin'), updateMetadata);
router.delete('/:id', authorize('admin'), deleteMetadata);
router.post('/:id/regenerate', authorize('admin'), regenerateMetadata);

module.exports = router;

