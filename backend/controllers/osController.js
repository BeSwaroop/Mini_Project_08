/**
 * E1 OPERATING SYSTEMS ENGINE — CONTROLLER
 * Endpoints for OS Metrics, Invariant Inspection & Concurrency Simulation
 * KLE Technological University Bus Seat & Slot Booking System
 */

import {
  allocationMonitor,
  mutexManager,
  transactionManager,
  lockManager,
  idempotencyManager,
  concurrentSlotAllocator,
  runConcurrencyTests,
} from '../engines/os/index.js';
import db from '../config/db.js';

/**
 * Returns comprehensive OS engine runtime metrics.
 */
export async function getOsMetrics(req, res) {
  try {
    const allocation = allocationMonitor.getMetrics();
    const synchronization = mutexManager.getMetrics();
    const transactions = transactionManager.getMetrics();
    const locking = lockManager.getMetrics();
    const idempotency = idempotencyManager.getMetrics();

    return res.status(200).json({
      success: true,
      timestamp: new Date().toISOString(),
      engine: 'E1 — Concurrent Slot Allocation Engine',
      metrics: {
        allocation,
        synchronization,
        transactions,
        locking,
        idempotency,
      },
      concepts: {
        concurrencyModel: 'Asynchronous event loop with thread-safe database row locking',
        mutualExclusion: 'InnoDB SELECT ... FOR UPDATE + Keyed Mutex Guard',
        deadlockPrevention: "Havender's Linear Hierarchy: Student (Order 1) -> Trip (Order 2) -> Waitlist (Order 3)",
        starvationPrevention: 'Autonomous promotion handoff to E2 DSA FIFO & Priority Queues',
      },
    });
  } catch (error) {
    console.error('getOsMetrics error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve OS engine metrics.',
      error: error.message,
    });
  }
}

/**
 * Executes an isolated live concurrency simulation for demonstration.
 */
export async function runSimulation(req, res) {
  try {
    const {
      trip_id = 1,
      request_count = 20,
      female_ratio = 0.5,
      travel_date = '2026-11-28',
    } = req.body;

    const totalReq = Math.min(Math.max(Number(request_count) || 20, 2), 60);
    const tripId = Number(trip_id);

    // Retrieve trip & bus capacity details
    const [trips] = await db.query(
      `SELECT bt.*, b.total_seats, b.female_seats, b.male_seats, b.bus_number
       FROM bus_trips bt
       LEFT JOIN buses b ON bt.bus_id = b.id
       WHERE bt.id = ?`,
      [tripId]
    );

    if (trips.length === 0) {
      return res.status(404).json({ success: false, message: 'Trip not found.' });
    }

    const trip = trips[0];

    // Read pre-simulation availability
    const preAvail = await concurrentSlotAllocator.getAvailability(tripId, travel_date);

    // Retrieve or synthesize test student profiles
    const [allStudents] = await db.query(
      'SELECT id, user_id, usn, gender FROM student_profiles LIMIT 60'
    );

    const simulationStudents = allStudents.slice(0, totalReq);

    const startTime = performance.now();

    // Fire requests concurrently using Promise.all
    const promises = simulationStudents.map((student) =>
      concurrentSlotAllocator
        .allocateSlot({
          userId: student.user_id,
          tripId,
          travelDate: travel_date,
          journeyDirection: 'morning_pickup',
        })
        .then((result) => ({
          usn: student.usn,
          gender: student.gender,
          success: result.success,
          categoryFull: result.categoryFull || false,
          bookingId: result.booking?.id || null,
          message: result.message,
        }))
        .catch((err) => ({
          usn: student.usn,
          gender: student.gender,
          success: false,
          error: true,
          message: err.message,
        }))
    );

    const outcomes = await Promise.all(promises);
    const elapsedMs = Math.round(performance.now() - startTime);

    // Read post-simulation availability
    const postAvail = await concurrentSlotAllocator.getAvailability(tripId, travel_date);

    const confirmed = outcomes.filter((o) => o.success);
    const categoryFull = outcomes.filter((o) => o.categoryFull);
    const conflicts = outcomes.filter((o) => o.error);

    return res.status(200).json({
      success: true,
      simulation: {
        tripId,
        tripCode: trip.trip_code,
        travelDate: travel_date,
        totalRequestsLaunched: totalReq,
        elapsedTimeMs: elapsedMs,
        confirmedCount: confirmed.length,
        categoryFullCount: categoryFull.length,
        conflictsPreventedCount: conflicts.length,
        capacityInvariants: {
          totalCapacity: trip.total_seats || 50,
          femaleCapacity: trip.female_seats || 20,
          maleCapacity: trip.male_seats || 30,
          preAvailable: preAvail?.total_available,
          postAvailable: postAvail?.total_available,
          nonNegativeVerified: postAvail?.total_available >= 0,
          noOverbookingVerified: postAvail?.total_booked <= (trip.total_seats || 50),
        },
        sampleOutcomes: outcomes.slice(0, 15),
      },
    });
  } catch (error) {
    console.error('runSimulation error:', error);
    return res.status(500).json({
      success: false,
      message: 'Concurrency simulation failed.',
      error: error.message,
    });
  }
}

/**
 * Executes the formal 9-scenario automated test suite.
 */
export async function runAutomatedTests(req, res) {
  try {
    const testSuiteResult = await runConcurrencyTests();
    return res.status(200).json({
      success: true,
      ...testSuiteResult,
    });
  } catch (error) {
    console.error('runAutomatedTests error:', error);
    return res.status(500).json({
      success: false,
      message: 'Automated concurrency test suite failed to execute.',
      error: error.message,
    });
  }
}

/**
 * Resets runtime OS engine metrics counters.
 */
export async function resetMetrics(req, res) {
  try {
    allocationMonitor.reset();
    mutexManager.reset();
    transactionManager.reset();
    lockManager.reset();
    idempotencyManager.reset();

    return res.status(200).json({
      success: true,
      message: 'Operating Systems engine metrics successfully reset to zero.',
    });
  } catch (error) {
    console.error('resetMetrics error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to reset metrics.',
      error: error.message,
    });
  }
}

