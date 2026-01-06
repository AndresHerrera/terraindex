const express = require('express');
const {
  getAllConnections,
  getConnectionById,
  testConnection,
  getTables,
  createConnection,
  updateConnection,
  deleteConnection
} = require('../controllers/database-connection.controller');
const { authenticate, authorize } = require('../../../core/middleware/auth');

const router = express.Router();

// All routes require authentication
router.use(authenticate);

// Read operations available to all authenticated users
router.get('/', getAllConnections);
router.get('/:id', getConnectionById);
router.get('/:id/test', testConnection);
router.get('/:id/tables', getTables);

// Create, Update, Delete operations - Admin only
router.post('/', authorize('admin'), createConnection);
router.put('/:id', authorize('admin'), updateConnection);
router.delete('/:id', authorize('admin'), deleteConnection);

module.exports = router;

