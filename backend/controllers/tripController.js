import pool from '../config/db.js';

// Get official timetable
export async function getTimetable(req, res) {
  try {
    const { route_id, day_type } = req.query;

    let query = `
      SELECT bt.id as trip_id, bt.trip_code, bt.trip_name, bt.trip_type,
             bt.departure_time, bt.arrival_time, bt.operating_days, bt.status,
             r.id as route_id, r.route_code, r.route_name, r.start_point, r.destination,
             b.bus_number, b.registration_number, b.total_seats,
             u.full_name as driver_name, d.contact_number as driver_contact
      FROM bus_trips bt
      JOIN routes r ON bt.route_id = r.id
      LEFT JOIN buses b ON bt.bus_id = b.id
      LEFT JOIN drivers d ON bt.driver_id = d.id
      LEFT JOIN users u ON d.user_id = u.id
      WHERE 1=1
    `;
    const params = [];

    if (route_id) {
      query += ' AND bt.route_id = ?';
      params.push(route_id);
    }

    if (day_type === 'saturday') {
      query += " AND (bt.operating_days LIKE '%Saturday%' OR bt.operating_days LIKE '%Sat%')";
    } else if (day_type === 'weekday') {
      query += " AND bt.operating_days != 'Saturday Only'";
    }

    query += ' ORDER BY bt.departure_time ASC, bt.trip_code ASC';

    const [trips] = await pool.query(query, params);

    return res.status(200).json({
      success: true,
      count: trips.length,
      data: trips,
    });
  } catch (error) {
    console.error('getTimetable error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve timetable.',
      error: error.message,
    });
  }
}

// Get all trips (for admin overview)
export async function getAllTrips(req, res) {
  try {
    const [trips] = await pool.query(
      `SELECT bt.*, r.route_code, r.route_name, b.bus_number, b.registration_number,
              d.driver_code, u.full_name as driver_name
       FROM bus_trips bt
       JOIN routes r ON bt.route_id = r.id
       LEFT JOIN buses b ON bt.bus_id = b.id
       LEFT JOIN drivers d ON bt.driver_id = d.id
       LEFT JOIN users u ON d.user_id = u.id
       ORDER BY bt.departure_time ASC`
    );

    return res.status(200).json({
      success: true,
      count: trips.length,
      data: trips,
    });
  } catch (error) {
    console.error('getAllTrips error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve trips.',
      error: error.message,
    });
  }
}

// Create new trip (Admin only)
export async function createTrip(req, res) {
  try {
    const {
      trip_code,
      trip_name,
      trip_type,
      route_id,
      bus_id,
      driver_id,
      departure_time,
      arrival_time,
      operating_days,
      status,
    } = req.body;

    if (!trip_code || !trip_name || !trip_type || !route_id || !departure_time || !arrival_time) {
      return res.status(400).json({
        success: false,
        message: 'Trip Code, Trip Name, Type, Route, Departure, and Arrival times are required.',
      });
    }

    const days = operating_days || (trip_code === 'TRIP_05' ? 'Saturday Only' : 'Mon-Fri');
    const tripStatus = status || 'scheduled';

    const [result] = await pool.query(
      `INSERT INTO bus_trips 
        (trip_code, trip_name, trip_type, route_id, bus_id, driver_id, departure_time, arrival_time, operating_days, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        trip_code.trim().toUpperCase(),
        trip_name.trim(),
        trip_type,
        route_id,
        bus_id || null,
        driver_id || null,
        departure_time,
        arrival_time,
        days,
        tripStatus,
      ]
    );

    const [newTrip] = await pool.query('SELECT * FROM bus_trips WHERE id = ?', [result.insertId]);

    return res.status(201).json({
      success: true,
      message: 'Trip scheduled successfully.',
      data: newTrip[0],
    });
  } catch (error) {
    console.error('createTrip error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create trip.',
      error: error.message,
    });
  }
}

// Update trip (Admin only)
export async function updateTrip(req, res) {
  try {
    const { id } = req.params;
    const {
      trip_code,
      trip_name,
      trip_type,
      route_id,
      bus_id,
      driver_id,
      departure_time,
      arrival_time,
      operating_days,
      status,
    } = req.body;

    const [existing] = await pool.query('SELECT * FROM bus_trips WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Trip not found.' });
    }

    const current = existing[0];

    await pool.query(
      `UPDATE bus_trips SET 
        trip_code = ?, trip_name = ?, trip_type = ?, route_id = ?, bus_id = ?,
        driver_id = ?, departure_time = ?, arrival_time = ?, operating_days = ?, status = ?
       WHERE id = ?`,
      [
        trip_code ? trip_code.trim().toUpperCase() : current.trip_code,
        trip_name ? trip_name.trim() : current.trip_name,
        trip_type || current.trip_type,
        route_id || current.route_id,
        bus_id !== undefined ? bus_id : current.bus_id,
        driver_id !== undefined ? driver_id : current.driver_id,
        departure_time || current.departure_time,
        arrival_time || current.arrival_time,
        operating_days || current.operating_days,
        status || current.status,
        id,
      ]
    );

    const [updated] = await pool.query('SELECT * FROM bus_trips WHERE id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: 'Trip updated successfully.',
      data: updated[0],
    });
  } catch (error) {
    console.error('updateTrip error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update trip.',
      error: error.message,
    });
  }
}

// Delete trip (Admin only)
export async function deleteTrip(req, res) {
  try {
    const { id } = req.params;

    const [existing] = await pool.query('SELECT id FROM bus_trips WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Trip not found.' });
    }

    await pool.query('DELETE FROM bus_trips WHERE id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: 'Trip deleted successfully.',
    });
  } catch (error) {
    console.error('deleteTrip error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete trip.',
      error: error.message,
    });
  }
}

// Driver assigned trips (Driver only)
export async function getDriverAssignedTrips(req, res) {
  try {
    const userId = req.user.id;

    // Get driver record
    const [drivers] = await pool.query('SELECT id FROM drivers WHERE user_id = ?', [userId]);
    if (drivers.length === 0) {
      return res.status(404).json({ success: false, message: 'Driver profile not linked to this user.' });
    }

    const driverId = drivers[0].id;

    const [trips] = await pool.query(
      `SELECT bt.*, r.route_code, r.route_name, r.start_point, r.destination,
              b.bus_number, b.registration_number, b.total_seats
       FROM bus_trips bt
       JOIN routes r ON bt.route_id = r.id
       LEFT JOIN buses b ON bt.bus_id = b.id
       WHERE bt.driver_id = ?
       ORDER BY bt.departure_time ASC`,
      [driverId]
    );

    // Also get ordered stops for each assigned trip's route
    for (let trip of trips) {
      const [stops] = await pool.query(
        `SELECT rs.stop_order, rs.scheduled_pickup_time, s.stop_name, s.landmark
         FROM route_stops rs
         JOIN stops s ON rs.stop_id = s.id
         WHERE rs.route_id = ?
         ORDER BY rs.stop_order ASC`,
        [trip.route_id]
      );
      trip.stops = stops;
    }

    return res.status(200).json({
      success: true,
      count: trips.length,
      data: trips,
    });
  } catch (error) {
    console.error('getDriverAssignedTrips error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve driver assigned trips.',
      error: error.message,
    });
  }
}

