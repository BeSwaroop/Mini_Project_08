import express from 'express';
import {
  getAllStudents,
  updateStudentPickupStop,
  resolveStudentConflict,
  generateStudentSetupToken,
  importStudentBatch,
} from '../controllers/studentController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';
import { authorizeRoles } from '../middleware/roleMiddleware.js';

const router = express.Router();

router.get('/admin/all', authenticateToken, authorizeRoles('admin', 'faculty'), getAllStudents);
router.put('/admin/:studentId/pickup-stop', authenticateToken, authorizeRoles('admin', 'faculty'), updateStudentPickupStop);
router.post('/admin/conflicts/:conflictId/resolve', authenticateToken, authorizeRoles('admin', 'faculty'), resolveStudentConflict);
router.post('/admin/:studentId/reset-token', authenticateToken, authorizeRoles('admin', 'faculty'), generateStudentSetupToken);
router.post('/admin/import', authenticateToken, authorizeRoles('admin', 'faculty'), importStudentBatch);

export default router;
