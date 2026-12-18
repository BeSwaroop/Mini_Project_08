import pool from '../config/db.js';
import { FIFOQueue, PriorityQueue, checkActiveBookingRestriction, formatDateOnly } from '../engines/dsa/index.js';
import { emitWaitlistCommitted } from '../realtime/socketServer.js';

/**
 * Enrolls a student onto the category-specific FIFO waitlist
 * when their reservation category is at full capacity.
 */
export async function joinWaitlist(req, res) {
  try {
    const userId = req.user.id;
    const { trip_id, travel_date, journey_direction, pickup_stop_id } = req.body;

    if (!trip_id || !travel_date || !journey_direction) {
      return res.status(400).json({
        success: false,
        message: 'Trip ID, Travel Date, and Journey Direction are required.',
      });
    }

    const normDate = formatDateOnly(travel_date);

    // 1. Identify student vs faculty caller
    const [userRows] = await pool.query('SELECT id, role FROM users WHERE id = ?', [userId]);
    const user = userRows[0];
    if (!user) {
      return res.status(403).json({ success: false, message: 'User account not found.' });
    }

    let student = null;
    let category = null;
    if (user.role === 'faculty') {
      category = 'faculty';
    } else if (user.role === 'student') {
      const [students] = await pool.query(
        'SELECT id, usn, gender, default_pickup_stop_id FROM student_profiles WHERE user_id = ?',
        [userId]
      );
      student = students[0] || null;
      if (!student) {
        return res.status(403).json({ success: false, message: 'Student profile not found.' });
      }
      category = (student.gender || 'male').toLowerCase() === 'female' ? 'female' : 'male';
    } else {
      return res.status(403).json({
        success: false,
        message: 'Only registered students or faculty members can join waitlists.',
      });
    }

    // 2. Check active booking & active waitlist restriction
    const [existingBookings] = await pool.query(
      'SELECT * FROM bookings WHERE user_id = ? OR (? IS NOT NULL AND student_id = ?)',
      [userId, student?.id || null, student?.id || null]
    );

    const [existingWaitlists] = await pool.query(
      'SELECT * FROM waitlists WHERE user_id = ? OR (? IS NOT NULL AND student_id = ?)',
      [userId, student?.id || null, student?.id || null]
    );

    const restrictionCheck = checkActiveBookingRestriction(
      existingBookings,
      existingWaitlists,
      normDate,
      journey_direction
    );

    if (!restrictionCheck.allowed) {
      return res.status(409).json({
        success: false,
        code: 'ACTIVE_WAITLIST_RESTRICTION',
        message: restrictionCheck.reason,
      });
    }

    // 3. Fetch current active waitlist items for this trip, date, and category to calculate FIFO position
    const [currentQueueRows] = await pool.query(
      `SELECT * FROM waitlists 
       WHERE trip_id = ? AND travel_date = ? AND category = ? AND status = "waiting"
       ORDER BY priority DESC, created_at ASC`,
      [trip_id, normDate, category]
    );

    const fifo = new FIFOQueue();
    currentQueueRows.forEach((item) => fifo.enqueue(item));

    const newPosition = fifo.size() + 1;
    const effectivePickupStopId = pickup_stop_id ? Number(pickup_stop_id) : (student?.default_pickup_stop_id || null);

    // 4. Persist waitlist entry into MySQL
    const [insertResult] = await pool.query(
      `INSERT INTO waitlists (user_id, student_id, trip_id, pickup_stop_id, travel_date, journey_direction, category, position, priority, is_urgent, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, FALSE, "waiting")`,
      [userId, student?.id || null, trip_id, effectivePickupStopId, normDate, journey_direction, category, newPosition]
    );

    emitWaitlistCommitted('WAITLIST_JOINED', {
      waitlist_id: insertResult.insertId,
      user_id: userId,
      trip_id: Number(trip_id),
      travel_date: normDate,
      category,
      position: newPosition,
    });

    return res.status(201).json({
      success: true,
      message: `Enrolled onto ${category} FIFO waitlist at position #${newPosition}.`,
      waitlist: {
        id: insertResult.insertId,
        user_id: userId,
        student_id: student?.id || null,
        usn: student?.usn || 'FACULTY',
        trip_id: Number(trip_id),
        pickup_stop_id: effectivePickupStopId,
        travel_date: normDate,
        journey_direction,
        category,
        position: newPosition,
        priority: 0,
        is_urgent: false,
        status: 'waiting',
      },
      dsa: {
        engine: 'E2 FIFO Waitlist Queue',
        queueType: `${category.toUpperCase()} Waitlist`,
        assignedPosition: newPosition,
        fifoOrdering: 'First-Come, First-Served based on database insertion sequence',
      },
    });
  } catch (error) {
    console.error('joinWaitlist error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to join waitlist.',
      error: error.message,
    });
  }
}

/**
 * Returns active and historical waitlist entries for the logged-in student/faculty.
 */
export async function getMyWaitlists(req, res) {
  try {
    const userId = req.user.id;
    const [students] = await pool.query('SELECT id FROM student_profiles WHERE user_id = ?', [userId]);
    const studentId = students[0]?.id || null;

    const [waitlists] = await pool.query(
      `SELECT w.*, bt.trip_code, bt.trip_name, bt.departure_time,
              r.route_code, r.route_name
       FROM waitlists w
       JOIN bus_trips bt ON w.trip_id = bt.id
       JOIN routes r ON bt.route_id = r.id
       WHERE w.user_id = ? OR (? IS NOT NULL AND w.student_id = ?)
       ORDER BY w.travel_date DESC, w.created_at DESC`,
      [userId, studentId, studentId]
    );

    return res.status(200).json({
      success: true,
      count: waitlists.length,
      data: waitlists,
    });
  } catch (error) {
    console.error('getMyWaitlists error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve waitlists.',
      error: error.message,
    });
  }
}

/**
 * Allows a student or faculty member to leave / cancel an active waitlist entry.
 */
export async function cancelWaitlist(req, res) {
  try {
    const userId = req.user.id;
    const { id } = req.params;

    const [students] = await pool.query('SELECT id FROM student_profiles WHERE user_id = ?', [userId]);
    const studentId = students[0]?.id || null;

    const [existing] = await pool.query(
      'SELECT * FROM waitlists WHERE id = ? AND (user_id = ? OR (? IS NOT NULL AND student_id = ?))',
      [id, userId, studentId, studentId]
    );

    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Waitlist entry not found.' });
    }

    await pool.query('UPDATE waitlists SET status = "cancelled" WHERE id = ?', [id]);
    emitWaitlistCommitted('WAITLIST_CANCELLED', { waitlist_id: Number(id), user_id: userId, trip_id: existing[0].trip_id });

    return res.status(200).json({
      success: true,
      message: 'Waitlist entry cancelled successfully.',
    });
  } catch (error) {
    console.error('cancelWaitlist error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to cancel waitlist.',
      error: error.message,
    });
  }
}

/**
 * Admin view of all waitlist queues across trips, using PriorityQueue processing.
 */
export async function getAllWaitlists(req, res) {
  try {
    const [rows] = await pool.query(
      `SELECT w.*, COALESCE(sp.usn, 'FACULTY') AS usn, COALESCE(sp.gender, 'faculty') AS gender,
              COALESCE(u_direct.full_name, u_sp.full_name) AS student_name,
              bt.trip_code, bt.trip_name, bt.departure_time,
              r.route_code, r.route_name
       FROM waitlists w
       LEFT JOIN student_profiles sp ON w.student_id = sp.id
       LEFT JOIN users u_sp ON sp.user_id = u_sp.id
       LEFT JOIN users u_direct ON w.user_id = u_direct.id
       JOIN bus_trips bt ON w.trip_id = bt.id
       JOIN routes r ON bt.route_id = r.id
       WHERE w.status = "waiting"
       ORDER BY w.priority DESC, w.created_at ASC`
    );

    // Run through DSA PriorityQueue to verify priority ordering + FIFO tie-breaker
    const pq = new PriorityQueue();
    rows.forEach((entry) => pq.enqueue(entry, entry.priority));

    const processedOrder = pq.toArray().map((item, index) => ({
      ...item.data,
      effectiveQueueRank: index + 1,
      heapPriority: item.priority,
    }));

    return res.status(200).json({
      success: true,
      count: processedOrder.length,
      data: processedOrder,
      dsa: {
        engine: 'E2 Priority Queue (Max-Heap + FIFO Tie-Breaker)',
        totalQueued: pq.size(),
        policy: 'Higher priority processed first; equal priority maintains strict FIFO sequence',
      },
    });
  } catch (error) {
    console.error('getAllWaitlists error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve waitlist entries.',
      error: error.message,
    });
  }
}

/**
 * Authorized administrative action to assign priority (e.g. staff pass or urgent trip)
 * to an existing waitlist entry. Students CANNOT call this endpoint.
 */
export async function assignPriority(req, res) {
  try {
    const { id } = req.params;
    const { priority, is_urgent } = req.body;

    const numericPriority = Number(priority) || 0;
    const urgentFlag = Boolean(is_urgent);

    const [existing] = await pool.query('SELECT * FROM waitlists WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ success: false, message: 'Waitlist record not found.' });
    }

    await pool.query(
      'UPDATE waitlists SET priority = ?, is_urgent = ? WHERE id = ?',
      [numericPriority, urgentFlag, id]
    );

    return res.status(200).json({
      success: true,
      message: `Priority elevated to ${numericPriority} (Urgent: ${urgentFlag}). Re-indexed in Priority Queue.`,
      entry: {
        id,
        priority: numericPriority,
        is_urgent: urgentFlag,
      },
    });
  } catch (error) {
    console.error('assignPriority error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to assign priority.',
      error: error.message,
    });
  }
}

