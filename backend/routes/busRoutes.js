import express from 'express';
import {
  getAllBuses,
  getBusById,
  createBus,
  updateBus,
  deleteBus,
} from '../controllers/busController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

// Public / Authenticated read
router.get('/', getAllBuses);
router.get('/:id', getBusById);

// Admin-only mutations
router.post('/', authenticateToken, authorizeRoles('admin'), createBus);
router.put('/:id', authenticateToken, authorizeRoles('admin'), updateBus);
router.delete('/:id', authenticateToken, authorizeRoles('admin'), deleteBus);

export default router;

