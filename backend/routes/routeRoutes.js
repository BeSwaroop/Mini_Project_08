import express from 'express';
import {
  getAllRoutes,
  getRouteById,
  createRoute,
  updateRoute,
  deleteRoute,
  addStopToRoute,
  removeStopFromRoute,
} from '../controllers/routeController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

// Public / Authenticated read
router.get('/', getAllRoutes);
router.get('/:id', getRouteById);

// Admin-only mutations
router.post('/', authenticateToken, authorizeRoles('admin'), createRoute);
router.put('/:id', authenticateToken, authorizeRoles('admin'), updateRoute);
router.delete('/:id', authenticateToken, authorizeRoles('admin'), deleteRoute);

// Stop associations
router.post('/:id/stops', authenticateToken, authorizeRoles('admin'), addStopToRoute);
router.delete('/:id/stops/:stopId', authenticateToken, authorizeRoles('admin'), removeStopFromRoute);

export default router;

