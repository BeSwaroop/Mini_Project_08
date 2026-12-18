/**
 * DRIVER CONTROLLER — MULTIPLE DRIVERS, FIXED ROUTE ASSIGNMENTS & STOP-WISE PASSENGER COUNTS
 * KLE Technological University — Dr. M. S. Sheshgiri Campus, Belagavi
 * Campus Transport & Slot Booking System
 */

import crypto from 'crypto';
import pool from '../config/db.js';
import bcrypt from 'bcryptjs';
import { formatDateOnly } from '../engines/dsa/index.js';
import { emitDriverAssignmentCommitted } from '../realtime/socketServer.js';
import { recordAdminAudit } from '../utils/auditLogger.js';

// ========================================================
// HELPER: Trip Overlap Detection
// ========================================================
/**
 * Checks whether assigning a driver or bus to targetTrip creates a scheduling conflict
 * with any other trip already assigned to that driver or bus.
 */
export async function checkSchedulingConflict(params = {}, dbClient = pool) {
  const tripId = params.tripId || params.trip_id;
  const driverId = params.driverId || params.driver_id;
  const busId = params.busId || params.bus_id;
  const departureTime = params.departureTime || params.departure_time;
  const arrivalTime = params.arrivalTime || params.arrival_time;
  const operatingDays = params.operatingDays || params.operating_days || 'Monday to Friday';

  // If no driver and no bus to check, no conflict
  if (!driverId && !busId) return { conflict: false, hasConflict: false };

  // Fetch all other scheduled trips assigned to this driver or bus
  const [existingTrips] = await dbClient.query(
    `SELECT bt.id, bt.trip_code, bt.trip_name, bt.departure_time, bt.arrival_time,
            bt.operating_days, bt.driver_id, bt.bus_id, r.route_code,
            u.full_name as driver_name, b.bus_number
     FROM bus_trips bt
     JOIN routes r ON bt.route_id = r.id
     LEFT JOIN drivers d ON bt.driver_id = d.id
     LEFT JOIN users u ON d.user_id = u.id
     LEFT JOIN buses b ON bt.bus_id = b.id
     WHERE bt.id != ? AND (bt.driver_id = ? OR bt.bus_id = ?)`,
    [tripId || 0, driverId || 0, busId || 0]
  );

  const daysOverlap = (daysA = '', daysB = '') => {
    if (daysA === 'Saturday Only' && daysB !== 'Saturday Only' && !daysB.includes('Sat')) return false;
    if (daysB === 'Saturday Only' && daysA !== 'Saturday Only' && !daysA.includes('Sat')) return false;
    return true; // Overlaps across standard week / Mon-Fri / Mon-Sat
  };

  const toSeconds = (tStr) => {
    if (!tStr) return 0;
    const parts = String(tStr).split(':').map(Number);
    return (parts[0] || 0) * 3600 + (parts[1] || 0) * 60 + (parts[2] || 0);
  };

  const newStart = toSeconds(departureTime);
  const newEnd = toSeconds(arrivalTime);

  for (const trip of existingTrips) {
    if (daysOverlap(operatingDays, trip.operating_days)) {
      const existStart = toSeconds(trip.departure_time);
      const existEnd = toSeconds(trip.arrival_time);

      // Overlap condition: startA < endB AND startB < endA
      if (newStart < existEnd && existStart < newEnd) {
        if (driverId && trip.driver_id === Number(driverId)) {
          return {
            conflict: true,
            hasConflict: true,
            type: 'driver',
            conflict_type: 'DRIVER_OVERLAP',
            message: `Conflict: Driver is already assigned to overlapping Trip ${trip.trip_code} (${trip.departure_time} - ${trip.arrival_time}, Route ${trip.route_code}).`,
            conflictingTrip: trip,
          };
        }
        if (busId && trip.bus_id === Number(busId)) {
          return {
            conflict: true,
            hasConflict: true,
            type: 'bus',
            conflict_type: 'BUS_OVERLAP',
            message: `Conflict: Bus ${trip.bus_number || busId} is already assigned to overlapping Trip ${trip.trip_code} (${trip.departure_time} - ${trip.arrival_time}, Route ${trip.route_code}).`,
            conflictingTrip: trip,
          };
        }
      }
    }
  }

  return { conflict: false, hasConflict: false };
}

// ========================================================
// 1. DRIVER SELF-PORTAL CONTROLLERS
// ========================================================

/**
 * Returns authenticated driver's profile, designated fixed route, and designated bus.
 */
export async function getDriverProfile(req, res) {
  try {
    const userId = req.user.id;

    const [drivers] = await pool.query(
      `SELECT d.*, u.full_name, u.email, u.phone,
              r.route_code as assigned_route_code, r.route_name as assigned_route_name,
              r.start_point as route_start, r.destination as route_destination,
              b.bus_number as assigned_bus_number, b.registration_number as assigned_bus_reg
       FROM drivers d
       JOIN users u ON d.user_id = u.id
       LEFT JOIN routes r ON d.assigned_route_id = r.id
       LEFT JOIN buses b ON d.assigned_bus_id = b.id
       WHERE d.user_id = ?`,
      [userId]
    );

    if (drivers.length === 0) {
      // If admin or faculty is evaluating the driver portal, fallback to first driver
      if (req.user.role === 'admin' || req.user.role === 'faculty') {
        const [fallback] = await pool.query(
          `SELECT d.*, u.full_name, u.email, u.phone,
                  r.route_code as assigned_route_code, r.route_name as assigned_route_name,
                  r.start_point as route_start, r.destination as route_destination,
                  b.bus_number as assigned_bus_number, b.registration_number as assigned_bus_reg
           FROM drivers d
           JOIN users u ON d.user_id = u.id
           LEFT JOIN routes r ON d.assigned_route_id = r.id
           LEFT JOIN buses b ON d.assigned_bus_id = b.id
           LIMIT 1`
        );
        if (fallback.length > 0) {
          return res.status(200).json({ success: true, data: fallback[0] });
        }
      }
      return res.status(404).json({ success: false, message: 'Driver profile not found.' });
    }

    return res.status(200).json({
      success: true,
      data: drivers[0],
    });
  } catch (error) {
    console.error('getDriverProfile error:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve driver profile.', error: error.message });
  }
}

/**
 * Returns ONLY the scheduled trips assigned to the authenticated driver.
 * A driver can never see other drivers' trips.
 */
export async function getDriverAssignedTrips(req, res) {
  try {
    const userId = req.user.id;

    // Resolve driver ID
    let [drivers] = await pool.query('SELECT id, assigned_route_id, is_active FROM drivers WHERE user_id = ?', [userId]);

    if (drivers.length === 0 && (req.user.role === 'admin' || req.user.role === 'faculty')) {
      const [fallback] = await pool.query('SELECT id, assigned_route_id, is_active FROM drivers LIMIT 1');
      if (fallback.length > 0) drivers = fallback;
    }

    if (drivers.length === 0) {
      return res.status(404).json({ success: false, message: 'Driver profile not linked to this user.' });
    }

    if (req.user.role === 'driver' && !drivers[0].is_active) {
      return res.status(403).json({
        success: false,
        message: 'Your driver profile is currently deactivated. Contact Campus Transport Office.',
      });
    }

    const driverId = drivers[0].id;
    const travelDate = req.query.travel_date ? formatDateOnly(req.query.travel_date) : formatDateOnly(new Date());

    // Query trips assigned strictly to this driver_id
    const [trips] = await pool.query(
      `SELECT bt.*, r.route_code, r.route_name, r.start_point, r.destination,
              b.bus_number, b.registration_number, b.total_seats, b.female_seats, b.male_seats, b.faculty_seats,
              (
                SELECT COUNT(*) 
                FROM bookings bk 
                WHERE bk.trip_id = bt.id 
                  AND bk.travel_date = ? 
                  AND bk.status = 'confirmed'
              ) AS confirmed_passengers,
              (
                SELECT COUNT(*) 
                FROM bookings bk 
                WHERE bk.trip_id = bt.id 
                  AND bk.travel_date = ? 
                  AND bk.status = 'confirmed' AND bk.category = 'female'
              ) AS female_passenger_count,
              (
                SELECT COUNT(*) 
                FROM bookings bk 
                WHERE bk.trip_id = bt.id 
                  AND bk.travel_date = ? 
                  AND bk.status = 'confirmed' AND bk.category = 'male'
              ) AS male_passenger_count,
              (
                SELECT COUNT(*) 
                FROM bookings bk 
                WHERE bk.trip_id = bt.id 
                  AND bk.travel_date = ? 
                  AND bk.status = 'confirmed' AND bk.category = 'faculty'
              ) AS faculty_passenger_count
       FROM bus_trips bt
       JOIN routes r ON bt.route_id = r.id
       LEFT JOIN buses b ON bt.bus_id = b.id
       WHERE bt.driver_id = ?
       ORDER BY bt.departure_time ASC`,
      [travelDate, travelDate, travelDate, travelDate, driverId]
    );

    // Fetch ordered stops for each trip and calculate available seats dynamically
    for (const trip of trips) {
      const [stops] = await pool.query(
        `SELECT rs.stop_order, rs.scheduled_pickup_time, s.id as stop_id, s.stop_name, s.landmark
         FROM route_stops rs
         JOIN stops s ON rs.stop_id = s.id
         WHERE rs.route_id = ?
         ORDER BY rs.stop_order ASC`,
        [trip.route_id]
      );
      trip.stops = stops;
      trip.capacity = Number(trip.total_seats) || 50;
      trip.confirmed_passengers = Number(trip.confirmed_passengers) || 0;
      trip.female_passenger_count = Number(trip.female_passenger_count) || 0;
      trip.male_passenger_count = Number(trip.male_passenger_count) || 0;
      trip.faculty_passenger_count = Number(trip.faculty_passenger_count) || 0;
      trip.available_seats = Math.max(0, trip.capacity - trip.confirmed_passengers);
    }

    return res.status(200).json({
      success: true,
      count: trips.length,
      travel_date: travelDate,
      data: trips,
    });
  } catch (error) {
    console.error('getDriverAssignedTrips error:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve driver assigned trips.', error: error.message });
  }
}

/**
 * Returns STOP-WISE passenger counts for a specific assigned trip and date.
 * Calculates exact count of confirmed bookings boarding at each stop using COUNT + GROUP BY.
 * Excludes cancelled, rejected, and waitlisted students.
 */
export async function getTripStopWisePassengerCounts(req, res) {
  try {
    const userId = req.user.id;
    const tripId = Number(req.params.tripId);
    const travelDate = req.query.travel_date ? formatDateOnly(req.query.travel_date) : formatDateOnly(new Date());

    // 1. Authorization Check: Ensure the trip belongs to this driver (or requester is Admin)
    const [trips] = await pool.query(
      `SELECT bt.*, r.route_code, r.route_name, r.start_point, r.destination,
              b.bus_number, b.total_seats, u.full_name as driver_name, d.id as driver_id
       FROM bus_trips bt
       JOIN routes r ON bt.route_id = r.id
       LEFT JOIN buses b ON bt.bus_id = b.id
       LEFT JOIN drivers d ON bt.driver_id = d.id
       LEFT JOIN users u ON d.user_id = u.id
       WHERE bt.id = ?`,
      [tripId]
    );

    if (trips.length === 0) {
      return res.status(404).json({ success: false, message: 'Trip not found.' });
    }

    const trip = trips[0];

    if (req.user.role === 'driver') {
      const [driverRows] = await pool.query('SELECT id FROM drivers WHERE user_id = ?', [userId]);
      const currentDriverId = driverRows[0]?.id;
      if (!currentDriverId || trip.driver_id !== currentDriverId) {
        return res.status(403).json({
          success: false,
          message: 'Access Denied: You are not authorized to view details for this trip.',
        });
      }
    }

    // 2. Fetch Transport Policies (Stop Skipping & Cutoff)
    const [policies] = await pool.query('SELECT policy_key, policy_value FROM transport_policies');
    const policyMap = {};
    policies.forEach((p) => { policyMap[p.policy_key] = p.policy_value; });

    const allowStopSkipping = policyMap['allow_stop_skipping'] === 'true';
    const cutoffMinutes = parseInt(policyMap['booking_cutoff_minutes'] || '15', 10);

    // Compute cutoff status
    let isPastCutoff = false;
    let departureDateTime = null;
    try {
      const depTime = trip.departure_time; // HH:MM:SS
      departureDateTime = new Date(`${travelDate}T${depTime}`);
      const cutoffTime = new Date(departureDateTime.getTime() - cutoffMinutes * 60 * 1000);
      isPastCutoff = Date.now() >= cutoffTime.getTime();
    } catch (e) {}

    // 3. Database Aggregation Query: Stop-wise passenger count with actual confirmed bookings
    const [stopsWithCounts] = await pool.query(
      `SELECT 
         rs.stop_order,
         rs.scheduled_pickup_time,
         s.id AS stop_id,
         s.stop_name,
         s.landmark,
         COUNT(b.id) AS confirmed_passenger_count,
         GROUP_CONCAT(CASE WHEN b.id IS NOT NULL THEN CONCAT(u.full_name, ' (', COALESCE(sp.usn, 'FACULTY'), ')') END SEPARATOR ', ') AS passenger_summary
       FROM route_stops rs
       JOIN stops s ON rs.stop_id = s.id
       JOIN bus_trips bt ON rs.route_id = bt.route_id
       LEFT JOIN bookings b ON b.trip_id = bt.id 
           AND b.pickup_stop_id = s.id 
           AND b.travel_date = ? 
           AND b.status = 'confirmed'
       LEFT JOIN student_profiles sp ON b.student_id = sp.id
       LEFT JOIN users u ON COALESCE(b.user_id, sp.user_id) = u.id
       WHERE bt.id = ?
       GROUP BY rs.stop_order, rs.scheduled_pickup_time, s.id, s.stop_name, s.landmark
       ORDER BY rs.stop_order ASC`,
      [travelDate, tripId]
    );

    const [catBreakdown] = await pool.query(
      `SELECT category, COUNT(*) AS cnt
       FROM bookings
       WHERE trip_id = ? AND travel_date = ? AND status = 'confirmed'
       GROUP BY category`,
      [tripId, travelDate]
    );
    let femaleCount = 0;
    let maleCount = 0;
    let facultyCount = 0;
    catBreakdown.forEach((c) => {
      if (c.category === 'female') femaleCount = Number(c.cnt) || 0;
      else if (c.category === 'male') maleCount = Number(c.cnt) || 0;
      else if (c.category === 'faculty') facultyCount = Number(c.cnt) || 0;
    });

    // 4. Fetch any recorded boarding status from stop_boarding_logs
    const [boardingLogs] = await pool.query(
      `SELECT stop_id, boarding_status, actual_boarding_count, completed_at
       FROM stop_boarding_logs
       WHERE trip_id = ? AND travel_date = ?`,
      [tripId, travelDate]
    );

    const boardingMap = {};
    boardingLogs.forEach((l) => { boardingMap[l.stop_id] = l; });

    // 5. Build Stop-Wise Status applying Stop-Skipping Policy
    let totalConfirmedPassengers = 0;

    const stopResults = stopsWithCounts.map((row) => {
      const count = Number(row.confirmed_passenger_count) || 0;
      totalConfirmedPassengers += count;

      const log = boardingMap[row.stop_id];
      const isBoardingCompleted = log?.boarding_status === 'completed';

      let statusLabel = 'Passengers waiting';
      let canSkip = false;

      if (isBoardingCompleted) {
        statusLabel = 'Boarding completed';
      } else if (count === 0) {
        if (allowStopSkipping && isPastCutoff) {
          statusLabel = 'No bookings — eligible to skip';
          canSkip = true;
        } else if (allowStopSkipping && !isPastCutoff) {
          statusLabel = 'No bookings (awaiting cutoff)';
        } else {
          statusLabel = 'No bookings — follow assigned route policy';
        }
      }

      return {
        stop_order: row.stop_order,
        stop_id: row.stop_id,
        stop_name: row.stop_name,
        landmark: row.landmark,
        scheduled_pickup_time: row.scheduled_pickup_time,
        confirmed_count: count,
        confirmed_passengers: count,
        actual_boarding_count: log?.actual_boarding_count || 0,
        passenger_summary: row.passenger_summary || '',
        status_label: statusLabel,
        can_skip: canSkip,
        eligible_to_skip: canSkip,
        is_zero_passenger: count === 0,
        is_boarding_completed: isBoardingCompleted,
        boarding_status: isBoardingCompleted ? 'completed' : 'pending',
      };
    });

    const totalSeats = Number(trip.total_seats) || 50;
    const availableSeats = Math.max(0, totalSeats - totalConfirmedPassengers);

    return res.status(200).json({
      success: true,
      trip: {
        id: trip.id,
        trip_code: trip.trip_code,
        trip_name: trip.trip_name,
        trip_type: trip.trip_type,
        route_id: trip.route_id,
        route_code: trip.route_code,
        route_name: trip.route_name,
        start_point: trip.start_point,
        destination: trip.destination,
        bus_number: trip.bus_number,
        total_seats: totalSeats,
        capacity: totalSeats,
        available_seats: availableSeats,
        departure_time: trip.departure_time,
        arrival_time: trip.arrival_time,
        travel_date: travelDate,
      },
      policy: {
        allow_stop_skipping: allowStopSkipping,
        booking_cutoff_minutes: cutoffMinutes,
        is_past_cutoff: isPastCutoff,
      },
      total_confirmed_passengers: totalConfirmedPassengers,
      totalConfirmed: totalConfirmedPassengers,
      total_passengers: totalConfirmedPassengers,
      female_passenger_count: femaleCount,
      male_passenger_count: maleCount,
      faculty_passenger_count: facultyCount,
      total_seats: totalSeats,
      capacity: totalSeats,
      available_seats: availableSeats,
      stops: stopResults,
      data: stopResults,
    });
  } catch (error) {
    console.error('getTripStopWisePassengerCounts error:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve stop-wise passenger count.', error: error.message });
  }
}

/**
 * Returns full passenger list for a specific trip and travel date.
 */
export async function getTripPassengerList(req, res) {
  try {
    const userId = req.user.id;
    const tripId = Number(req.params.tripId);
    const travelDate = req.query.travel_date ? formatDateOnly(req.query.travel_date) : formatDateOnly(new Date());

    const [trips] = await pool.query('SELECT id, driver_id FROM bus_trips WHERE id = ?', [tripId]);
    if (trips.length === 0) {
      return res.status(404).json({ success: false, message: 'Trip not found.' });
    }

    if (req.user.role === 'driver') {
      const [driverRows] = await pool.query('SELECT id, is_active FROM drivers WHERE user_id = ?', [userId]);
      const currentDriver = driverRows[0];
      if (!currentDriver || !currentDriver.is_active || trips[0].driver_id !== currentDriver.id) {
        return res.status(403).json({
          success: false,
          message: 'Access Denied: You are not authorized to view passenger records for this trip.',
        });
      }
    }

    const [passengers] = await pool.query(
      `SELECT b.id as booking_id, DATE_FORMAT(b.travel_date, '%Y-%m-%d') as travel_date,
              b.category, b.category as gender, b.created_at as booking_time,
              b.pickup_stop_id, b.pickup_stop_id as stop_id,
              COALESCE(sp.usn, 'FACULTY') AS usn, COALESCE(sp.department, 'Faculty') AS department, sp.semester,
              u.full_name, u.full_name as student_name,
              s.stop_name, s.stop_name as pickup_stop_name, s.landmark as pickup_landmark,
              rs.stop_order
       FROM bookings b
       LEFT JOIN student_profiles sp ON b.student_id = sp.id
       JOIN users u ON COALESCE(b.user_id, sp.user_id) = u.id
       JOIN bus_trips bt ON b.trip_id = bt.id
       LEFT JOIN stops s ON b.pickup_stop_id = s.id
       LEFT JOIN route_stops rs ON bt.route_id = rs.route_id AND b.pickup_stop_id = rs.stop_id
       WHERE b.trip_id = ? AND b.travel_date = ? AND b.status = 'confirmed'
       ORDER BY rs.stop_order ASC, b.created_at ASC`,
      [tripId, travelDate]
    );

    return res.status(200).json({
      success: true,
      trip_id: tripId,
      travel_date: travelDate,
      count: passengers.length,
      data: passengers,
    });
  } catch (error) {
    console.error('getTripPassengerList error:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve passenger list.', error: error.message });
  }
}

/**
 * Driver marks boarding status completed at a specific stop.
 */
export async function recordStopBoarding(req, res) {
  try {
    const userId = req.user.id;
    const tripId = Number(req.params.tripId);
    const stopId = Number(req.params.stopId);
    const { travel_date, actual_count } = req.body;
    const travelDate = travel_date ? formatDateOnly(travel_date) : formatDateOnly(new Date());

    let [drivers] = await pool.query('SELECT id, is_active FROM drivers WHERE user_id = ?', [userId]);
    if (drivers.length === 0 && (req.user.role === 'admin' || req.user.role === 'faculty')) {
      const [fallback] = await pool.query('SELECT id, is_active FROM drivers LIMIT 1');
      if (fallback.length > 0) drivers = fallback;
    }

    if (drivers.length === 0) {
      return res.status(403).json({ success: false, message: 'Only authorized drivers can record boarding logs.' });
    }

    const driverId = drivers[0].id;
    if (req.user.role === 'driver') {
      if (!drivers[0].is_active) {
        return res.status(403).json({ success: false, message: 'Deactivated drivers cannot record boarding.' });
      }
      const [tripCheck] = await pool.query('SELECT id, driver_id FROM bus_trips WHERE id = ?', [tripId]);
      if (tripCheck.length === 0) {
        return res.status(404).json({ success: false, message: 'Trip not found.' });
      }
      if (tripCheck[0].driver_id !== driverId) {
        return res.status(403).json({ success: false, message: 'Access Denied: Trip is not assigned to your driver account.' });
      }
    }

    await pool.query(
      `INSERT INTO stop_boarding_logs (trip_id, travel_date, stop_id, driver_id, boarding_status, actual_boarding_count)
       VALUES (?, ?, ?, ?, 'completed', ?)
       ON DUPLICATE KEY UPDATE 
         boarding_status = 'completed',
         actual_boarding_count = VALUES(actual_boarding_count),
         completed_at = CURRENT_TIMESTAMP`,
      [tripId, travelDate, stopId, driverId, actual_count || 0]
    );

    return res.status(200).json({
      success: true,
      message: 'Stop boarding status recorded successfully.',
      stop_id: stopId,
      trip_id: tripId,
      status: 'completed',
    });
  } catch (error) {
    console.error('recordStopBoarding error:', error);
    return res.status(500).json({ success: false, message: 'Failed to record stop boarding.', error: error.message });
  }
}

// ========================================================
// 2. ADMIN DRIVER & ROUTE ASSIGNMENT CONTROLLERS
// ========================================================

/**
 * Returns all drivers with fixed route, bus, trip counts, and status.
 */
export async function getAllDrivers(req, res) {
  try {
    const [drivers] = await pool.query(
      `SELECT d.id as driver_id, d.*, u.full_name, u.email, u.phone,
              u.account_status, u.must_change_password,
              r.route_code as assigned_route_code, r.route_name as assigned_route_name,
              b.bus_number as assigned_bus_number, b.registration_number as assigned_bus_reg,
              (SELECT COUNT(*) FROM bus_trips bt WHERE bt.driver_id = d.id) as assigned_trip_count,
              (SELECT COUNT(*) FROM bus_trips bt WHERE bt.driver_id = d.id) as assigned_trips_count
       FROM drivers d
       JOIN users u ON d.user_id = u.id
       LEFT JOIN routes r ON d.assigned_route_id = r.id
       LEFT JOIN buses b ON d.assigned_bus_id = b.id
       ORDER BY d.id ASC`
    );

    return res.status(200).json({
      success: true,
      count: drivers.length,
      data: drivers,
    });
  } catch (error) {
    console.error('getAllDrivers error:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve drivers.', error: error.message });
  }
}

/**
 * Creates a new driver account (user + driver profile) and optionally designates route/bus.
 * Enforces no shared default passwords: if no password is provided, provisions pending_setup + one-time token.
 */
export async function createDriver(req, res) {
  const conn = await pool.getConnection();
  try {
    const {
      full_name,
      email,
      password,
      phone,
      license_number,
      driver_code,
      experience_years,
      assigned_route_id,
      assigned_bus_id,
      status,
      auto_assign_trips = true,
      assign_all_route_trips,
    } = req.body;

    if (!full_name || !email) {
      return res.status(400).json({
        success: false,
        message: 'Driver Name and University Email are required.',
      });
    }

    const emailNormalized = email.trim().toLowerCase();
    const licenseNormalized = license_number && license_number.trim() ? license_number.trim().toUpperCase() : null;
    const phoneNormalized = phone && String(phone).trim() ? String(phone).trim() : null;

    await conn.beginTransaction();

    // Check unique email and license
    const [existEmail] = await conn.query('SELECT id FROM users WHERE LOWER(email) = ?', [emailNormalized]);
    if (existEmail.length > 0) {
      await conn.rollback();
      return res.status(409).json({ success: false, message: 'A user account with this email already exists.' });
    }

    if (licenseNormalized) {
      const [existLicense] = await conn.query('SELECT id FROM drivers WHERE license_number = ?', [licenseNormalized]);
      if (existLicense.length > 0) {
        await conn.rollback();
        return res.status(409).json({ success: false, message: 'A driver with this license number already exists.' });
      }
    }

    // Generate sequential driver_code (DRV-11, etc.) if omitted
    let finalDriverCode = driver_code && driver_code.trim() ? driver_code.trim().toUpperCase() : null;
    if (!finalDriverCode) {
      const [maxRows] = await conn.query('SELECT COALESCE(MAX(id), 0) + 1 AS next_num FROM drivers');
      finalDriverCode = `DRV-${String(Number(maxRows[0]?.next_num || 1)).padStart(2, '0')}`;
    }

    const [existCode] = await conn.query('SELECT id FROM drivers WHERE UPPER(driver_code) = ?', [finalDriverCode]);
    if (existCode.length > 0) {
      await conn.rollback();
      return res.status(409).json({ success: false, message: `Driver code ${finalDriverCode} already exists.` });
    }

    let passwordHash;
    let accountStatus = 'pending_setup';
    let mustChangePassword = true;
    let rawToken = null;
    let tokenHash = null;
    let tokenExpires = null;

    if (password && String(password).trim().length >= 8) {
      const salt = await bcrypt.genSalt(10);
      passwordHash = await bcrypt.hash(String(password), salt);
      accountStatus = 'active';
      mustChangePassword = false;
    } else {
      passwordHash = `!PENDING_SETUP_${crypto.randomBytes(24).toString('hex')}`;
      rawToken = crypto.randomBytes(8).toString('hex').toUpperCase();
      tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
      tokenExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
    }

    // 1. Insert user
    const [userRes] = await conn.query(
      `INSERT INTO users
         (email, password_hash, full_name, phone, role, account_status, must_change_password, password_reset_token_hash, password_reset_expires)
       VALUES (?, ?, ?, ?, 'driver', ?, ?, ?, ?)`,
      [emailNormalized, passwordHash, full_name.trim(), phoneNormalized, accountStatus, mustChangePassword, tokenHash, tokenExpires]
    );
    const userId = userRes.insertId;

    // 2. Insert driver profile
    const routeIdNum = assigned_route_id ? Number(assigned_route_id) : null;
    const busIdNum = assigned_bus_id ? Number(assigned_bus_id) : null;

    const [driverRes] = await conn.query(
      `INSERT INTO drivers (user_id, driver_code, license_number, contact_number, experience_years, status, assigned_route_id, assigned_bus_id, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, TRUE)`,
      [
        userId,
        finalDriverCode,
        licenseNormalized,
        phoneNormalized,
        Number(experience_years) || 0,
        status || 'available',
        routeIdNum,
        busIdNum,
      ]
    );
    const driverId = driverRes.insertId;

    // 3. Record route assignment & optional trips if route assigned
    let assignedTripsCount = 0;
    const shouldAutoAssignTrips = assign_all_route_trips !== undefined ? Boolean(assign_all_route_trips) : Boolean(auto_assign_trips);

    if (routeIdNum) {
      await conn.query(
        `INSERT INTO driver_route_assignments (driver_id, route_id, bus_id, assigned_by, is_active)
         VALUES (?, ?, ?, ?, TRUE)`,
        [driverId, routeIdNum, busIdNum, req.user?.id || null]
      );

      if (shouldAutoAssignTrips) {
        const [tripsOnRoute] = await conn.query('SELECT * FROM bus_trips WHERE route_id = ? FOR UPDATE', [routeIdNum]);
        for (const t of tripsOnRoute) {
          if (t.driver_id && t.driver_id !== driverId) continue;
          const conflictCheck = await checkSchedulingConflict({
            tripId: t.id,
            driverId,
            busId: busIdNum || t.bus_id,
            departureTime: t.departure_time,
            arrivalTime: t.arrival_time,
            operatingDays: t.operating_days,
          }, conn);
          if (!conflictCheck.conflict) {
            await conn.query(
              'UPDATE bus_trips SET driver_id = ?, bus_id = COALESCE(?, bus_id) WHERE id = ?',
              [driverId, busIdNum, t.id]
            );
            assignedTripsCount++;
          }
        }
      }
    }

    await recordAdminAudit({
      adminUserId: req.user?.id || null,
      actionType: 'CREATE_DRIVER',
      targetType: 'driver',
      targetId: driverId,
      summary: `Created driver ${full_name.trim()} (${finalDriverCode})`,
      details: { driver_code: finalDriverCode, email: emailNormalized, assigned_route_id: routeIdNum, assigned_bus_id: busIdNum },
    }, conn);

    await conn.commit();

    emitDriverAssignmentCommitted({
      event: 'DRIVER_CREATED',
      driver_id: driverId,
      route_id: routeIdNum,
      bus_id: busIdNum,
    });

    return res.status(201).json({
      success: true,
      message: `Driver ${full_name.trim()} (${finalDriverCode}) created successfully.`,
      driver_id: driverId,
      driver_code: finalDriverCode,
      user_id: userId,
      account_status: accountStatus,
      setup_token: rawToken,
      token_expires_at: tokenExpires ? tokenExpires.toISOString() : null,
      assigned_trips_count: assignedTripsCount,
    });
  } catch (error) {
    try { await conn.rollback(); } catch {}
    console.error('createDriver error:', error);
    return res.status(500).json({ success: false, message: 'Failed to create driver account.', error: error.message });
  } finally {
    conn.release();
  }
}

/**
 * Updates driver profile, identity (name/email), contact, license, and active status.
 */
export async function updateDriver(req, res) {
  const conn = await pool.getConnection();
  try {
    const driverId = Number(req.params.driverId);
    const {
      full_name,
      email,
      phone,
      contact_number,
      license_number,
      experience_years,
      status,
      is_active,
      assigned_route_id,
      assigned_bus_id,
    } = req.body;

    await conn.beginTransaction();

    const [drivers] = await conn.query(
      `SELECT d.*, u.email AS current_email, u.full_name AS current_name
       FROM drivers d JOIN users u ON d.user_id = u.id
       WHERE d.id = ? FOR UPDATE`,
      [driverId]
    );
    if (drivers.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Driver not found.' });
    }

    const driver = drivers[0];

    const resolvedPhone =
      phone !== undefined
        ? (phone && String(phone).trim() ? String(phone).trim() : null)
        : contact_number !== undefined
        ? (contact_number && String(contact_number).trim() ? String(contact_number).trim() : null)
        : driver.contact_number;

    const resolvedLicense =
      license_number !== undefined
        ? (license_number && String(license_number).trim() ? String(license_number).trim().toUpperCase() : null)
        : driver.license_number;

    if (resolvedLicense) {
      const [dupLic] = await conn.query('SELECT id FROM drivers WHERE license_number = ? AND id != ?', [resolvedLicense, driverId]);
      if (dupLic.length > 0) {
        await conn.rollback();
        return res.status(409).json({ success: false, message: 'Another driver already holds this license number.' });
      }
    }

    const resolvedEmail = email !== undefined && email.trim() ? email.trim().toLowerCase() : driver.current_email;
    if (resolvedEmail !== driver.current_email) {
      const [dupEmail] = await conn.query('SELECT id FROM users WHERE LOWER(email) = ? AND id != ?', [resolvedEmail, driver.user_id]);
      if (dupEmail.length > 0) {
        await conn.rollback();
        return res.status(409).json({ success: false, message: 'This email address is already registered to another user.' });
      }
    }

    const resolvedActive = is_active !== undefined ? Boolean(is_active) : Boolean(driver.is_active);

    await conn.query(
      `UPDATE drivers SET
        contact_number = ?,
        license_number = ?,
        experience_years = ?,
        status = ?,
        is_active = ?,
        assigned_route_id = ?,
        assigned_bus_id = ?
       WHERE id = ?`,
      [
        resolvedPhone,
        resolvedLicense,
        experience_years !== undefined ? Number(experience_years) || 0 : driver.experience_years,
        status !== undefined ? status : driver.status,
        resolvedActive,
        assigned_route_id !== undefined ? (assigned_route_id ? Number(assigned_route_id) : null) : driver.assigned_route_id,
        assigned_bus_id !== undefined ? (assigned_bus_id ? Number(assigned_bus_id) : null) : driver.assigned_bus_id,
        driverId,
      ]
    );

    const resolvedName = full_name !== undefined && full_name.trim() ? full_name.trim() : driver.current_name;
    await conn.query(
      `UPDATE users SET full_name = ?, email = ?, phone = ? WHERE id = ?`,
      [resolvedName, resolvedEmail, resolvedPhone, driver.user_id]
    );

    await recordAdminAudit({
      adminUserId: req.user?.id || null,
      actionType: 'UPDATE_DRIVER',
      targetType: 'driver',
      targetId: driverId,
      summary: `Updated driver profile ${resolvedName} (${driver.driver_code || `#${driverId}`})`,
      details: { email: resolvedEmail, is_active: resolvedActive, license_number: resolvedLicense },
    }, conn);

    await conn.commit();

    emitDriverAssignmentCommitted({
      event: 'DRIVER_UPDATED',
      driver_id: driverId,
    });

    return res.status(200).json({
      success: true,
      message: `Driver ${resolvedName} updated successfully.`,
    });
  } catch (error) {
    try { await conn.rollback(); } catch {}
    console.error('updateDriver error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update driver.', error: error.message });
  } finally {
    conn.release();
  }
}

/**
 * Admin: Issues a single-use password setup/reset token for a specific driver.
 */
export async function generateDriverSetupToken(req, res) {
  try {
    const driverId = Number(req.params.driverId);

    const [rows] = await pool.query(
      `SELECT d.id, d.driver_code, d.is_active, u.id AS user_id, u.email, u.full_name
       FROM drivers d
       JOIN users u ON d.user_id = u.id
       WHERE d.id = ?`,
      [driverId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Driver not found.' });
    }

    const driver = rows[0];
    const rawToken = crypto.randomBytes(8).toString('hex').toUpperCase();
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await pool.query(
      `UPDATE users
       SET password_reset_token_hash = ?, password_reset_expires = ?, must_change_password = TRUE
       WHERE id = ?`,
      [tokenHash, expiresAt, driver.user_id]
    );

    return res.status(200).json({
      success: true,
      message: `One-time setup token generated for ${driver.full_name} (${driver.driver_code || `ID #${driver.id}`}).`,
      driver_code: driver.driver_code,
      email: driver.email,
      setup_token: rawToken,
      expires_at: expiresAt.toISOString(),
    });
  } catch (error) {
    console.error('generateDriverSetupToken error:', error);
    return res.status(500).json({ success: false, message: 'Failed to generate driver setup token.' });
  }
}

/**
 * Assigns or reassigns a fixed route (and bus) to a driver transactionally.
 * Automatically releases previous other-route trip links and enforces overlap checks.
 */
export async function assignRouteToDriver(req, res) {
  const conn = await pool.getConnection();
  try {
    const driverId = Number(req.params.driverId);
    const { route_id, bus_id, auto_assign_trips, assign_all_route_trips } = req.body;
    const shouldAutoAssignTrips =
      assign_all_route_trips !== undefined
        ? Boolean(assign_all_route_trips)
        : auto_assign_trips !== undefined
        ? Boolean(auto_assign_trips)
        : true;

    if (!route_id) {
      return res.status(400).json({ success: false, message: 'Route ID is required.' });
    }

    const routeIdNum = Number(route_id);
    const busIdNum = bus_id ? Number(bus_id) : null;

    await conn.beginTransaction();

    const [drivers] = await conn.query(
      'SELECT d.*, u.full_name FROM drivers d JOIN users u ON d.user_id = u.id WHERE d.id = ? FOR UPDATE',
      [driverId]
    );
    if (drivers.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Driver not found.' });
    }

    const driver = drivers[0];
    if (!driver.is_active) {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        message: `${driver.full_name} is inactive. Activate this driver before assigning a route.`,
      });
    }

    const [routes] = await conn.query('SELECT * FROM routes WHERE id = ?', [routeIdNum]);
    if (routes.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Route not found.' });
    }

    const route = routes[0];
    const effectiveBusId = busIdNum || driver.assigned_bus_id || null;

    // 1. Update driver's designated fixed route & bus
    await conn.query(
      'UPDATE drivers SET assigned_route_id = ?, assigned_bus_id = COALESCE(?, assigned_bus_id) WHERE id = ?',
      [routeIdNum, busIdNum, driverId]
    );

    // 2. Deactivate previous route assignment history and record new one
    await conn.query('UPDATE driver_route_assignments SET is_active = FALSE WHERE driver_id = ?', [driverId]);
    await conn.query(
      `INSERT INTO driver_route_assignments (driver_id, route_id, bus_id, assigned_by, is_active)
       VALUES (?, ?, ?, ?, TRUE)`,
      [driverId, routeIdNum, effectiveBusId, req.user?.id || null]
    );

    // 3. Release any trips on OTHER routes previously held by this driver so fixed-route isolation remains clean
    await conn.query(
      'UPDATE bus_trips SET driver_id = NULL WHERE driver_id = ? AND route_id != ?',
      [driverId, routeIdNum]
    );

    // 4. Assign non-conflicting scheduled trips on the newly designated route
    let assignedTripsCount = 0;
    const skippedConflicts = [];
    if (shouldAutoAssignTrips) {
      const [tripsOnRoute] = await conn.query('SELECT * FROM bus_trips WHERE route_id = ? FOR UPDATE', [routeIdNum]);
      for (const t of tripsOnRoute) {
        if (t.driver_id && t.driver_id !== driverId) {
          skippedConflicts.push(`${t.trip_code}: already assigned to another driver`);
          continue;
        }

        const conflictCheck = await checkSchedulingConflict({
          tripId: t.id,
          driverId,
          busId: busIdNum || t.bus_id,
          departureTime: t.departure_time,
          arrivalTime: t.arrival_time,
          operatingDays: t.operating_days,
        }, conn);

        if (!conflictCheck.conflict) {
          await conn.query(
            `UPDATE bus_trips SET driver_id = ?, bus_id = COALESCE(?, bus_id) WHERE id = ?`,
            [driverId, busIdNum, t.id]
          );
          assignedTripsCount++;
        } else {
          skippedConflicts.push(`${t.trip_code}: ${conflictCheck.message}`);
        }
      }
    }

    await recordAdminAudit({
      adminUserId: req.user?.id || null,
      actionType: 'ASSIGN_DRIVER_ROUTE',
      targetType: 'driver',
      targetId: driverId,
      summary: `Assigned route ${route.route_code} (${route.route_name}) to ${driver.full_name}`,
      details: { previous_route_id: driver.assigned_route_id, new_route_id: routeIdNum, bus_id: effectiveBusId, assigned_trips_count: assignedTripsCount },
    }, conn);

    await conn.commit();

    emitDriverAssignmentCommitted({
      event: 'DRIVER_ROUTE_CHANGED',
      driver_id: driverId,
      route_id: routeIdNum,
      route_code: route.route_code,
      route_name: route.route_name,
      bus_id: effectiveBusId,
      assigned_trips_count: assignedTripsCount,
    });

    return res.status(200).json({
      success: true,
      message: `Fixed route ${route.route_code} (${route.route_name}) assigned to ${driver.full_name}.`,
      assigned_trips_count: assignedTripsCount,
      skipped_conflicts: skippedConflicts,
    });
  } catch (error) {
    try { await conn.rollback(); } catch {}
    console.error('assignRouteToDriver error:', error);
    return res.status(500).json({ success: false, message: 'Failed to assign route to driver.', error: error.message });
  } finally {
    conn.release();
  }
}

/**
 * Assigns a specific driver and bus to an individual scheduled trip with transactional overlap collision prevention.
 */
export async function assignTripDriverBus(req, res) {
  const conn = await pool.getConnection();
  try {
    const tripId = Number(req.params.tripId);
    const { driver_id, bus_id, allow_reassign = true } = req.body;

    await conn.beginTransaction();

    const [trips] = await conn.query('SELECT * FROM bus_trips WHERE id = ? FOR UPDATE', [tripId]);
    if (trips.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Trip not found.' });
    }

    const trip = trips[0];
    const targetDriverId = driver_id !== undefined ? (driver_id ? Number(driver_id) : null) : trip.driver_id;
    const targetBusId = bus_id !== undefined ? (bus_id ? Number(bus_id) : null) : trip.bus_id;

    if (targetDriverId) {
      const [drvRows] = await conn.query(
        'SELECT d.id, d.is_active, u.full_name FROM drivers d JOIN users u ON d.user_id = u.id WHERE d.id = ? FOR UPDATE',
        [targetDriverId]
      );
      if (drvRows.length === 0) {
        await conn.rollback();
        return res.status(404).json({ success: false, message: 'Selected driver does not exist.' });
      }
      if (!drvRows[0].is_active) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          message: `Cannot assign trip to inactive driver ${drvRows[0].full_name}.`,
        });
      }
      if (trip.driver_id && trip.driver_id !== targetDriverId && !allow_reassign) {
        await conn.rollback();
        return res.status(409).json({
          success: false,
          code: 'TRIP_ALREADY_ASSIGNED',
          message: 'This trip already has a different driver assigned. Enable reassignment to replace.',
        });
      }
    }

    // Validate Scheduling Conflicts (Overlap Prevention for both driver & bus)
    const conflictCheck = await checkSchedulingConflict({
      tripId,
      driverId: targetDriverId,
      busId: targetBusId,
      departureTime: trip.departure_time,
      arrivalTime: trip.arrival_time,
      operatingDays: trip.operating_days,
    }, conn);

    if (conflictCheck.conflict) {
      await conn.rollback();
      return res.status(409).json({
        success: false,
        code: conflictCheck.type,
        message: conflictCheck.message,
        conflictingTrip: conflictCheck.conflictingTrip,
      });
    }

    await conn.query(
      `UPDATE bus_trips SET driver_id = ?, bus_id = ? WHERE id = ?`,
      [targetDriverId, targetBusId, tripId]
    );

    await recordAdminAudit({
      adminUserId: req.user?.id || null,
      actionType: 'ASSIGN_TRIP_DRIVER_BUS',
      targetType: 'bus_trip',
      targetId: tripId,
      summary: `Updated ${trip.trip_code} driver/bus assignment (Driver #${targetDriverId || 'None'}, Bus #${targetBusId || 'None'})`,
      details: { previous_driver_id: trip.driver_id, new_driver_id: targetDriverId, previous_bus_id: trip.bus_id, new_bus_id: targetBusId },
    }, conn);

    await conn.commit();

    emitDriverAssignmentCommitted({
      event: 'TRIP_ASSIGNMENT_UPDATED',
      trip_id: tripId,
      driver_id: targetDriverId,
      bus_id: targetBusId,
      affected_driver_ids: [trip.driver_id, targetDriverId].filter(Boolean),
    });

    return res.status(200).json({
      success: true,
      message: 'Trip driver and bus assignment updated successfully.',
      trip_id: tripId,
      driver_id: targetDriverId,
      bus_id: targetBusId,
    });
  } catch (error) {
    try { await conn.rollback(); } catch {}
    console.error('assignTripDriverBus error:', error);
    return res.status(500).json({ success: false, message: 'Failed to assign trip driver and bus.', error: error.message });
  } finally {
    conn.release();
  }
}

/**
 * Returns all unassigned trips (trips missing a driver or bus).
 */
export async function getUnassignedTrips(req, res) {
  try {
    const [trips] = await pool.query(
      `SELECT bt.*, r.route_code, r.route_name, r.start_point, r.destination,
              b.bus_number, u.full_name as driver_name
       FROM bus_trips bt
       JOIN routes r ON bt.route_id = r.id
       LEFT JOIN buses b ON bt.bus_id = b.id
       LEFT JOIN drivers d ON bt.driver_id = d.id
       LEFT JOIN users u ON d.user_id = u.id
       WHERE bt.driver_id IS NULL OR bt.bus_id IS NULL
       ORDER BY bt.departure_time ASC`
    );

    return res.status(200).json({
      success: true,
      count: trips.length,
      data: trips,
    });
  } catch (error) {
    console.error('getUnassignedTrips error:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve unassigned trips.', error: error.message });
  }
}

/**
 * Returns transport policies (stop skipping policy and booking cutoff).
 */
export async function getTransportPolicies(req, res) {
  try {
    const [policies] = await pool.query('SELECT * FROM transport_policies');
    return res.status(200).json({ success: true, data: policies });
  } catch (error) {
    console.error('getTransportPolicies error:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve transport policies.', error: error.message });
  }
}

/**
 * Updates transport policies.
 */
export async function updateTransportPolicies(req, res) {
  try {
    const { allow_stop_skipping, booking_cutoff_minutes, require_admin_approval_for_skipping } = req.body;

    if (allow_stop_skipping !== undefined) {
      await pool.query(
        "UPDATE transport_policies SET policy_value = ? WHERE policy_key = 'allow_stop_skipping'",
        [String(allow_stop_skipping)]
      );
    }

    if (booking_cutoff_minutes !== undefined) {
      await pool.query(
        "UPDATE transport_policies SET policy_value = ? WHERE policy_key = 'booking_cutoff_minutes'",
        [String(booking_cutoff_minutes)]
      );
    }

    if (require_admin_approval_for_skipping !== undefined) {
      await pool.query(
        "UPDATE transport_policies SET policy_value = ? WHERE policy_key = 'require_admin_approval_for_skipping'",
        [String(require_admin_approval_for_skipping)]
      );
    }

    const [updated] = await pool.query('SELECT * FROM transport_policies');
    await recordAdminAudit({
      adminUserId: req.user?.id || null,
      actionType: 'UPDATE_TRANSPORT_POLICIES',
      targetType: 'policy',
      summary: 'Updated campus stop-skipping / cutoff policy',
      details: { allow_stop_skipping, booking_cutoff_minutes, require_admin_approval_for_skipping },
    });
    return res.status(200).json({
      success: true,
      message: 'Transport operational policies updated successfully.',
      data: updated,
    });
  } catch (error) {
    console.error('updateTransportPolicies error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update transport policies.', error: error.message });
  }
}

/**
 * Returns administrative audit log & driver route assignment history.
 */
export async function getAdminAuditLogs(req, res) {
  try {
    const [logs] = await pool.query(
      `SELECT l.*, u.full_name AS admin_name, u.email AS admin_email
       FROM admin_audit_logs l
       LEFT JOIN users u ON l.admin_user_id = u.id
       ORDER BY l.created_at DESC, l.id DESC
       LIMIT 50`
    );

    const [routeHistory] = await pool.query(
      `SELECT dra.*, d.driver_code, du.full_name AS driver_name,
              r.route_code, r.route_name, b.bus_number,
              au.full_name AS assigned_by_name
       FROM driver_route_assignments dra
       JOIN drivers d ON dra.driver_id = d.id
       JOIN users du ON d.user_id = du.id
       JOIN routes r ON dra.route_id = r.id
       LEFT JOIN buses b ON dra.bus_id = b.id
       LEFT JOIN users au ON dra.assigned_by = au.id
       ORDER BY dra.created_at DESC, dra.id DESC
       LIMIT 50`
    );

    return res.status(200).json({
      success: true,
      data: logs,
      route_history: routeHistory,
    });
  } catch (error) {
    console.error('getAdminAuditLogs error:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve audit logs.' });
  }
}

