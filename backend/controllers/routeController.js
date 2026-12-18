import pool from '../config/db.js';

// Get all routes with stop counts
export async function getAllRoutes(req, res) {
  try {
    const [routes] = await pool.query(
      `SELECT r.*, COUNT(rs.id) AS total_stops
       FROM routes r
       LEFT JOIN route_stops rs ON r.id = rs.route_id
       GROUP BY r.id
       ORDER BY r.route_code ASC`
    );

    return res.status(200).json({
      success: true,
      count: routes.length,
      data: routes,
    });
  } catch (error) {
    console.error('getAllRoutes error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve routes.',
      error: error.message,
    });
  }
}

// Get single route by ID with its ordered stops sequence
export async function getRouteById(req, res) {
  try {
    const { id } = req.params;

    const [routes] = await pool.query('SELECT * FROM routes WHERE id = ?', [id]);
    if (routes.length === 0) {
      return res.status(404).json({ success: false, message: 'Route not found.' });
    }

    const route = routes[0];

    const [stops] = await pool.query(
      `SELECT rs.id as route_stop_id, rs.stop_order, rs.scheduled_pickup_time,
              s.id as stop_id, s.stop_name, s.landmark, s.latitude, s.longitude
       FROM route_stops rs
       JOIN stops s ON rs.stop_id = s.id
       WHERE rs.route_id = ?
       ORDER BY rs.stop_order ASC`,
      [id]
    );

    return res.status(200).json({
      success: true,
      data: {
        ...route,
        stops,
      },
    });
  } catch (error) {
    console.error('getRouteById error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve route details.',
      error: error.message,
    });
  }
}

// Create new route (Admin only)
export async function createRoute(req, res) {
  try {
    const { route_code, route_name, start_point, destination, is_active, description } = req.body;

    if (!route_code || !route_name || !start_point) {
      return res.status(400).json({
        success: false,
        message: 'Route Code, Route Name, and Start Point are required.',
      });
    }

    const [existing] = await pool.query('SELECT id FROM routes WHERE route_code = ?', [route_code.trim().toUpperCase()]);
    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'A route with this route code already exists.',
      });
    }

    const dest = destination || 'KLE Tech Sheshgiri Campus';
    const active = is_active !== undefined ? (is_active ? 1 : 0) : 1;

    const [result] = await pool.query(
      'INSERT INTO routes (route_code, route_name, start_point, destination, is_active, description) VALUES (?, ?, ?, ?, ?, ?)',
      [route_code.trim().toUpperCase(), route_name.trim(), start_point.trim(), dest.trim(), active, description || null]
    );

    const [newRoute] = await pool.query('SELECT * FROM routes WHERE id = ?', [result.insertId]);

    return res.status(201).json({
      success: true,
      message: 'Route created successfully.',
      data: newRoute[0],
    });
  } catch (error) {
    console.error('createRoute error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create route.',
      error: error.message,
    });
  }
}

// Update route (Admin only)
export async function updateRoute(req, res) {
  try {
    const { id } = req.params;
    const { route_code, route_name, start_point, destination, is_active, description } = req.body;

    const [existing] = await pool.query('SELECT * FROM routes WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Route not found.' });
    }

    if (route_code) {
      const [conflicts] = await pool.query(
        'SELECT id FROM routes WHERE route_code = ? AND id != ?',
        [route_code.trim().toUpperCase(), id]
      );
      if (conflicts.length > 0) {
        return res.status(409).json({
          success: false,
          message: 'Another route already uses this route code.',
        });
      }
    }

    const current = existing[0];
    const updatedCode = route_code ? route_code.trim().toUpperCase() : current.route_code;
    const updatedName = route_name ? route_name.trim() : current.route_name;
    const updatedStart = start_point ? start_point.trim() : current.start_point;
    const updatedDest = destination ? destination.trim() : current.destination;
    const updatedActive = is_active !== undefined ? (is_active ? 1 : 0) : current.is_active;
    const updatedDesc = description !== undefined ? description : current.description;

    await pool.query(
      'UPDATE routes SET route_code = ?, route_name = ?, start_point = ?, destination = ?, is_active = ?, description = ? WHERE id = ?',
      [updatedCode, updatedName, updatedStart, updatedDest, updatedActive, updatedDesc, id]
    );

    const [updated] = await pool.query('SELECT * FROM routes WHERE id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: 'Route updated successfully.',
      data: updated[0],
    });
  } catch (error) {
    console.error('updateRoute error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update route.',
      error: error.message,
    });
  }
}

// Delete route (Admin only)
export async function deleteRoute(req, res) {
  try {
    const { id } = req.params;

    const [existing] = await pool.query('SELECT id FROM routes WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Route not found.' });
    }

    await pool.query('DELETE FROM routes WHERE id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: 'Route deleted successfully.',
    });
  } catch (error) {
    console.error('deleteRoute error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete route.',
      error: error.message,
    });
  }
}

// Attach / Reorder a stop in a route (Admin only)
export async function addStopToRoute(req, res) {
  try {
    const { id } = req.params; // route_id
    const { stop_id, stop_order, scheduled_pickup_time } = req.body;

    if (!stop_id || stop_order === undefined) {
      return res.status(400).json({
        success: false,
        message: 'Stop ID and Stop Order are required.',
      });
    }

    // Insert or update on duplicate
    await pool.query(
      `INSERT INTO route_stops (route_id, stop_id, stop_order, scheduled_pickup_time)
       VALUES (?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE stop_order = VALUES(stop_order), scheduled_pickup_time = VALUES(scheduled_pickup_time)`,
      [id, stop_id, parseInt(stop_order, 10), scheduled_pickup_time || null]
    );

    return res.status(200).json({
      success: true,
      message: 'Stop linked to route successfully.',
    });
  } catch (error) {
    console.error('addStopToRoute error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to add stop to route.',
      error: error.message,
    });
  }
}

// Remove stop from a route (Admin only)
export async function removeStopFromRoute(req, res) {
  try {
    const { id, stopId } = req.params;

    await pool.query('DELETE FROM route_stops WHERE route_id = ? AND stop_id = ?', [id, stopId]);

    return res.status(200).json({
      success: true,
      message: 'Stop removed from route successfully.',
    });
  } catch (error) {
    console.error('removeStopFromRoute error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to remove stop from route.',
      error: error.message,
    });
  }
}

