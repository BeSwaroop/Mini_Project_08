import pool from '../config/db.js';

// Get all buses
export async function getAllBuses(req, res) {
  try {
    const { status } = req.query;
    let query = 'SELECT * FROM buses';
    const params = [];

    if (status) {
      query += ' WHERE status = ?';
      params.push(status);
    }

    query += ' ORDER BY bus_number ASC';
    const [buses] = await pool.query(query, params);

    return res.status(200).json({
      success: true,
      count: buses.length,
      data: buses,
    });
  } catch (error) {
    console.error('getAllBuses error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve buses.',
      error: error.message,
    });
  }
}

// Get single bus by ID
export async function getBusById(req, res) {
  try {
    const { id } = req.params;
    const [buses] = await pool.query('SELECT * FROM buses WHERE id = ?', [id]);

    if (buses.length === 0) {
      return res.status(404).json({ success: false, message: 'Bus not found.' });
    }

    return res.status(200).json({ success: true, data: buses[0] });
  } catch (error) {
    console.error('getBusById error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve bus details.',
      error: error.message,
    });
  }
}

// Create new bus (Admin only)
export async function createBus(req, res) {
  try {
    const { bus_number, registration_number, total_seats, status } = req.body;

    if (!bus_number || !registration_number) {
      return res.status(400).json({
        success: false,
        message: 'Bus Number and Registration Number are required.',
      });
    }

    // Check unique constraints
    const [existing] = await pool.query(
      'SELECT id FROM buses WHERE bus_number = ? OR registration_number = ?',
      [bus_number.trim(), registration_number.trim()]
    );

    if (existing.length > 0) {
      return res.status(409).json({
        success: false,
        message: 'A bus with this Bus Number or Registration Number already exists.',
      });
    }

    const seats = parseInt(total_seats, 10) || 50;
    const facSeats = req.body.faculty_seats !== undefined ? parseInt(req.body.faculty_seats, 10) : 5;
    const studentPool = Math.max(0, seats - facSeats);
    const femSeats = req.body.female_seats !== undefined ? parseInt(req.body.female_seats, 10) : Math.floor(studentPool * 0.4);
    const maleSeats = req.body.male_seats !== undefined ? parseInt(req.body.male_seats, 10) : (studentPool - femSeats);
    const busStatus = status || 'active';

    const [result] = await pool.query(
      'INSERT INTO buses (bus_number, registration_number, total_seats, female_seats, male_seats, faculty_seats, status) VALUES (?, ?, ?, ?, ?, ?, ?)',
      [bus_number.trim().toUpperCase(), registration_number.trim().toUpperCase(), seats, femSeats, maleSeats, facSeats, busStatus]
    );

    const [newBus] = await pool.query('SELECT * FROM buses WHERE id = ?', [result.insertId]);

    return res.status(201).json({
      success: true,
      message: 'Bus registered successfully.',
      data: newBus[0],
    });
  } catch (error) {
    console.error('createBus error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to create bus record.',
      error: error.message,
    });
  }
}

// Update bus details (Admin only)
export async function updateBus(req, res) {
  try {
    const { id } = req.params;
    const { bus_number, registration_number, total_seats, status } = req.body;

    const [existing] = await pool.query('SELECT * FROM buses WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Bus not found.' });
    }

    // Check unique constraints conflict with other buses
    if (bus_number || registration_number) {
      const [conflicts] = await pool.query(
        'SELECT id FROM buses WHERE (bus_number = ? OR registration_number = ?) AND id != ?',
        [bus_number ? bus_number.trim() : '', registration_number ? registration_number.trim() : '', id]
      );

      if (conflicts.length > 0) {
        return res.status(409).json({
          success: false,
          message: 'Another bus already uses this Bus Number or Registration Number.',
        });
      }
    }

    const current = existing[0];
    const updatedBusNumber = bus_number ? bus_number.trim().toUpperCase() : current.bus_number;
    const updatedRegNumber = registration_number ? registration_number.trim().toUpperCase() : current.registration_number;
    const updatedSeats = total_seats !== undefined ? parseInt(total_seats, 10) : current.total_seats;
    const updatedFaculty = req.body.faculty_seats !== undefined ? parseInt(req.body.faculty_seats, 10) : (current.faculty_seats ?? 5);
    const studentPool = Math.max(0, updatedSeats - updatedFaculty);
    const updatedFemale = req.body.female_seats !== undefined ? parseInt(req.body.female_seats, 10) : Math.floor(studentPool * 0.4);
    const updatedMale = req.body.male_seats !== undefined ? parseInt(req.body.male_seats, 10) : (studentPool - updatedFemale);
    const updatedStatus = status || current.status;

    await pool.query(
      'UPDATE buses SET bus_number = ?, registration_number = ?, total_seats = ?, female_seats = ?, male_seats = ?, faculty_seats = ?, status = ? WHERE id = ?',
      [updatedBusNumber, updatedRegNumber, updatedSeats, updatedFemale, updatedMale, updatedFaculty, updatedStatus, id]
    );

    const [updated] = await pool.query('SELECT * FROM buses WHERE id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: 'Bus details updated successfully.',
      data: updated[0],
    });
  } catch (error) {
    console.error('updateBus error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update bus details.',
      error: error.message,
    });
  }
}

// Delete bus record (Admin only)
export async function deleteBus(req, res) {
  try {
    const { id } = req.params;

    const [existing] = await pool.query('SELECT id FROM buses WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Bus not found.' });
    }

    await pool.query('DELETE FROM buses WHERE id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: 'Bus record deleted successfully.',
    });
  } catch (error) {
    console.error('deleteBus error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to delete bus record.',
      error: error.message,
    });
  }
}

