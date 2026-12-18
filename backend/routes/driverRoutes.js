import express from 'express';
import {
  getDriverProfile,
  getDriverAssignedTrips,
  getTripStopWisePassengerCounts,
  getTripPassengerList,
  recordStopBoarding,
  getAllDrivers,
  createDriver,
  updateDriver,
  generateDriverSetupToken,
  assignRouteToDriver,
  assignTripDriverBus,
  getUnassignedTrips,
  getTransportPolicies,
  updateTransportPolicies,
  getAdminAuditLogs,
} from '../controllers/driverController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

// ==========================================
// DRIVER SELF-SERVICE ENDPOINTS
// ==========================================
router.get('/profile', authenticateToken, authorizeRoles('driver', 'admin', 'faculty'), getDriverProfile);
router.get('/trips', authenticateToken, authorizeRoles('driver', 'admin', 'faculty'), getDriverAssignedTrips);
router.get('/trips/:tripId/stop-counts', authenticateToken, authorizeRoles('driver', 'admin', 'faculty'), getTripStopWisePassengerCounts);
router.get('/trips/:tripId/passengers', authenticateToken, authorizeRoles('driver', 'admin', 'faculty'), getTripPassengerList);
router.post('/trips/:tripId/stops/:stopId/boarding', authenticateToken, authorizeRoles('driver', 'admin', 'faculty'), recordStopBoarding);

// ==========================================
// ADMIN DRIVER & ROUTE ASSIGNMENT ENDPOINTS
// ==========================================
router.get('/admin/all', authenticateToken, authorizeRoles('admin', 'faculty'), getAllDrivers);
router.post('/admin', authenticateToken, authorizeRoles('admin', 'faculty'), createDriver);
router.put('/admin/:driverId', authenticateToken, authorizeRoles('admin', 'faculty'), updateDriver);
router.post('/admin/:driverId/reset-token', authenticateToken, authorizeRoles('admin', 'faculty'), generateDriverSetupToken);
router.post('/admin/:driverId/assign-route', authenticateToken, authorizeRoles('admin', 'faculty'), assignRouteToDriver);
router.post('/admin/trips/:tripId/assign', authenticateToken, authorizeRoles('admin', 'faculty'), assignTripDriverBus);
router.get('/admin/trips/unassigned', authenticateToken, authorizeRoles('admin', 'faculty'), getUnassignedTrips);
router.get('/admin/policies', authenticateToken, authorizeRoles('admin', 'faculty'), getTransportPolicies);
router.put('/admin/policies', authenticateToken, authorizeRoles('admin', 'faculty'), updateTransportPolicies);
router.get('/admin/audit-logs', authenticateToken, authorizeRoles('admin', 'faculty'), getAdminAuditLogs);

export default router;

