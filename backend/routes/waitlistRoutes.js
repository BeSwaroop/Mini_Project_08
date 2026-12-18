import express from 'express';
import {
  joinWaitlist,
  getMyWaitlists,
  cancelWaitlist,
  getAllWaitlists,
  assignPriority,
} from '../controllers/waitlistController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/join', authenticateToken, joinWaitlist);
router.get('/my', authenticateToken, getMyWaitlists);
router.get('/my-waitlists', authenticateToken, getMyWaitlists);
router.put('/:id/cancel', authenticateToken, cancelWaitlist);
router.get('/all', authenticateToken, getAllWaitlists);
router.put('/:id/priority', authenticateToken, assignPriority);

export default router;

