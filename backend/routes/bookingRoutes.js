import express from 'express';
import { bookSeat, getMyBookings, cancelBooking } from '../controllers/bookingController.js';
import { authenticateToken } from '../middleware/authMiddleware.js';

const router = express.Router();

router.post('/book', authenticateToken, bookSeat);
router.get('/my', authenticateToken, getMyBookings);
router.get('/my-bookings', authenticateToken, getMyBookings);
router.put('/:id/cancel', authenticateToken, cancelBooking);

export default router;

