import pool from '../config/db.js';
import { concurrentSlotAllocator, cancellationEngine } from '../engines/os/index.js';
import { emitBookingStateCommitted, emitWaitlistCommitted } from '../realtime/socketServer.js';

/**
 * Creates a category-based seat booking for a student.
 * Protected by E1 Concurrent Slot Allocation Engine (Mutual Exclusion, Row Locking, ACID Transactions).
 */
export async function bookSeat(req, res) {
  try {
    const userId = req.user.id;
    const { trip_id, travel_date, journey_direction, pickup_stop_id } = req.body;
    const idempotencyKey = req.headers['x-idempotency-key'] || req.body.idempotency_key || null;

    if (!trip_id || !travel_date || !journey_direction) {
      return res.status(400).json({
        success: false,
        message: 'Trip ID, Travel Date, and Journey Direction are required.',
      });
    }

    const result = await concurrentSlotAllocator.allocateSlot({
      userId,
      tripId: Number(trip_id),
      travelDate: travel_date,
      journeyDirection: journey_direction,
      pickupStopId: pickup_stop_id ? Number(pickup_stop_id) : null,
      idempotencyKey,
    });

    if (result.categoryFull) {
      return res.status(400).json(result);
    }

    if (result.success && result.booking) {
      await emitBookingStateCommitted('BOOKING_CONFIRMED', {
        booking_id: result.booking.id,
        trip_id: result.booking.trip_id,
        route_id: result.booking.route_id,
        driver_id: result.booking.driver_id,
        user_id: result.booking.user_id || userId,
        travel_date: result.booking.travel_date,
        category: result.booking.category,
        pickup_stop_id: result.booking.pickup_stop_id,
        remaining_category_seats: result.booking.remaining_category_seats,
      });
    }

    return res.status(201).json(result);
  } catch (error) {
    console.error('bookSeat error:', error);
    if (error.statusCode === 409 || error.code === 'ACTIVE_BOOKING_RESTRICTION') {
      return res.status(409).json({
        success: false,
        code: 'ACTIVE_BOOKING_RESTRICTION',
        message: error.message,
      });
    }
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || 'Failed to complete seat reservation.',
      error: error.message,
    });
  }
}

/**
 * Returns all bookings for the currently authenticated student.
 */
export async function getMyBookings(req, res) {
  try {
    const userId = req.user.id;

    const [students] = await pool.query(
      'SELECT id FROM student_profiles WHERE user_id = ?',
      [userId]
    );
    const studentId = students[0]?.id || null;

    const [bookings] = await pool.query(
      `SELECT b.*, bt.trip_code, bt.trip_name, bt.departure_time, bt.arrival_time,
              r.route_code, r.route_name, r.start_point, r.destination,
              s.stop_name as pickup_stop_name, s.landmark as pickup_landmark
       FROM bookings b
       JOIN bus_trips bt ON b.trip_id = bt.id
       JOIN routes r ON bt.route_id = r.id
       LEFT JOIN stops s ON b.pickup_stop_id = s.id
       WHERE b.user_id = ? OR (? IS NOT NULL AND b.student_id = ?)
       ORDER BY b.travel_date DESC, b.created_at DESC`,
      [userId, studentId, studentId]
    );

    return res.status(200).json({
      success: true,
      count: bookings.length,
      data: bookings,
    });
  } catch (error) {
    console.error('getMyBookings error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve student bookings.',
      error: error.message,
    });
  }
}

/**
 * Cancels an active booking, releases category capacity, and promotes next waitlisted student.
 */
export async function cancelBooking(req, res) {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    const result = await cancellationEngine.cancelBooking({
      bookingId: Number(id),
      userId,
    });

    if (result.success && !result.alreadyCancelled) {
      await emitBookingStateCommitted('BOOKING_CANCELLED', {
        booking_id: result.bookingId,
        trip_id: result.tripId,
        route_id: result.routeId,
        driver_id: result.driverId,
        user_id: userId,
        travel_date: result.travelDate,
        category: result.category,
      });

      if (result.promotion?.promoted) {
        await emitBookingStateCommitted('WAITLIST_PROMOTED', {
          booking_id: result.promotion.newBookingId,
          trip_id: result.promotion.tripId || result.tripId,
          route_id: result.promotion.routeId || result.routeId,
          driver_id: result.promotion.driverId || result.driverId,
          user_id: result.promotion.student?.user_id,
          travel_date: result.promotion.travelDate || result.travelDate,
          category: result.promotion.student?.category,
        });
        emitWaitlistCommitted('WAITLIST_PROMOTED', {
          waitlist_id: result.promotion.waitlistId,
          user_id: result.promotion.student?.user_id,
          trip_id: result.promotion.tripId || result.tripId,
        });
      }
    }

    return res.status(200).json({
      success: true,
      message: 'Booking cancelled successfully. Your travel eligibility has been restored.',
      ...result,
    });
  } catch (error) {
    console.error('cancelBooking error:', error);
    return res.status(error.statusCode || 500).json({
      success: false,
      message: error.message || 'Failed to cancel booking.',
      error: error.message,
    });
  }
}

