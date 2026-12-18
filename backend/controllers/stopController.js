import pool from '../config/db.js';

// Get all stops
export async function getAllStops(req, res) {
  try {
    const [stops] = await pool.query('SELECT * FROM stops ORDER BY stop_name ASC');
    return res.status(200).json({
      success: true,
      count: stops.length,
      data: stops,
    });
  } catch (error) {
    console.error('getAllStops error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve stops.',
      error: error.message,
    });
  }
}

// Get single stop by ID
export async function getStopById(req, res) {
  try {
    const { id } = req.params;
    const [stops] = await pool.query('SELECT * FROM stops WHERE id = ?', [id]);

    if (stops.length === 0) {
      return res.status(404).json({ success: false, message: 'Stop not found.' });
    }

    return res.status(200).json({ success: true, data: stops[0] });
  } catch (error) {
    console.error('getStopById error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve stop.',
      error: error.message,
    });
  }
}

// Create new stop (Admin only)
export async function createStop(req, res) {
  try {
    const { stop_name, landmark, latitude, longitude } = req.body;

    if (!stop_name) {
      return res.status(400).json({
        success: false,
        message: 'Stop Name is required.',
      });
    }

    const [existing] = await pool.query('SELECT id FROM stops WHERE stop_name = ?', [stop_name.trim()]);
    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'A stop with this name already exists.',
      });
    }

    const [result] = await pool.query(
      'INSERT INTO stops (stop_name, landmark, latitude, longitude) VALUES (?, ?, ?, ?)',
      [stop_name.trim(), landmark ? landmark.trim() : null, latitude || null, longitude || null]
    );

    const [newStop] = await pool.query('SELECT * FROM stops WHERE id = ?', [result.insertId]);

    return res.status(201).json({
      success: true,
      message: 'Stop created successfully.',
      data: newStop[0],
    });
  } catch (error) {
    console.error('createStop error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create stop.',
      error: error.message,
    });
  }
}

// Update stop (Admin only)
export async function updateStop(req, res) {
  try {
    const { id } = req.params;
    const { stop_name, landmark, latitude, longitude } = req.body;

    const [existing] = await pool.query('SELECT * FROM stops WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Stop not found.' });
    }

    if (stop_name) {
      const [conflicts] = await pool.query(
        'SELECT id FROM stops WHERE stop_name = ? AND id != ?',
        [stop_name.trim(), id]
      );
      if (conflicts.length > 0) {
        return res.status(409).json({
          success: false,
          message: 'Another stop already uses this name.',
        });
      }
    }

    const current = existing[0];
    const updatedName = stop_name ? stop_name.trim() : current.stop_name;
    const updatedLandmark = landmark !== undefined ? landmark.trim() : current.landmark;
    const updatedLat = latitude !== undefined ? latitude : current.latitude;
    const updatedLng = longitude !== undefined ? longitude : current.longitude;

    await pool.query(
      'UPDATE stops SET stop_name = ?, landmark = ?, latitude = ?, longitude = ? WHERE id = ?',
      [updatedName, updatedLandmark, updatedLat, updatedLng, id]
    );

    const [updated] = await pool.query('SELECT * FROM stops WHERE id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: 'Stop updated successfully.',
      data: updated[0],
    });
  } catch (error) {
    console.error('updateStop error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update stop.',
      error: error.message,
    });
  }
}

// Delete stop (Admin only)
export async function deleteStop(req, res) {
  try {
    const { id } = req.params;

    const [existing] = await pool.query('SELECT id FROM stops WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Stop not found.' });
    }

    await pool.query('DELETE FROM stops WHERE id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: 'Stop deleted successfully.',
    });
  } catch (error) {
    console.error('deleteStop error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete stop.',
      error: error.message,
    });
  }
}

