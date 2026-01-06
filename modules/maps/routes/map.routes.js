const express = require('express');
const { body } = require('express-validator');
const {
  getAllMaps,
  getMapById,
  createMap,
  updateMap,
  deleteMap,
  addLayerToMap,
  removeLayerFromMap
} = require('../controllers/map.controller');
const { authenticate } = require('../../../core/middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Map CRUD
router.get('/', getAllMaps);
router.get('/:id', getMapById);
router.post('/', [
  body('name').trim().notEmpty().withMessage('Map name is required')
], createMap);
router.put('/:id', updateMap);
router.delete('/:id', deleteMap);

// Layer operations
router.post('/:id/layers', [
  body('layer').notEmpty().withMessage('Layer ID is required')
], addLayerToMap);
router.delete('/:id/layers/:layerId', removeLayerFromMap);

module.exports = router;

