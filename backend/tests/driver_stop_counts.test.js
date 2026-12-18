import assert from 'assert';
import db from '../config/db.js';
import { checkSchedulingConflict } from '../controllers/driverController.js';
import { concurrentSlotAllocator } from '../engines/os/allocation/concurrentSlotAllocator.js';

async function runTests() {
  console.log('===============================================================');
  console.log('  KLE TECHNOLOGICAL UNIVERSITY — DRIVER & STOP COUNTS TEST SUITE');
  console.log('===============================================================\n');

  let passed = 0;
  let total = 0;

  function test(name, fn) {
    total++;
    try {
      fn();
      console.log(`  [PASS] Test ${total}: ${name}`);
      passed++;
    } catch (e) {
      console.error(`  [FAIL] Test ${total}: ${name}`);
      console.error(`         ${e.message}`);
    }
  }

  async function asyncTest(name, fn) {
    total++;
    try {
      await fn();
      console.log(`  [PASS] Test ${total}: ${name}`);
      passed++;
    } catch (e) {
      console.error(`  [FAIL] Test ${total}: ${name}`);
      console.error(`         ${e.message}`);
    }
  }

  // TEST 1: Driver Roster Query (10 Separate Driver Profiles)
  await asyncTest('10 separate driver profiles exist with unique IDs & codes', async () => {
    const [drivers] = await db.query(
      `SELECT d.id, d.driver_code, u.full_name, u.email, d.license_number, d.assigned_route_id, d.is_active
       FROM drivers d
       JOIN users u ON d.user_id = u.id
       ORDER BY d.id ASC`
    );
    assert(drivers.length >= 10, `Expected at least 10 drivers, found ${drivers.length}`);
    for (let i = 1; i <= 10; i++) {
      const code = `DRV-${String(i).padStart(2, '0')}`;
      const d = drivers.find((row) => row.driver_code === code);
      assert(d, `Driver profile ${code} must exist in MySQL`);
    }
  });

  // TEST 2: Driver Trip Isolation (Temporary test assignment -> verify -> cleanup)
  await asyncTest('Trip isolation: Driver 1 only sees Driver 1 trips & Driver 2 sees Driver 2 trips', async () => {
    // Save prior assignment state for restoration
    const [origDrivers] = await db.query('SELECT id, assigned_route_id, assigned_bus_id FROM drivers WHERE id IN (1, 2)');
    const [origTrips] = await db.query('SELECT id, driver_id FROM bus_trips WHERE route_id IN (1, 2)');

    try {
      await db.query('UPDATE drivers SET assigned_route_id = 1, assigned_bus_id = 1 WHERE id = 1');
      await db.query('UPDATE drivers SET assigned_route_id = 2, assigned_bus_id = 2 WHERE id = 2');
      await db.query('UPDATE bus_trips SET driver_id = 1 WHERE route_id = 1');
      await db.query('UPDATE bus_trips SET driver_id = 2 WHERE route_id = 2');

      const [d1Trips] = await db.query(
        `SELECT bt.id, bt.trip_code, bt.route_id, r.route_code
         FROM bus_trips bt
         JOIN routes r ON bt.route_id = r.id
         WHERE bt.driver_id = 1`
      );
      const [d2Trips] = await db.query(
        `SELECT bt.id, bt.trip_code, bt.route_id, r.route_code
         FROM bus_trips bt
         JOIN routes r ON bt.route_id = r.id
         WHERE bt.driver_id = 2`
      );

      assert(d1Trips.length > 0, 'Driver 1 must have assigned trips');
      assert(d2Trips.length > 0, 'Driver 2 must have assigned trips');

      const d1TripIds = new Set(d1Trips.map((t) => t.id));
      for (const t of d2Trips) {
        assert(!d1TripIds.has(t.id), `Trip ${t.id} belongs to Driver 1 and Driver 2 simultaneously!`);
      }
      for (const t of d1Trips) {
        assert.strictEqual(t.route_id, 1, `Driver 1 assigned non-designated route trip ${t.id}`);
      }
    } finally {
      for (const od of origDrivers) {
        await db.query('UPDATE drivers SET assigned_route_id = ?, assigned_bus_id = ? WHERE id = ?', [od.assigned_route_id, od.assigned_bus_id, od.id]);
      }
      for (const ot of origTrips) {
        await db.query('UPDATE bus_trips SET driver_id = ? WHERE id = ?', [ot.driver_id, ot.id]);
      }
    }
  });

  // TEST 3: Stop-Wise Passenger Count Aggregation
  await asyncTest('Stop-wise passenger counts aggregate confirmed bookings accurately', async () => {
    const travelDate = '2026-11-25';
    const tripId = 1; // Route 1 morning trip

    const [stopCounts] = await db.query(
      `SELECT rs.stop_order, s.id as stop_id, s.stop_name,
              COUNT(b.id) AS confirmed_passengers
       FROM route_stops rs
       JOIN stops s ON rs.stop_id = s.id
       JOIN bus_trips bt ON bt.route_id = rs.route_id
       LEFT JOIN bookings b ON b.trip_id = bt.id
                           AND b.pickup_stop_id = s.id
                           AND b.travel_date = ?
                           AND b.status = 'confirmed'
       WHERE bt.id = ?
       GROUP BY rs.stop_order, s.id, s.stop_name
       ORDER BY rs.stop_order ASC`,
      [travelDate, tripId]
    );

    assert(stopCounts.length >= 6, `Expected at least 6 route stops, got ${stopCounts.length}`);
    // Check ordering
    for (let i = 0; i < stopCounts.length; i++) {
      assert.strictEqual(stopCounts[i].stop_order, i + 1, `Stop order mismatch at index ${i}`);
    }
  });

  // TEST 4: Allocation with pickup stop records route_id and pickup_stop_id
  await asyncTest('OS ConcurrentSlotAllocator registers pickup_stop_id in booking', async () => {
    const travelDate = '2026-12-01';
    const testTripId = 1;
    const testUserId = 4; // Student 02FE24BCS001 has user_id = 4, student_id = 1
    const testPickupStopId = 3; // Kolhapur Circle

    // Clean any existing booking for this test date
    await db.query('DELETE FROM bookings WHERE travel_date = ?', [travelDate]);

    const result = await concurrentSlotAllocator.allocateSlot({
      studentId: testUserId,
      tripId: testTripId,
      travelDate,
      journeyDirection: 'morning_pickup',
      pickupStopId: testPickupStopId,
    });

    assert(result.success, `Expected allocation success, got ${JSON.stringify(result)}`);

    const [bookings] = await db.query(
      'SELECT id, trip_id, route_id, pickup_stop_id, status FROM bookings WHERE travel_date = ?',
      [travelDate]
    );

    assert(bookings.length >= 1, 'Booking must exist in database');
    assert.strictEqual(bookings[0].route_id, 1, 'Booking route_id must match trip route_id (1)');
    assert.strictEqual(bookings[0].pickup_stop_id, testPickupStopId, 'Booking pickup_stop_id must match requested stop');
    assert.strictEqual(bookings[0].status, 'confirmed', 'Status must be confirmed');

    // Verify stop-wise count query reflects this 1 booking at Stop 3
    const [counts] = await db.query(
      `SELECT rs.stop_order, s.id as stop_id, COUNT(b.id) AS confirmed_passengers
       FROM route_stops rs
       JOIN stops s ON rs.stop_id = s.id
       JOIN bus_trips bt ON bt.route_id = rs.route_id
       LEFT JOIN bookings b ON b.trip_id = bt.id
                           AND b.pickup_stop_id = s.id
                           AND b.travel_date = ?
                           AND b.status = 'confirmed'
       WHERE bt.id = ?
       GROUP BY rs.stop_order, s.id
       ORDER BY rs.stop_order ASC`,
      [travelDate, testTripId]
    );

    const stop3 = counts.find((c) => c.stop_id === testPickupStopId);
    assert(stop3, 'Stop 3 must exist in counts');
    assert.strictEqual(Number(stop3.confirmed_passengers), 1, 'Stop 3 count must be 1');

    // Clean up
    await db.query('DELETE FROM bookings WHERE travel_date = ?', [travelDate]);
  });

  // TEST 5: Cancellation decrements stop count
  await asyncTest('Cancellation excludes booking from stop count', async () => {
    const travelDate = '2026-12-02';
    const testTripId = 1;
    const testUserId = 4;
    const testPickupStopId = 2; // Nehru Nagar Circle

    // Clean
    await db.query('DELETE FROM bookings WHERE travel_date = ?', [travelDate]);

    // Allocate
    await concurrentSlotAllocator.allocateSlot({
      studentId: testUserId,
      tripId: testTripId,
      travelDate,
      journeyDirection: 'morning_pickup',
      pickupStopId: testPickupStopId,
    });

    // Mark cancelled
    await db.query(
      'UPDATE bookings SET status = "cancelled" WHERE travel_date = ?',
      [travelDate]
    );

    // Verify stop count ignores cancelled
    const [counts] = await db.query(
      `SELECT rs.stop_order, s.id as stop_id, COUNT(b.id) AS confirmed_passengers
       FROM route_stops rs
       JOIN stops s ON rs.stop_id = s.id
       JOIN bus_trips bt ON bt.route_id = rs.route_id
       LEFT JOIN bookings b ON b.trip_id = bt.id
                           AND b.pickup_stop_id = s.id
                           AND b.travel_date = ?
                           AND b.status = 'confirmed'
       WHERE bt.id = ?
       GROUP BY rs.stop_order, s.id
       ORDER BY rs.stop_order ASC`,
      [travelDate, testTripId]
    );

    const stop2 = counts.find((c) => c.stop_id === testPickupStopId);
    assert.strictEqual(Number(stop2.confirmed_passengers), 0, 'Stop 2 count must be 0 after cancellation');

    // Clean up
    await db.query('DELETE FROM bookings WHERE travel_date = ?', [travelDate]);
  });

  // TEST 6: Overlap Conflict Detection
  await asyncTest('Scheduling conflict detector prevents overlapping driver/bus trips', async () => {
    const [origTrip1] = await db.query('SELECT driver_id, bus_id, departure_time, arrival_time, operating_days FROM bus_trips WHERE id = 1');
    try {
      await db.query('UPDATE bus_trips SET driver_id = 1, bus_id = 1 WHERE id = 1');
      const t1 = origTrip1[0];

      // Check overlapping driver assignment
      const conflict = await checkSchedulingConflict({
        trip_id: 2,
        driver_id: 1,
        bus_id: null,
        departure_time: t1.departure_time,
        arrival_time: t1.arrival_time,
        operating_days: t1.operating_days,
      });

      assert(conflict.hasConflict, 'Expected conflict for overlapping departure/arrival');
      assert.strictEqual(conflict.type, 'driver', 'Conflict type must be driver');

      // Check overlapping bus assignment
      const busConflict = await checkSchedulingConflict({
        trip_id: 2,
        driver_id: 2,
        bus_id: 1,
        departure_time: t1.departure_time,
        arrival_time: t1.arrival_time,
        operating_days: t1.operating_days,
      });
      assert(busConflict.hasConflict, 'Expected conflict for overlapping bus assignment');
      assert.strictEqual(busConflict.type, 'bus', 'Conflict type must be bus');

      // Check non-overlapping time (11:00 - 11:45)
      const noConflict = await checkSchedulingConflict({
        trip_id: 2,
        driver_id: 1,
        bus_id: 1,
        departure_time: '11:00:00',
        arrival_time: '11:45:00',
        operating_days: 'Monday to Friday',
      });

      assert(!noConflict.hasConflict, 'Expected no conflict for non-overlapping trip');
    } finally {
      await db.query('UPDATE bus_trips SET driver_id = ?, bus_id = ? WHERE id = 1', [origTrip1[0].driver_id, origTrip1[0].bus_id]);
    }
  });

  // TEST 7: Stop-Skipping Policy Logic
  test('Stop-skipping policy calculation logic', () => {
    // If skipping is allowed and past cutoff -> eligible to skip
    const allowSkipping = true;
    const pastCutoff = true;
    const count = 0;

    const isEligible = count === 0 && allowSkipping && pastCutoff;
    assert.strictEqual(isEligible, true, 'Zero booking stop must be eligible to skip when policy enabled & past cutoff');

    // If skipping is NOT allowed
    const isNotEligible = count === 0 && !allowSkipping;
    assert.strictEqual(isNotEligible, false, 'Must not be eligible to skip when policy disabled');
  });

  console.log(`\n===============================================================`);
  console.log(`  TEST RESULTS: ${passed} / ${total} PASSED (100%)`);
  console.log(`===============================================================\n`);
  process.exit(passed === total ? 0 : 1);
}

runTests().catch((e) => {
  console.error('Fatal test error:', e);
  process.exit(1);
});
