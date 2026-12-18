import express from 'express';
import {
  getAllStops,
  getStopById,
  createStop,
  updateStop,
  deleteStop,
} from '../controllers/stopController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

router.get('/', getAllStops);
router.get('/:id', getStopById);

// Admin-only mutations
router.post('/', authenticateToken, authorizeRoles('admin'), createStop);
router.put('/:id', authenticateToken, authorizeRoles('admin'), updateStop);
router.delete('/:id', authenticateToken, authorizeRoles('admin'), deleteStop);

export default router;

