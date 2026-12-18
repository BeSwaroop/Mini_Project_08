/**
 * E1 OPERATING SYSTEMS ENGINE — WAITLIST PROMOTION
 * WaitlistPromoter: Atomic Coordination between E1 Concurrency and E2 DSA Waitlist
 * KLE Technological University Bus Seat & Slot Booking System
 * 
 * OS Concepts Demonstrated:
 * - Starvation Prevention & Fairness
 * - Atomic Handoff of Released Resources
 * - Coordination with Data Structures (FIFO Linked-List Queue & Priority Heap)
 */

import db from '../../../config/db.js';
import { transactionManager } from '../transactions/transactionManager.js';
import { mutexManager } from '../synchronization/mutexManager.js';
import { lockManager } from '../locking/lockManager.js';
import { allocationMonitor } from '../monitoring/allocationMonitor.js';
import { PriorityQueue, FIFOQueue, checkActiveBookingRestriction, formatDateOnly } from '../../dsa/index.js';

export class WaitlistPromoter {
  /**
   * Evaluates active waitlists and atomically promotes the next eligible student
   * into released capacity using the DSA queue ordering.
   * 
   * @param {object} params
   * @param {number} params.tripId
   * @param {string} params.travelDate
   * @param {string} params.category
   * @param {string} params.journeyDirection
   * @returns {Promise<{ promoted: boolean, student?: object, waitlistId?: number }>}
   */
  async promoteNextEligible({ tripId, travelDate, category, journeyDirection }) {
    const normTravelDate = formatDateOnly(travelDate);
    const tripLockKey = lockManager.getTripLockKey(tripId, normTravelDate);
    const waitlistLockKey = lockManager.getWaitlistLockKey(tripId, normTravelDate, category);

    return await mutexManager.withLock(tripLockKey, async () => {
      return await mutexManager.withLock(waitlistLockKey, async () => {
        return await transactionManager.runInTransaction(async (conn) => {
          // 1. Lock trip_availability first so concurrent promoters serialize cleanly
          const [availRows] = await conn.query(
            `SELECT * FROM trip_availability 
             WHERE trip_id = ? AND travel_date = ? 
             FOR UPDATE`,
            [tripId, normTravelDate]
          );

          const avail = availRows[0];
          const availableCount =
            category === 'female'
              ? avail?.female_available
              : category === 'male'
              ? avail?.male_available
              : avail?.faculty_available;

          if (!avail || (availableCount ?? 0) <= 0 || avail.total_available <= 0) {
            return { promoted: false, reason: 'No available capacity remaining to allocate.' };
          }

          const [tripMetaRows] = await conn.query('SELECT route_id, driver_id FROM bus_trips WHERE id = ?', [tripId]);
          const routeId = tripMetaRows[0]?.route_id || null;
          const driverId = tripMetaRows[0]?.driver_id || null;

          // 2. Fetch active waiting entries for this trip, date, and category with row locking
          const [waitlistRows] = await conn.query(
            `SELECT w.*, sp.usn, sp.user_id AS sp_user_id, sp.gender, sp.default_pickup_stop_id
             FROM waitlists w
             LEFT JOIN student_profiles sp ON w.student_id = sp.id
             WHERE w.trip_id = ? AND w.travel_date = ? AND w.category = ? AND w.status = 'waiting'
             ORDER BY w.priority DESC, w.created_at ASC, w.id ASC
             FOR UPDATE`,
            [tripId, normTravelDate, category]
          );

          if (waitlistRows.length === 0) {
            return { promoted: false, reason: 'No waiting entries in queue.' };
          }

          // 3. Feed into E2 DSA PriorityQueue (Max-Heap with FIFO tie-breaker)
          const pq = new PriorityQueue();
          waitlistRows.forEach((entry) => pq.enqueue(entry, entry.priority || 0));

          let promotedBookingId = null;
          let promotedCandidate = null;

          // 4. Pick first eligible candidate & allocate atomically
          while (!pq.isEmpty()) {
            const candidateEntry = pq.dequeue();
            if (!candidateEntry) break;

            const candidateUserId = candidateEntry.user_id || candidateEntry.sp_user_id;
            if (candidateUserId) {
              await conn.query('SELECT id FROM users WHERE id = ? FOR UPDATE', [candidateUserId]);
            }

            const [candidateBookings] = await conn.query(
              `SELECT id FROM bookings 
               WHERE (user_id = ? OR (? IS NOT NULL AND student_id = ?))
                 AND travel_date = ? AND journey_direction = ? AND status = 'confirmed'
               FOR UPDATE`,
              [candidateUserId, candidateEntry.student_id, candidateEntry.student_id, normTravelDate, journeyDirection]
            );

            if (candidateBookings.length > 0) {
              await conn.query(`UPDATE waitlists SET status = 'cancelled' WHERE id = ?`, [candidateEntry.id]);
              continue;
            }

            // Resolve pickup stop for stop-wise driver count synchronization
            let pickupStopId = candidateEntry.pickup_stop_id || candidateEntry.default_pickup_stop_id || null;
            if (pickupStopId && routeId) {
              const [sc] = await conn.query('SELECT stop_id FROM route_stops WHERE route_id = ? AND stop_id = ?', [routeId, pickupStopId]);
              if (sc.length === 0) pickupStopId = null;
            }
            if (!pickupStopId && routeId) {
              const [fs] = await conn.query('SELECT stop_id FROM route_stops WHERE route_id = ? ORDER BY stop_order ASC LIMIT 1', [routeId]);
              pickupStopId = fs[0]?.stop_id || null;
            }

            try {
              const [insertRes] = await conn.query(
                `INSERT INTO bookings (user_id, student_id, trip_id, route_id, pickup_stop_id, travel_date, journey_direction, category, status)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'confirmed')`,
                [candidateUserId, candidateEntry.student_id || null, tripId, routeId, pickupStopId, normTravelDate, journeyDirection, category]
              );
              promotedBookingId = insertRes.insertId;
              promotedCandidate = candidateEntry;
              break;
            } catch (dupErr) {
              if (dupErr.code === 'ER_DUP_ENTRY' || dupErr.code === '23505') {
                await conn.query(`UPDATE waitlists SET status = 'cancelled' WHERE id = ?`, [candidateEntry.id]);
                continue;
              }
              throw dupErr;
            }
          }

          if (!promotedCandidate || !promotedBookingId) {
            return { promoted: false, reason: 'No eligible candidates found in waitlist.' };
          }

          await conn.query(`UPDATE waitlists SET status = 'allocated' WHERE id = ?`, [promotedCandidate.id]);

          let updateSql = '';
          if (category === 'female') {
            updateSql = `
              UPDATE trip_availability 
              SET female_booked = female_booked + 1,
                  female_available = female_available - 1,
                  total_booked = total_booked + 1,
                  total_available = total_available - 1,
                  version = version + 1
              WHERE trip_id = ? AND travel_date = ? AND female_available > 0 AND total_available > 0
            `;
          } else if (category === 'male') {
            updateSql = `
              UPDATE trip_availability 
              SET male_booked = male_booked + 1,
                  male_available = male_available - 1,
                  total_booked = total_booked + 1,
                  total_available = total_available - 1,
                  version = version + 1
              WHERE trip_id = ? AND travel_date = ? AND male_available > 0 AND total_available > 0
            `;
          } else {
            updateSql = `
              UPDATE trip_availability 
              SET faculty_booked = faculty_booked + 1,
                  faculty_available = faculty_available - 1,
                  total_booked = total_booked + 1,
                  total_available = total_available - 1,
                  version = version + 1
              WHERE trip_id = ? AND travel_date = ? AND faculty_available > 0 AND total_available > 0
            `;
          }

          const [updRes] = await conn.query(updateSql, [tripId, normTravelDate]);
          if (updRes.affectedRows === 0) {
            throw new Error('[OS WAITLIST PROMOTION RACE] Available seat consumed concurrently.');
          }

          const promotedUserId = promotedCandidate.user_id || promotedCandidate.sp_user_id;

          allocationMonitor.logEvent({
            type: 'WAITLIST_PROMOTED',
            waitlistId: promotedCandidate.id,
            bookingId: promotedBookingId,
            userId: promotedUserId,
            studentId: promotedCandidate.student_id,
            usn: promotedCandidate.usn || 'FACULTY',
            category,
            tripId,
            travelDate: normTravelDate,
          });

          return {
            promoted: true,
            waitlistId: promotedCandidate.id,
            newBookingId: promotedBookingId,
            tripId,
            routeId,
            driverId,
            travelDate: normTravelDate,
            student: {
              id: promotedCandidate.student_id,
              user_id: promotedUserId,
              usn: promotedCandidate.usn || 'FACULTY',
              category,
            },
          };
        });
      });
    });
  }
}

export const waitlistPromoter = new WaitlistPromoter();
export default waitlistPromoter;
