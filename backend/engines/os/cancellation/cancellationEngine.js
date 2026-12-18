/**
 * E1 OPERATING SYSTEMS ENGINE — CANCELLATION
 * CancellationEngine: Transactional Cancellation & Capacity Release
 * KLE Technological University Bus Seat & Slot Booking System
 * 
 * OS Concepts Demonstrated:
 * - Safe Resource Deallocation
 * - Transactional Consistency
 * - Autonomous Waitlist Promotion Trigger
 */

import db from '../../../config/db.js';
import { transactionManager } from '../transactions/transactionManager.js';
import { mutexManager } from '../synchronization/mutexManager.js';
import { lockManager } from '../locking/lockManager.js';
import { waitlistPromoter } from '../promotion/waitlistPromoter.js';
import { allocationMonitor } from '../monitoring/allocationMonitor.js';
import { formatDateOnly } from '../../dsa/index.js';

export class CancellationEngine {
  /**
   * Safely cancels a confirmed booking, restores category capacity, and promotes
   * the next eligible waitlisted student.
   * 
   * @param {object} params
   * @param {number} params.bookingId
   * @param {number} params.userId
   * @returns {Promise<object>}
   */
  async cancelBooking({ bookingId, userId }) {
    // 1. Fetch caller role & optional student profile
    const [userRows] = await db.query('SELECT id, role FROM users WHERE id = ?', [userId]);
    if (userRows.length === 0) {
      const err = new Error('Unauthorized caller.');
      err.statusCode = 403;
      throw err;
    }
    const caller = userRows[0];

    const [students] = await db.query(
      'SELECT id, usn FROM student_profiles WHERE user_id = ?',
      [userId]
    );
    const callerStudentId = students[0]?.id || null;

    // 2. Fetch booking metadata to construct Havender lock keys (re-verified FOR UPDATE inside tx)
    const [bookings] = await db.query('SELECT * FROM bookings WHERE id = ?', [bookingId]);
    if (bookings.length === 0) {
      const err = new Error('Booking not found.');
      err.statusCode = 404;
      throw err;
    }

    const bookingMeta = bookings[0];
    const bookingOwnerUserId = bookingMeta.user_id || userId;
    const tripId = bookingMeta.trip_id;
    const travelDate = formatDateOnly(bookingMeta.travel_date);
    const journeyDirection = bookingMeta.journey_direction;

    const studentLockKey = lockManager.getStudentLockKey(`U${bookingOwnerUserId}`, travelDate, journeyDirection);
    const tripLockKey = lockManager.getTripLockKey(tripId, travelDate);

    // 3. Execute ownership verification, booking row lock & cancellation inside transaction
    const cancelResult = await mutexManager.withLock(studentLockKey, async () => {
      return await mutexManager.withLock(tripLockKey, async () => {
        return await transactionManager.runInTransaction(async (conn) => {
          // Lock booking owner user row first (Havender Order 1), then booking & trip availability (Order 2)
          await conn.query('SELECT id FROM users WHERE id = ? FOR UPDATE', [bookingOwnerUserId]);

          const [lockedRows] = await conn.query(
            'SELECT * FROM bookings WHERE id = ? FOR UPDATE',
            [bookingId]
          );
          if (lockedRows.length === 0) {
            const err = new Error('Booking not found.');
            err.statusCode = 404;
            throw err;
          }

          const lockedBooking = lockedRows[0];
          const isOwner =
            (lockedBooking.user_id && Number(lockedBooking.user_id) === Number(userId)) ||
            (callerStudentId && Number(lockedBooking.student_id) === Number(callerStudentId));

          if (!isOwner && caller.role !== 'admin') {
            const err = new Error('You do not have permission to cancel this booking.');
            err.statusCode = 403;
            throw err;
          }

          if (lockedBooking.status === 'cancelled') {
            return {
              success: true,
              alreadyCancelled: true,
              tripId,
              travelDate,
              category: lockedBooking.category,
              message: 'Booking is already cancelled.',
            };
          }

          const category = lockedBooking.category;

          // Lock trip_availability row before updating
          await conn.query(
            'SELECT id FROM trip_availability WHERE trip_id = ? AND travel_date = ? FOR UPDATE',
            [tripId, travelDate]
          );

          // Mark booking cancelled
          await conn.query(`UPDATE bookings SET status = 'cancelled' WHERE id = ?`, [bookingId]);

          // Increment category capacity atomically
          let releaseSql = '';
          if (category === 'female') {
            releaseSql = `
              UPDATE trip_availability 
              SET female_booked = GREATEST(0, female_booked - 1),
                  female_available = LEAST(female_capacity, female_available + 1),
                  total_booked = GREATEST(0, total_booked - 1),
                  total_available = LEAST(total_capacity, total_available + 1),
                  version = version + 1
              WHERE trip_id = ? AND travel_date = ?
            `;
          } else if (category === 'male') {
            releaseSql = `
              UPDATE trip_availability 
              SET male_booked = GREATEST(0, male_booked - 1),
                  male_available = LEAST(male_capacity, male_available + 1),
                  total_booked = GREATEST(0, total_booked - 1),
                  total_available = LEAST(total_capacity, total_available + 1),
                  version = version + 1
              WHERE trip_id = ? AND travel_date = ?
            `;
          } else {
            releaseSql = `
              UPDATE trip_availability 
              SET faculty_booked = GREATEST(0, faculty_booked - 1),
                  faculty_available = LEAST(faculty_capacity, faculty_available + 1),
                  total_booked = GREATEST(0, total_booked - 1),
                  total_available = LEAST(total_capacity, total_available + 1),
                  version = version + 1
              WHERE trip_id = ? AND travel_date = ?
            `;
          }

          await conn.query(releaseSql, [tripId, travelDate]);

          const [tripRows] = await conn.query('SELECT route_id, driver_id FROM bus_trips WHERE id = ?', [tripId]);

          allocationMonitor.logEvent({
            type: 'BOOKING_CANCELLED',
            bookingId,
            userId: lockedBooking.user_id,
            studentId: lockedBooking.student_id,
            tripId,
            travelDate,
            category,
          });

          return {
            success: true,
            alreadyCancelled: false,
            bookingId,
            tripId,
            routeId: tripRows[0]?.route_id || lockedBooking.route_id || null,
            driverId: tripRows[0]?.driver_id || null,
            travelDate,
            category,
            journeyDirection: lockedBooking.journey_direction,
            message: 'Booking cancelled successfully. Capacity released back to university pool.',
          };
        });
      });
    });

    if (cancelResult.alreadyCancelled) {
      return cancelResult;
    }

    // 4. Trigger autonomous waitlist promotion for released capacity
    let promotionResult = null;
    try {
      promotionResult = await waitlistPromoter.promoteNextEligible({
        tripId,
        travelDate,
        category: cancelResult.category,
        journeyDirection,
      });
    } catch (promErr) {
      console.warn('[OS WAITLIST PROMOTION ERROR]', promErr.message);
    }

    return {
      ...cancelResult,
      promotion: promotionResult,
    };
  }
}

export const cancellationEngine = new CancellationEngine();
export default cancellationEngine;
