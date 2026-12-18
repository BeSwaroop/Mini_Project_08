import express from 'express';
import {
  getTimetable,
  getAllTrips,
  createTrip,
  updateTrip,
  deleteTrip,
  getDriverAssignedTrips,
} from '../controllers/tripController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

// Public timetable view
router.get('/timetable', getTimetable);

// Driver's assigned trips
router.get('/driver/assigned', authenticateToken, authorizeRoles('driver'), getDriverAssignedTrips);

// Admin-managed trips
router.get('/', authenticateToken, authorizeRoles('admin'), getAllTrips);
router.post('/', authenticateToken, authorizeRoles('admin'), createTrip);
router.put('/:id', authenticateToken, authorizeRoles('admin'), updateTrip);
router.delete('/:id', authenticateToken, authorizeRoles('admin'), deleteTrip);

export default router;

