/**
 * E1 OPERATING SYSTEMS ENGINE — AUTOMATED CONCURRENCY TEST SUITE
 * Complete 9-Scenario Concurrency & Invariant Verification Suite
 * KLE Technological University Bus Seat & Slot Booking System
 * 
 * Verifies all 9 OS engine acceptance test criteria using real asynchronous
 * concurrent execution via Promise.all.
 */

import db from '../../../config/db.js';
import { concurrentSlotAllocator } from '../allocation/concurrentSlotAllocator.js';
import { cancellationEngine } from '../cancellation/cancellationEngine.js';
import { waitlistPromoter } from '../promotion/waitlistPromoter.js';
import { idempotencyManager } from '../idempotency/idempotencyManager.js';
import { allocationMonitor } from '../monitoring/allocationMonitor.js';

/**
 * Helper to ensure a set of test students exist in student_profiles and users tables.
 */
async function ensureTestStudents(count = 50) {
  const students = [];

  for (let i = 1; i <= count; i++) {
    const padded = String(i).padStart(3, '0');
    const usn = `TEST${padded}`;
    const email = `test.student.${padded}@kletech.ac.in`;
    const gender = i % 2 === 1 ? 'female' : 'male';

    let [users] = await db.query('SELECT id FROM users WHERE email = ?', [email]);
    let userId = users[0]?.id;

    if (!userId) {
      const [insUser] = await db.query(
        `INSERT INTO users (email, password_hash, full_name, phone, role)
         VALUES (?, '$2a$10$wS2aB8E6wKq5g.yQv5n31ex8YwB1p9Y5d5a.0PjC7V3j7hR8XQ4jO', ?, '9845000000', 'student')`,
        [email, `Test Student ${padded}`]
      );
      userId = insUser.insertId;
    }

    let [profiles] = await db.query('SELECT id, gender FROM student_profiles WHERE user_id = ?', [userId]);
    let profileId = profiles[0]?.id;

    if (!profileId) {
      const [insProf] = await db.query(
        `INSERT INTO student_profiles (user_id, usn, department, semester, gender, default_pickup_stop_id)
         VALUES (?, ?, 'Computer Science and Engineering', 4, ?, 1)`,
        [userId, usn, gender]
      );
      profileId = insProf.insertId;
    }

    students.push({
      userId,
      studentId: profileId,
      usn,
      gender,
    });
  }

  return students;
}

/**
 * Creates or resets an isolated test trip for concurrency simulations.
 */
async function setupTestTrip({
  tripCode = 'SIM_TRIP_01',
  travelDate = '2026-11-28',
  totalCapacity = 40,
  femaleCapacity = 20,
  maleCapacity = 20,
  femalePreBooked = 0,
  malePreBooked = 0,
}) {
  // Check or create test bus
  let [buses] = await db.query("SELECT id FROM buses WHERE bus_number = 'TEST-BUS-01'");
  let busId = buses[0]?.id;

  if (!busId) {
    const [insBus] = await db.query(
      `INSERT INTO buses (bus_number, registration_number, total_seats, female_seats, male_seats, status)
       VALUES ('TEST-BUS-01', 'KA-22-TEST-0001', ?, ?, ?, 'active')`,
      [totalCapacity, femaleCapacity, maleCapacity]
    );
    busId = insBus.insertId;
  } else {
    await db.query(
      `UPDATE buses SET total_seats = ?, female_seats = ?, male_seats = ? WHERE id = ?`,
      [totalCapacity, femaleCapacity, maleCapacity, busId]
    );
  }

  // Check or create test trip
  let [trips] = await db.query('SELECT id FROM bus_trips WHERE trip_code = ?', [tripCode]);
  let tripId = trips[0]?.id;

  if (!tripId) {
    const [insTrip] = await db.query(
      `INSERT INTO bus_trips (trip_code, trip_name, trip_type, route_id, bus_id, departure_time, arrival_time, operating_days, status)
       VALUES (?, 'Concurrency Simulation Trip', 'morning_pickup', 1, ?, '07:45:00', '08:30:00', 'Mon-Fri', 'scheduled')`,
      [tripCode, busId]
    );
    tripId = insTrip?.insertId;
    if (!tripId) {
      const [refetch] = await db.query('SELECT id FROM bus_trips WHERE trip_code = ?', [tripCode]);
      tripId = refetch[0]?.id;
    }
  }

  // Reset bookings and waitlists for this trip
  await db.query('DELETE FROM bookings WHERE trip_id = ?', [tripId]);
  await db.query('DELETE FROM waitlists WHERE trip_id = ?', [tripId]);
  await db.query('DELETE FROM trip_availability WHERE trip_id = ?', [tripId]);

  // Seed trip_availability row
  const fAvail = femaleCapacity - femalePreBooked;
  const mAvail = maleCapacity - malePreBooked;
  const tAvail = fAvail + mAvail;

  await db.query(
    `INSERT INTO trip_availability 
     (trip_id, travel_date, total_capacity, total_booked, total_available,
      female_capacity, female_booked, female_available,
      male_capacity, male_booked, male_available, version)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
    [
      tripId, travelDate, totalCapacity, femalePreBooked + malePreBooked, tAvail,
      femaleCapacity, femalePreBooked, fAvail,
      maleCapacity, malePreBooked, mAvail,
    ]
  );

  return { tripId, busId, travelDate };
}

export async function runConcurrencyTests() {
  const results = [];

  console.log('\n======================================================');
  console.log('  E1 OS ENGINE — AUTOMATED CONCURRENCY TEST SUITE');
  console.log('  KLE Technological University — Belagavi Campus');
  console.log('======================================================\n');

  // Hermetically clean up previous simulation data
  const [simTrips] = await db.query("SELECT id FROM bus_trips WHERE trip_code LIKE 'SIM_TEST_%'");
  const simTripIds = simTrips.map((t) => t.id);
  if (simTripIds.length > 0) {
    await db.query('DELETE FROM bookings WHERE trip_id IN (?)', [simTripIds]);
    await db.query('DELETE FROM waitlists WHERE trip_id IN (?)', [simTripIds]);
    await db.query('DELETE FROM trip_availability WHERE trip_id IN (?)', [simTripIds]);
  }
  await db.query("DELETE FROM idempotency_keys WHERE idempotency_key LIKE 'IDEMP_KEY_%'");

  const students = await ensureTestStudents(50);

  // --------------------------------------------------------
  // TEST 1: 50 Students Competing for 40 Available Seats
  // --------------------------------------------------------
  {
    const testDate = '2026-11-21';
    console.log('[RUNNING TEST 1] 50 students, 40 seats (25 Female, 25 Male)...');
    const { tripId } = await setupTestTrip({
      tripCode: 'SIM_TEST_01',
      travelDate: testDate,
      totalCapacity: 40,
      femaleCapacity: 20,
      maleCapacity: 20,
    });

    const startTime = performance.now();
    // Fire all 50 requests simultaneously via Promise.all
    const promises = students.map((s) =>
      concurrentSlotAllocator.allocateSlot({
        userId: s.userId,
        tripId,
        travelDate: testDate,
        journeyDirection: 'morning_pickup',
      })
    );

    const outcomes = await Promise.all(promises);
    const durationMs = Math.round(performance.now() - startTime);

    const confirmed = outcomes.filter((o) => o.success);
    const categoryFull = outcomes.filter((o) => o.categoryFull);
    const femaleConfirmed = confirmed.filter((o) => o.booking?.category === 'female').length;
    const maleConfirmed = confirmed.filter((o) => o.booking?.category === 'male').length;

    // Verify database state
    const avail = await concurrentSlotAllocator.getAvailability(tripId, testDate);

    const passed =
      confirmed.length === 40 &&
      femaleConfirmed === 20 &&
      maleConfirmed === 20 &&
      categoryFull.length === 10 &&
      avail.female_available === 0 &&
      avail.male_available === 0 &&
      avail.total_available === 0 &&
      avail.female_booked === 20 &&
      avail.male_booked === 20;

    results.push({
      testNumber: 1,
      title: '50 Students, 40 Available Seats (25 F, 25 M)',
      passed,
      durationMs,
      metrics: {
        totalRequests: 50,
        confirmedCount: confirmed.length,
        femaleConfirmed,
        maleConfirmed,
        fullCategoryCount: categoryFull.length,
        finalFemaleAvailable: avail.female_available,
        finalMaleAvailable: avail.male_available,
        finalTotalAvailable: avail.total_available,
      },
      invariantVerification: {
        noOverbooking: confirmed.length <= 40,
        femaleInvariant: femaleConfirmed <= 20,
        maleInvariant: maleConfirmed <= 20,
        nonNegativeAvailability: avail.total_available >= 0,
      },
    });
  }

  // --------------------------------------------------------
  // TEST 2: 1 Remaining Female Seat, 20 Concurrent Female Requests
  // --------------------------------------------------------
  {
    const testDate = '2026-11-22';
    console.log('[RUNNING TEST 2] 1 remaining female seat, 20 concurrent female requests...');
    const { tripId } = await setupTestTrip({
      tripCode: 'SIM_TEST_02',
      travelDate: testDate,
      totalCapacity: 40,
      femaleCapacity: 20,
      maleCapacity: 20,
      femalePreBooked: 19, // Leaves exactly 1 female seat
      malePreBooked: 0,
    });

    const femaleStudents = students.filter((s) => s.gender === 'female').slice(0, 20);

    const startTime = performance.now();
    const promises = femaleStudents.map((s) =>
      concurrentSlotAllocator.allocateSlot({
        userId: s.userId,
        tripId,
        travelDate: testDate,
        journeyDirection: 'morning_pickup',
      })
    );

    const outcomes = await Promise.all(promises);
    const durationMs = Math.round(performance.now() - startTime);

    const confirmed = outcomes.filter((o) => o.success);
    const categoryFull = outcomes.filter((o) => o.categoryFull);
    const avail = await concurrentSlotAllocator.getAvailability(tripId, testDate);

    const passed =
      confirmed.length === 1 &&
      categoryFull.length === 19 &&
      avail.female_available === 0 &&
      avail.female_booked === 20;

    results.push({
      testNumber: 2,
      title: '1 Remaining Female Seat, 20 Concurrent Requests',
      passed,
      durationMs,
      metrics: {
        totalRequests: 20,
        confirmedCount: confirmed.length,
        categoryFullCount: categoryFull.length,
        finalFemaleAvailable: avail.female_available,
        finalFemaleBooked: avail.female_booked,
      },
      invariantVerification: {
        exactSingleAllocation: confirmed.length === 1,
        noFemaleOverbooking: avail.female_booked === 20,
        nonNegativeSeats: avail.female_available === 0,
      },
    });
  }

  // --------------------------------------------------------
  // TEST 3: 1 Remaining Male Seat, 20 Concurrent Male Requests
  // --------------------------------------------------------
  {
    const testDate = '2026-11-23';
    console.log('[RUNNING TEST 3] 1 remaining male seat, 20 concurrent male requests...');
    const { tripId } = await setupTestTrip({
      tripCode: 'SIM_TEST_03',
      travelDate: testDate,
      totalCapacity: 40,
      femaleCapacity: 20,
      maleCapacity: 20,
      femalePreBooked: 0,
      malePreBooked: 19, // Leaves exactly 1 male seat
    });

    const maleStudents = students.filter((s) => s.gender === 'male').slice(0, 20);

    const startTime = performance.now();
    const promises = maleStudents.map((s) =>
      concurrentSlotAllocator.allocateSlot({
        userId: s.userId,
        tripId,
        travelDate: testDate,
        journeyDirection: 'morning_pickup',
      })
    );

    const outcomes = await Promise.all(promises);
    const durationMs = Math.round(performance.now() - startTime);

    const confirmed = outcomes.filter((o) => o.success);
    const categoryFull = outcomes.filter((o) => o.categoryFull);
    const avail = await concurrentSlotAllocator.getAvailability(tripId, testDate);

    const passed =
      confirmed.length === 1 &&
      categoryFull.length === 19 &&
      avail.male_available === 0 &&
      avail.male_booked === 20;

    results.push({
      testNumber: 3,
      title: '1 Remaining Male Seat, 20 Concurrent Requests',
      passed,
      durationMs,
      metrics: {
        totalRequests: 20,
        confirmedCount: confirmed.length,
        categoryFullCount: categoryFull.length,
        finalMaleAvailable: avail.male_available,
        finalMaleBooked: avail.male_booked,
      },
      invariantVerification: {
        exactSingleAllocation: confirmed.length === 1,
        noMaleOverbooking: avail.male_booked === 20,
        nonNegativeSeats: avail.male_available === 0,
      },
    });
  }

  // --------------------------------------------------------
  // TEST 4: Same Student Submitting Multiple Simultaneous Requests
  // --------------------------------------------------------
  {
    const testDate = '2026-11-24';
    console.log('[RUNNING TEST 4] Same student, 5 simultaneous requests for same date/direction...');
    const { tripId } = await setupTestTrip({
      tripCode: 'SIM_TEST_04',
      travelDate: testDate,
      totalCapacity: 40,
    });

    const student = students[0];

    const startTime = performance.now();
    // 5 concurrent requests from the SAME student
    const promises = Array.from({ length: 5 }).map(() =>
      concurrentSlotAllocator
        .allocateSlot({
          userId: student.userId,
          tripId,
          travelDate: testDate,
          journeyDirection: 'morning_pickup',
        })
        .catch((err) => ({ error: true, message: err.message, code: err.code }))
    );

    const outcomes = await Promise.all(promises);
    const durationMs = Math.round(performance.now() - startTime);

    const successful = outcomes.filter((o) => o.success);
    const rejected = outcomes.filter((o) => o.error);

    // Verify DB records for this student on this date/direction
    const [dbBookings] = await db.query(
      `SELECT COUNT(*) as count FROM bookings 
       WHERE student_id = ? AND travel_date = ? AND journey_direction = 'morning_pickup' AND status = 'confirmed'`,
      [student.studentId, testDate]
    );

    const activeCount = Number(dbBookings[0]?.count) || 0;
    const passed = successful.length === 1 && activeCount === 1 && rejected.length === 4;

    results.push({
      testNumber: 4,
      title: 'Same Student Multiple Simultaneous Requests',
      passed,
      durationMs,
      metrics: {
        requestsSent: 5,
        confirmedCount: successful.length,
        rejectedConflicts: rejected.length,
        dbConfirmedBookings: activeCount,
      },
      invariantVerification: {
        singleActiveBookingEnforced: activeCount === 1,
        noDuplicateActiveSeats: successful.length === 1,
      },
    });
  }

  // --------------------------------------------------------
  // TEST 5: Repeated Request with Same Idempotency Key
  // --------------------------------------------------------
  {
    const testDate = '2026-11-25';
    console.log('[RUNNING TEST 5] Idempotency: same request repeated 4 times with same key...');
    const { tripId } = await setupTestTrip({
      tripCode: 'SIM_TEST_05',
      travelDate: testDate,
      totalCapacity: 40,
    });

    const student = students[1];
    const key = `IDEMP_KEY_TEST_5_${Date.now()}`;

    const startTime = performance.now();
    // 4 concurrent requests with identical idempotency key
    const promises = Array.from({ length: 4 }).map(() =>
      concurrentSlotAllocator.allocateSlot({
        userId: student.userId,
        tripId,
        travelDate: testDate,
        journeyDirection: 'morning_pickup',
        idempotencyKey: key,
      })
    );

    const outcomes = await Promise.all(promises);
    const durationMs = Math.round(performance.now() - startTime);

    const [dbBookings] = await db.query(
      `SELECT COUNT(*) as count FROM bookings 
       WHERE student_id = ? AND trip_id = ? AND travel_date = ?`,
      [student.studentId, tripId, testDate]
    );

    const bookingCount = Number(dbBookings[0]?.count) || 0;
    // All 4 responses should return the SAME booking ID
    const firstBookingId = outcomes[0]?.booking?.id;
    const allSameId = outcomes.every((o) => o?.booking?.id === firstBookingId);

    const passed = bookingCount === 1 && allSameId && outcomes.every((o) => o.success);

    results.push({
      testNumber: 5,
      title: 'Idempotent Duplicate Request Protection',
      passed,
      durationMs,
      metrics: {
        requestsSent: 4,
        distinctDbBookings: bookingCount,
        consistentBookingId: firstBookingId,
      },
      invariantVerification: {
        exactlyOneDbRecord: bookingCount === 1,
        identicalResponses: allSameId,
      },
    });
  }

  // --------------------------------------------------------
  // TEST 6: Cancellation Under Concurrent Booking Load
  // --------------------------------------------------------
  {
    const testDate = '2026-11-26';
    console.log('[RUNNING TEST 6] Cancellation concurrent with incoming booking attempts...');
    const { tripId } = await setupTestTrip({
      tripCode: 'SIM_TEST_06',
      travelDate: testDate,
      totalCapacity: 10,
      femaleCapacity: 5,
      maleCapacity: 5,
      malePreBooked: 0,
    });

    // Student A books first
    const initialBooking = await concurrentSlotAllocator.allocateSlot({
      userId: students[2].userId,
      tripId,
      travelDate: testDate,
      journeyDirection: 'morning_pickup',
    });

    const bookingId = initialBooking.booking.id;

    const startTime = performance.now();
    // While Student A cancels, 6 other male students attempt to book simultaneously
    const competingStudents = students.filter((s) => s.gender === 'male' && s.userId !== students[2].userId).slice(0, 6);

    const cancelPromise = cancellationEngine.cancelBooking({
      bookingId,
      userId: students[2].userId,
    });

    const bookPromises = competingStudents.map((s) =>
      concurrentSlotAllocator
        .allocateSlot({
          userId: s.userId,
          tripId,
          travelDate: testDate,
          journeyDirection: 'morning_pickup',
        })
        .catch((e) => ({ error: true, message: e.message }))
    );

    const [cancelRes, ...bookOutcomes] = await Promise.all([cancelPromise, ...bookPromises]);
    const durationMs = Math.round(performance.now() - startTime);

    const avail = await concurrentSlotAllocator.getAvailability(tripId, testDate);
    const confirmedCount = bookOutcomes.filter((o) => o.success).length;

    const passed =
      cancelRes.success &&
      avail.male_available >= 0 &&
      avail.male_booked <= 5 &&
      avail.total_available >= 0;

    results.push({
      testNumber: 6,
      title: 'Cancellation Under Concurrent Load',
      passed,
      durationMs,
      metrics: {
        cancellationSuccess: cancelRes.success,
        concurrentBookingsConfirmed: confirmedCount,
        finalMaleAvailable: avail.male_available,
        finalMaleBooked: avail.male_booked,
      },
      invariantVerification: {
        capacityConserved: avail.male_available + avail.male_booked === 5,
        nonNegativeAvailability: avail.male_available >= 0,
      },
    });
  }

  // --------------------------------------------------------
  // TEST 7: Waitlist Promotion Upon Cancellation (DSA Coordination)
  // --------------------------------------------------------
  {
    const testDate = '2026-11-27';
    console.log('[RUNNING TEST 7] Waitlist promotion upon cancellation using DSA queue...');
    const { tripId } = await setupTestTrip({
      tripCode: 'SIM_TEST_07',
      travelDate: testDate,
      totalCapacity: 2,
      femaleCapacity: 1,
      maleCapacity: 1,
      femalePreBooked: 0,
    });

    // Confirm booking for female Student 0
    const female1 = students.find((s) => s.gender === 'female');
    const female2 = students.filter((s) => s.gender === 'female')[1];

    // Seed female1 as holding the only confirmed seat
    const bookRes = await concurrentSlotAllocator.allocateSlot({
      userId: female1.userId,
      tripId,
      travelDate: testDate,
      journeyDirection: 'morning_pickup',
    });

    // Enroll female2 on waitlist position #1
    await db.query(
      `INSERT INTO waitlists (student_id, trip_id, travel_date, journey_direction, category, position, priority, is_urgent, status)
       VALUES (?, ?, ?, 'morning_pickup', 'female', 1, 0, FALSE, 'waiting')`,
      [female2.studentId, tripId, testDate]
    );

    const startTime = performance.now();
    // Cancel female1's seat — cancellation engine must auto-promote female2 via DSA engine!
    const cancelRes = await cancellationEngine.cancelBooking({
      bookingId: bookRes.booking.id,
      userId: female1.userId,
    });
    const durationMs = Math.round(performance.now() - startTime);

    // Verify female2 was promoted
    const [promotedRows] = await db.query(
      `SELECT * FROM waitlists WHERE student_id = ? AND trip_id = ? AND travel_date = ?`,
      [female2.studentId, tripId, testDate]
    );

    const [promotedBookings] = await db.query(
      `SELECT * FROM bookings WHERE student_id = ? AND trip_id = ? AND travel_date = ? AND status = 'confirmed'`,
      [female2.studentId, tripId, testDate]
    );

    const passed =
      cancelRes.success &&
      promotedRows[0]?.status === 'allocated' &&
      promotedBookings.length === 1;

    results.push({
      testNumber: 7,
      title: 'Waitlist Promotion via DSA FIFO Queue',
      passed,
      durationMs,
      metrics: {
        cancelledBookingId: bookRes.booking.id,
        promotedStudentUsn: female2.usn,
        waitlistFinalStatus: promotedRows[0]?.status,
        promotedConfirmedBookingId: promotedBookings[0]?.id,
      },
      invariantVerification: {
        waitlistStatusAllocated: promotedRows[0]?.status === 'allocated',
        newBookingConfirmed: promotedBookings.length === 1,
      },
    });
  }

  // --------------------------------------------------------
  // TEST 8: Database Failure & Transaction Rollback
  // --------------------------------------------------------
  {
    const testDate = '2026-11-28';
    console.log('[RUNNING TEST 8] Simulated transaction failure and rollback consistency...');
    const { tripId } = await setupTestTrip({
      tripCode: 'SIM_TEST_08',
      travelDate: testDate,
      totalCapacity: 40,
      femaleCapacity: 20,
      maleCapacity: 20,
    });

    const availBefore = await concurrentSlotAllocator.getAvailability(tripId, testDate);

    // Induce a constraint failure inside concurrent slot allocator
    let failed = false;
    const startTime = performance.now();
    try {
      await concurrentSlotAllocator.allocateSlot({
        userId: 999999, // Non-existent user
        tripId,
        travelDate: testDate,
        journeyDirection: 'morning_pickup',
      });
    } catch (e) {
      failed = true;
    }
    const durationMs = Math.round(performance.now() - startTime);

    const availAfter = await concurrentSlotAllocator.getAvailability(tripId, testDate);

    const passed =
      failed &&
      availBefore.total_available === availAfter.total_available &&
      availBefore.total_booked === availAfter.total_booked;

    results.push({
      testNumber: 8,
      title: 'Database Failure & Transaction Rollback',
      passed,
      durationMs,
      metrics: {
        errorEncountered: failed,
        totalAvailableBefore: availBefore.total_available,
        totalAvailableAfter: availAfter.total_available,
      },
      invariantVerification: {
        zeroCapacityLeak: availBefore.total_available === availAfter.total_available,
        fullRollbackRestored: availBefore.total_booked === availAfter.total_booked,
      },
    });
  }

  // --------------------------------------------------------
  // TEST 9: Multi-Worker / Multi-Client Concurrency Verification
  // --------------------------------------------------------
  {
    const testDate = '2026-11-29';
    console.log('[RUNNING TEST 9] Multi-client concurrent execution across isolated worker promises...');
    const { tripId } = await setupTestTrip({
      tripCode: 'SIM_TEST_09',
      travelDate: testDate,
      totalCapacity: 30,
      femaleCapacity: 15,
      maleCapacity: 15,
    });

    const testWorkers = students.slice(10, 40); // 30 students

    const startTime = performance.now();
    const promises = testWorkers.map((s) =>
      concurrentSlotAllocator.allocateSlot({
        userId: s.userId,
        tripId,
        travelDate: testDate,
        journeyDirection: 'morning_pickup',
      })
    );

    const outcomes = await Promise.all(promises);
    const durationMs = Math.round(performance.now() - startTime);

    const confirmed = outcomes.filter((o) => o.success);
    const avail = await concurrentSlotAllocator.getAvailability(tripId, testDate);

    const passed =
      confirmed.length === 30 &&
      avail.total_available === 0 &&
      avail.total_booked === 30;

    results.push({
      testNumber: 9,
      title: 'Multi-Client Concurrent Allocation Across Independent Workers',
      passed,
      durationMs,
      metrics: {
        workersLaunched: 30,
        confirmedCount: confirmed.length,
        finalTotalBooked: avail.total_booked,
        finalTotalAvailable: avail.total_available,
      },
      invariantVerification: {
        allSlotsSafelyAllocated: confirmed.length === 30,
        noUnderOrOverAllocation: avail.total_booked === 30,
      },
    });
  }

  const allPassed = results.every((r) => r.passed);

  console.log('\n======================================================');
  console.log(`  CONCURRENCY TEST SUITE COMPLETED: ${allPassed ? 'ALL 9 TESTS PASSED' : 'SOME TESTS FAILED'}`);
  console.log('======================================================\n');

  return {
    allPassed,
    totalTests: results.length,
    passedTests: results.filter((r) => r.passed).length,
    results,
  };
}

export default runConcurrencyTests;
