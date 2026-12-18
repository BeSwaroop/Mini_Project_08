import pool from '../config/db.js';
import { searchTrips, sortTrips } from '../engines/dsa/index.js';

/**
 * Searches trips using actual MySQL records and sorts them using
 * the DSA Sorting Engine (Merge Sort or Quick Sort).
 */
export async function searchAndSortTrips(req, res) {
  try {
    const {
      source_stop_id,
      destination_stop_id,
      route_id,
      route_code,
      travel_date,
      journey_direction,
      departure_after,
      sort_algorithm = 'merge_sort', // 'merge_sort' or 'quick_sort'
      sort_by = 'departure_time',     // 'departure_time', 'available_seats', 'route_code'
      sort_order = 'asc',            // 'asc' or 'desc'
    } = req.body;

    // 1. Retrieve all trips with associated routes, buses, and sequenced stops
    const [trips] = await pool.query(
      `SELECT bt.*, r.route_code, r.route_name, r.start_point, r.destination,
              b.bus_number, b.registration_number, b.total_seats, b.female_seats, b.male_seats, b.faculty_seats,
              d.driver_code, u.full_name as driver_name
       FROM bus_trips bt
       JOIN routes r ON bt.route_id = r.id
       LEFT JOIN buses b ON bt.bus_id = b.id
       LEFT JOIN drivers d ON bt.driver_id = d.id
       LEFT JOIN users u ON d.user_id = u.id`
    );

    // Attach sequenced stops to each trip
    for (const trip of trips) {
      const [stops] = await pool.query(
        `SELECT rs.stop_id, rs.stop_order, rs.scheduled_pickup_time, s.stop_name, s.landmark
         FROM route_stops rs
         JOIN stops s ON rs.stop_id = s.id
         WHERE rs.route_id = ?
         ORDER BY rs.stop_order ASC`,
        [trip.route_id]
      );
      trip.stops = stops;
    }

    // 2. Fetch active confirmed bookings for the target travel date
    const targetDate = travel_date || new Date().toISOString().split('T')[0];
    const [bookings] = await pool.query(
      "SELECT id, student_id, trip_id, DATE_FORMAT(travel_date, '%Y-%m-%d') as travel_date, category, status FROM bookings WHERE travel_date = ? AND status = 'confirmed'",
      [targetDate]
    );

    // 3. Execute E2 DSA Search Engine filtering
    const filteredTrips = searchTrips(
      trips,
      {
        source_stop_id,
        destination_stop_id,
        route_id,
        route_code,
        travel_date: targetDate,
        journey_direction,
        departure_after,
      },
      bookings
    );

    // 4. Execute E2 DSA Sorting Engine (Merge Sort or Quick Sort)
    const { sorted, algorithm, metrics } = sortTrips(
      filteredTrips,
      sort_algorithm,
      sort_by,
      sort_order
    );

    return res.status(200).json({
      success: true,
      count: sorted.length,
      data: sorted,
      dsa: {
        engine: 'E2 — Trip Search & Sorting Engine',
        algorithm,
        metrics,
        criteria: {
          travel_date: targetDate,
          source_stop_id,
          destination_stop_id,
          journey_direction,
        },
      },
    });
  } catch (error) {
    console.error('searchAndSortTrips error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to execute trip search.',
      error: error.message,
    });
  }
}

