/**
 * E1 OPERATING SYSTEMS ENGINE — CORE ALLOCATION SERVICE
 * ConcurrentSlotAllocationEngine: Safe Transactional Seat & Slot Reservation
 * KLE Technological University Bus Seat & Slot Booking System
 * 
 * OS Concepts Demonstrated:
 * - Critical Section Protection
 * - Database Row-Level Locking (SELECT ... FOR UPDATE)
 * - ACID Transaction Atomicity & Rollback
 * - Invariant Preservation (Confirmed <= Capacity, Availability >= 0)
 * - Havender's Linear Lock Hierarchy (Deadlock Prevention)
 * - Mutual Exclusion Across Competing Async Requests
 */

import db from '../../../config/db.js';
import { transactionManager } from '../transactions/transactionManager.js';
import { mutexManager } from '../synchronization/mutexManager.js';
import { lockManager } from '../locking/lockManager.js';
import { idempotencyManager } from '../idempotency/idempotencyManager.js';
import { allocationMonitor } from '../monitoring/allocationMonitor.js';
import { checkActiveBookingRestriction, formatDateOnly } from '../../dsa/index.js';

export class ConcurrentSlotAllocationEngine {
  /**
   * Orchestrates the 10-step safe booking transaction under concurrency.
   * 
   * @param {object} params
   * @param {number} params.userId - Authenticated user ID from JWT
   * @param {number} params.tripId - Bus trip ID to reserve
   * @param {string} params.travelDate - YYYY-MM-DD
   * @param {string} params.journeyDirection - 'morning_pickup' | 'regular_return' | 'saturday_return'
   * @param {number} [params.pickupStopId] - Selected pickup stop along the route
   * @param {string} [params.idempotencyKey] - Optional deduplication key
   * @returns {Promise<object>} Allocation result
   */
  async allocateSlot(params) {
    const userId = params.userId || params.studentId;
    const tripId = params.tripId;
    const travelDate = params.travelDate;
    const journeyDirection = params.journeyDirection;
    const pickupStopId = params.pickupStopId || null;
    const idempotencyKey = params.idempotencyKey || null;

    const startTime = performance.now();
    allocationMonitor.requestStarted();
    const normTravelDate = formatDateOnly(travelDate);

    try {
      if (idempotencyKey) {
        return await mutexManager.withLock(`IDEMP:${idempotencyKey}`, async () => {
          return await this._executeAllocation({
            userId,
            tripId,
            travelDate: normTravelDate,
            journeyDirection,
            pickupStopId,
            idempotencyKey,
            startTime,
          });
        });
      }

      return await this._executeAllocation({
        userId,
        tripId,
        travelDate: normTravelDate,
        journeyDirection,
        pickupStopId,
        idempotencyKey: null,
        startTime,
      });
    } finally {
      const elapsed = Math.round(performance.now() - startTime);
      allocationMonitor.requestFinished(elapsed);
    }
  }

  async _executeAllocation({ userId, tripId, travelDate, journeyDirection, pickupStopId, idempotencyKey, startTime }) {
    // ----------------------------------------------------
    // STEP 0: IDEMPOTENCY CHECK
    // ----------------------------------------------------
    if (idempotencyKey) {
      const payload = { tripId, travelDate, journeyDirection };
      const idempCheck = await idempotencyManager.checkIdempotency(idempotencyKey, userId, payload);

      if (idempCheck.isDuplicate) {
        if (idempCheck.cachedResponse) {
          allocationMonitor.logEvent({
            type: 'IDEMPOTENT_REPLAY',
            idempotencyKey,
            userId,
          });
          return idempCheck.cachedResponse.body;
        }
      }

      await idempotencyManager.registerPending(idempotencyKey, userId, payload);
    }

      // ----------------------------------------------------
      // STEP 1: AUTHENTICATION & CATEGORY VERIFICATION (Student vs Faculty)
      // ----------------------------------------------------
      let user = null;
      let student = null;

      if (userId) {
        const [userRows] = await db.query(
          'SELECT id, role, full_name, account_status FROM users WHERE id = ?',
          [userId]
        );
        if (userRows.length > 0) {
          user = userRows[0];
        } else {
          // Support legacy unit tests passing student_profiles.id
          const [spFallback] = await db.query(
            `SELECT sp.id, sp.user_id, sp.usn, sp.gender, sp.default_pickup_stop_id,
                    u.role, u.full_name, u.account_status
             FROM student_profiles sp
             JOIN users u ON sp.user_id = u.id
             WHERE sp.id = ?`,
            [userId]
          );
          if (spFallback.length > 0) {
            student = spFallback[0];
            user = { id: student.user_id, role: student.role, full_name: student.full_name, account_status: student.account_status };
          }
        }
      }

      if (!user) {
        const err = new Error('Authenticated student or faculty user not found.');
        err.statusCode = 403;
        allocationMonitor.recordRejection('UNREGISTERED_USER', { userId });
        throw err;
      }

      if (user.account_status === 'inactive') {
        const err = new Error('Your account is inactive. Contact Campus Transport Office.');
        err.statusCode = 403;
        throw err;
      }

      let verifiedCategory = null;
      if (user.role === 'faculty') {
        // Faculty strictly consume faculty-reserved capacity, never student capacity
        verifiedCategory = 'faculty';
      } else if (user.role === 'student') {
        if (!student) {
          const [spRows] = await db.query(
            'SELECT id, user_id, usn, gender, default_pickup_stop_id FROM student_profiles WHERE user_id = ?',
            [user.id]
          );
          student = spRows[0] || null;
        }
        if (!student) {
          const err = new Error('Student profile not found for this account.');
          err.statusCode = 403;
          allocationMonitor.recordRejection('UNREGISTERED_STUDENT', { userId: user.id });
          throw err;
        }
        verifiedCategory = (student.gender || 'male').toLowerCase() === 'female' ? 'female' : 'male';
      } else {
        const err = new Error('Only registered students or faculty members can reserve bus seats.');
        err.statusCode = 403;
        allocationMonitor.recordRejection('UNAUTHORIZED_ROLE', { userId: user.id, role: user.role });
        throw err;
      }

      // ----------------------------------------------------
      // STEP 2: TRIP VALIDATION
      // ----------------------------------------------------
      const [trips] = await db.query(
        `SELECT bt.*, b.total_seats, b.female_seats, b.male_seats, b.faculty_seats, b.bus_number,
                r.route_code, r.route_name
         FROM bus_trips bt
         LEFT JOIN buses b ON bt.bus_id = b.id
         LEFT JOIN routes r ON bt.route_id = r.id
         WHERE bt.id = ?`,
        [tripId]
      );

      if (trips.length === 0) {
        const err = new Error(`Scheduled trip #${tripId} not found.`);
        err.statusCode = 404;
        allocationMonitor.recordRejection('TRIP_NOT_FOUND', { tripId });
        throw err;
      }

      const trip = trips[0];
      if (trip.status === 'cancelled') {
        const err = new Error('This scheduled bus trip has been cancelled by administration.');
        err.statusCode = 400;
        allocationMonitor.recordRejection('TRIP_CANCELLED', { tripId });
        throw err;
      }

      // Check Saturday operating day restriction (e.g. Trip 05 Saturday-only return)
      const dateObj = new Date(travelDate);
      const isSaturday = dateObj.getUTCDay() === 6;
      if (trip.operating_days === 'Saturday Only' && !isSaturday) {
        const err = new Error(`Trip ${trip.trip_code} operates strictly on Saturdays.`);
        err.statusCode = 400;
        allocationMonitor.recordRejection('SATURDAY_ONLY_RESTRICTION', { tripId, travelDate });
        throw err;
      }

      // Generate Havender Linear Hierarchy Lock Keys (User/Student -> Trip)
      const studentLockKey = lockManager.getStudentLockKey(`U${user.id}`, travelDate, journeyDirection);
      const tripLockKey = lockManager.getTripLockKey(tripId, travelDate);

      // ----------------------------------------------------
      // STEPS 3–9: CRITICAL SECTION INSIDE TRANSACTION
      // ----------------------------------------------------
      const executeAllocation = async () => {
        // Enforce Havender's Lock Order 1 (User/Student) then Order 2 (Trip Availability)
        return await mutexManager.withLock(studentLockKey, async () => {
          return await mutexManager.withLock(tripLockKey, async () => {
            return await transactionManager.runInTransaction(async (conn) => {

              // ------------------------------------------------
              // STEP 4 & 5: LOCK PARENT USER RECORD & VALIDATE RESTRICTION
              // Anchors cross-process serialization even when user has 0 bookings
              // ------------------------------------------------
              await conn.query('SELECT id FROM users WHERE id = ? FOR UPDATE', [user.id]);
              if (student) {
                await conn.query('SELECT id FROM student_profiles WHERE id = ? FOR UPDATE', [student.id]);
              }

              const [existingBookings] = await conn.query(
                `SELECT id, trip_id, travel_date, journey_direction, status 
                 FROM bookings 
                 WHERE user_id = ? OR (? IS NOT NULL AND student_id = ?)
                 FOR UPDATE`,
                [user.id, student ? student.id : null, student ? student.id : null]
              );

              const [existingWaitlists] = await conn.query(
                `SELECT id, trip_id, travel_date, journey_direction, status 
                 FROM waitlists 
                 WHERE user_id = ? OR (? IS NOT NULL AND student_id = ?)
                 FOR UPDATE`,
                [user.id, student ? student.id : null, student ? student.id : null]
              );

              const restriction = checkActiveBookingRestriction(
                existingBookings,
                existingWaitlists,
                travelDate,
                journeyDirection
              );

              if (!restriction.allowed) {
                allocationMonitor.recordConflict('SINGLE_ACTIVE_BOOKING_RESTRICTION', {
                  userId: user.id,
                  usn: student?.usn || user.role.toUpperCase(),
                  travelDate,
                  journeyDirection,
                });

                const conflictErr = new Error(restriction.reason);
                conflictErr.statusCode = 409;
                conflictErr.code = 'ACTIVE_BOOKING_RESTRICTION';
                throw conflictErr;
              }

              // ------------------------------------------------
              // STEP 6 & 7: LOCK TRIP AVAILABILITY RECORD (ROW LOCK)
              // ------------------------------------------------
              let [availRows] = await conn.query(
                `SELECT * FROM trip_availability 
                 WHERE trip_id = ? AND travel_date = ? 
                 FOR UPDATE`,
                [tripId, travelDate]
              );

              // Atomic cross-process initialization using INSERT IGNORE + FOR UPDATE
              if (availRows.length === 0) {
                const totalCap = Number(trip.total_seats) || 50;
                const facCap = trip.faculty_seats !== undefined && trip.faculty_seats !== null ? Number(trip.faculty_seats) : 5;
                const femaleCap = trip.female_seats !== undefined && trip.female_seats !== null
                  ? Number(trip.female_seats)
                  : Math.floor(Math.max(0, totalCap - facCap) * 0.4);
                const maleCap = trip.male_seats !== undefined && trip.male_seats !== null
                  ? Number(trip.male_seats)
                  : Math.max(0, totalCap - facCap - femaleCap);

                const [catCounts] = await conn.query(
                  `SELECT category, COUNT(*) as c FROM bookings 
                   WHERE trip_id = ? AND travel_date = ? AND status = 'confirmed'
                   GROUP BY category`,
                  [tripId, travelDate]
                );

                let fBooked = 0, mBooked = 0, facBooked = 0;
                catCounts.forEach((cc) => {
                  if (cc.category === 'female') fBooked = Number(cc.c) || 0;
                  else if (cc.category === 'male') mBooked = Number(cc.c) || 0;
                  else if (cc.category === 'faculty') facBooked = Number(cc.c) || 0;
                });

                await conn.query(
                  `INSERT IGNORE INTO trip_availability 
                   (trip_id, travel_date, total_capacity, total_booked, total_available,
                    female_capacity, female_booked, female_available,
                    male_capacity, male_booked, male_available,
                    faculty_capacity, faculty_booked, faculty_available, version)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
                  [
                    tripId,
                    travelDate,
                    totalCap,
                    fBooked + mBooked + facBooked,
                    Math.max(0, (femaleCap - fBooked) + (maleCap - mBooked) + (facCap - facBooked)),
                    femaleCap, fBooked, Math.max(0, femaleCap - fBooked),
                    maleCap, mBooked, Math.max(0, maleCap - mBooked),
                    facCap, facBooked, Math.max(0, facCap - facBooked),
                  ]
                );

                [availRows] = await conn.query(
                  `SELECT * FROM trip_availability 
                   WHERE trip_id = ? AND travel_date = ? 
                   FOR UPDATE`,
                  [tripId, travelDate]
                );
              }

              const availability = availRows[0];

              // ------------------------------------------------
              // STEP 8: CAPACITY INVARIANT CHECK
              // ------------------------------------------------
              const categoryAvailable =
                verifiedCategory === 'female'
                  ? availability.female_available
                  : verifiedCategory === 'male'
                  ? availability.male_available
                  : Number(availability.faculty_available ?? 0);

              if (categoryAvailable <= 0 || availability.total_available <= 0) {
                allocationMonitor.recordConflict('CATEGORY_CAPACITY_EXHAUSTED', {
                  tripId,
                  travelDate,
                  category: verifiedCategory,
                  femaleAvailable: availability.female_available,
                  maleAvailable: availability.male_available,
                  facultyAvailable: availability.faculty_available,
                });

                return {
                  success: false,
                  categoryFull: true,
                  category: verifiedCategory,
                  tripId,
                  tripCode: trip.trip_code,
                  travelDate,
                  journeyDirection,
                  message: `All ${verifiedCategory} seats are currently filled on ${trip.trip_code} for ${travelDate}. You are eligible to join the ${verifiedCategory} FIFO waitlist.`,
                  capacitySnapshot: {
                    femaleRemaining: availability.female_available,
                    maleRemaining: availability.male_available,
                    facultyRemaining: availability.faculty_available,
                    totalRemaining: availability.total_available,
                  },
                };
              }

              // ------------------------------------------------
              // STEP 9: ATOMIC ALLOCATION & DATABASE UPDATE
              // ------------------------------------------------
              let effectivePickupStopId = pickupStopId ? Number(pickupStopId) : null;
              if (effectivePickupStopId) {
                const [stopCheck] = await conn.query(
                  'SELECT stop_id FROM route_stops WHERE route_id = ? AND stop_id = ?',
                  [trip.route_id, effectivePickupStopId]
                );
                if (stopCheck.length === 0) effectivePickupStopId = null;
              }
              if (!effectivePickupStopId && student?.default_pickup_stop_id) {
                const [defCheck] = await conn.query(
                  'SELECT stop_id FROM route_stops WHERE route_id = ? AND stop_id = ?',
                  [trip.route_id, student.default_pickup_stop_id]
                );
                if (defCheck.length > 0) effectivePickupStopId = student.default_pickup_stop_id;
              }
              if (!effectivePickupStopId) {
                const [firstStop] = await conn.query(
                  'SELECT stop_id FROM route_stops WHERE route_id = ? ORDER BY stop_order ASC LIMIT 1',
                  [trip.route_id]
                );
                effectivePickupStopId = firstStop[0]?.stop_id || 1;
              }

              let bookingInsert;
              try {
                [bookingInsert] = await conn.query(
                  `INSERT INTO bookings 
                   (user_id, student_id, trip_id, route_id, pickup_stop_id, travel_date, journey_direction, category, status)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'confirmed')`,
                  [user.id, student ? student.id : null, tripId, trip.route_id, effectivePickupStopId, travelDate, journeyDirection, verifiedCategory]
                );
              } catch (insertErr) {
                if (insertErr.code === 'ER_DUP_ENTRY' || insertErr.code === '23505') {
                  const conflictErr = new Error(
                    `You already hold a confirmed booking for ${travelDate} in the ${journeyDirection.replace('_', ' ')} direction.`
                  );
                  conflictErr.statusCode = 409;
                  conflictErr.code = 'ACTIVE_BOOKING_RESTRICTION';
                  throw conflictErr;
                }
                throw insertErr;
              }

              const bookingId = bookingInsert.insertId;

              let updateSql = '';
              if (verifiedCategory === 'female') {
                updateSql = `
                  UPDATE trip_availability 
                  SET female_booked = female_booked + 1,
                      female_available = female_available - 1,
                      total_booked = total_booked + 1,
                      total_available = total_available - 1,
                      version = version + 1
                  WHERE trip_id = ? AND travel_date = ? AND female_available > 0 AND total_available > 0
                `;
              } else if (verifiedCategory === 'male') {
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

              const [updateResult] = await conn.query(updateSql, [tripId, travelDate]);

              if (updateResult.affectedRows === 0) {
                throw new Error('[OS RACE CONDITION PREVENTED] Available seat was allocated by another concurrent request.');
              }

              const newRemainingCategorySeats = categoryAvailable - 1;
              const newTotalAvail = availability.total_available - 1;

              const confirmation = {
                success: true,
                message: 'Seat successfully reserved under concurrent safety guard.',
                booking: {
                  id: bookingId,
                  user_id: user.id,
                  student_id: student ? student.id : null,
                  usn: student?.usn || 'FACULTY',
                  trip_id: tripId,
                  driver_id: trip.driver_id || null,
                  trip_code: trip.trip_code,
                  route_id: trip.route_id,
                  route_name: trip.route_name,
                  pickup_stop_id: effectivePickupStopId,
                  travel_date: travelDate,
                  journey_direction: journeyDirection,
                  category: verifiedCategory,
                  status: 'confirmed',
                  remaining_category_seats: newRemainingCategorySeats,
                  remaining_total_seats: newTotalAvail,
                },
                osEngine: {
                  engine: 'E1 Concurrent Slot Allocation Engine',
                  isolation: 'TRANSACTION_READ_COMMITTED + ROW_LOCKING',
                  concurrencyGuard: 'MUTEX_AND_FOR_UPDATE_AND_UNIQUE_CONSTRAINT',
                  havenderLockOrder: 'ORDER_1_USER -> ORDER_2_TRIP',
                },
              };

              allocationMonitor.recordConfirmation({
                bookingId,
                usn: student?.usn || 'FACULTY',
                tripCode: trip.trip_code,
                category: verifiedCategory,
                travelDate,
              });

              return confirmation;
            });
          });
        });
      };

      const result = await executeAllocation();

      // Record success in idempotency store
      if (idempotencyKey && result.success) {
        await idempotencyManager.recordSuccess(idempotencyKey, 201, result);
      }

      return result;
  }

  /**
   * Directly queries live availability from the trip_availability table.
   */
  async getAvailability(tripId, travelDate) {
    let [rows] = await db.query(
      'SELECT * FROM trip_availability WHERE trip_id = ? AND travel_date = ?',
      [tripId, travelDate]
    );

    if (rows.length === 0) {
      // Auto-query from bus master
      const [trips] = await db.query(
        `SELECT bt.*, b.total_seats, b.female_seats, b.male_seats, b.faculty_seats 
         FROM bus_trips bt 
         LEFT JOIN buses b ON bt.bus_id = b.id 
         WHERE bt.id = ?`,
        [tripId]
      );
      if (trips.length === 0) return null;
      const trip = trips[0];
      const total = Number(trip.total_seats) || 50;
      const faculty = trip.faculty_seats !== undefined && trip.faculty_seats !== null ? Number(trip.faculty_seats) : 5;
      const female = trip.female_seats !== undefined && trip.female_seats !== null ? Number(trip.female_seats) : Math.floor(Math.max(0, total - faculty) * 0.4);
      const male = trip.male_seats !== undefined && trip.male_seats !== null ? Number(trip.male_seats) : Math.max(0, total - faculty - female);

      const [catCounts] = await db.query(
        `SELECT category, COUNT(*) as c FROM bookings 
         WHERE trip_id = ? AND travel_date = ? AND status = 'confirmed'
         GROUP BY category`,
        [tripId, travelDate]
      );

      let fBooked = 0, mBooked = 0, facBooked = 0;
      catCounts.forEach((cc) => {
        if (cc.category === 'female') fBooked = Number(cc.c) || 0;
        else if (cc.category === 'male') mBooked = Number(cc.c) || 0;
        else if (cc.category === 'faculty') facBooked = Number(cc.c) || 0;
      });

      const fAvail = Math.max(0, female - fBooked);
      const mAvail = Math.max(0, male - mBooked);
      const facAvail = Math.max(0, faculty - facBooked);

      return {
        trip_id: tripId,
        travel_date: travelDate,
        total_capacity: total,
        total_booked: fBooked + mBooked + facBooked,
        total_available: fAvail + mAvail + facAvail,
        female_capacity: female,
        female_booked: fBooked,
        female_available: fAvail,
        male_capacity: male,
        male_booked: mBooked,
        male_available: mAvail,
        faculty_capacity: faculty,
        faculty_booked: facBooked,
        faculty_available: facAvail,
      };
    }

    return rows[0];
  }
}

export const concurrentSlotAllocator = new ConcurrentSlotAllocationEngine();
export default concurrentSlotAllocator;
