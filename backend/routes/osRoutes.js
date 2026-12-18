/**
 * E1 OPERATING SYSTEMS ENGINE — ROUTES
 * Endpoints for Real-Time Concurrency Metrics, Tests & Admin Demonstrations
 * KLE Technological University Bus Seat & Slot Booking System
 */

import express from 'express';
import {
  getOsMetrics,
  runSimulation,
  runAutomatedTests,
  resetMetrics,
} from '../controllers/osController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

// Public / Evaluator Read: Current Metrics
router.get('/metrics', getOsMetrics);

// Admin-Protected Demonstration & Automated Testing Endpoints
router.post('/simulate', authenticateToken, authorizeRoles('admin', 'faculty'), runSimulation);
router.get('/run-tests', authenticateToken, authorizeRoles('admin', 'faculty'), runAutomatedTests);
router.post('/reset-metrics', authenticateToken, authorizeRoles('admin', 'faculty'), resetMetrics);

export default router;

