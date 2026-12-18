import crypto from 'crypto';
import pool from '../config/db.js';

/**
 * Admin: List all imported & registered students with search, gender, stop, and review filters.
 * Excludes sensitive personal information (phone, address, blood group, religion).
 */
export async function getAllStudents(req, res) {
  try {
    const { search, gender, stop_id, record_status, account_status } = req.query;

    let query = `
      SELECT sp.id AS student_id,
             sp.user_id,
             sp.usn,
             sp.department,
             sp.semester,
             sp.gender,
             sp.default_pickup_stop_id,
             sp.record_status,
             sp.review_notes,
             sp.created_at,
             u.full_name,
             u.email,
             u.account_status,
             u.must_change_password,
             s.stop_name AS assigned_stop_name,
             s.landmark AS assigned_stop_landmark,
             (
               SELECT COUNT(*) FROM bookings b
               WHERE b.student_id = sp.id AND b.status = 'confirmed'
             ) AS confirmed_booking_count,
             (
               SELECT b2.status FROM bookings b2
               WHERE b2.student_id = sp.id
               ORDER BY b2.created_at DESC LIMIT 1
             ) AS latest_booking_status,
             (
               SELECT bt2.trip_code FROM bookings b3
               JOIN bus_trips bt2 ON b3.trip_id = bt2.id
               WHERE b3.student_id = sp.id
               ORDER BY b3.created_at DESC LIMIT 1
             ) AS latest_trip_code,
             (
               SELECT DATE_FORMAT(b4.travel_date, '%Y-%m-%d') FROM bookings b4
               WHERE b4.student_id = sp.id
               ORDER BY b4.created_at DESC LIMIT 1
             ) AS latest_travel_date,
             (
               SELECT sic.resolution_status FROM student_import_conflicts sic
               WHERE sic.existing_student_id = sp.id
               ORDER BY sic.id DESC LIMIT 1
             ) AS conflict_resolution_status,
             (
               SELECT sic.resolved_at FROM student_import_conflicts sic
               WHERE sic.existing_student_id = sp.id
               ORDER BY sic.id DESC LIMIT 1
             ) AS conflict_resolved_at
      FROM student_profiles sp
      JOIN users u ON sp.user_id = u.id
      LEFT JOIN stops s ON sp.default_pickup_stop_id = s.id
      WHERE 1=1
    `;
    const params = [];

    if (search && search.trim()) {
      const term = `%${search.trim()}%`;
      query += ' AND (u.full_name LIKE ? OR sp.usn LIKE ? OR u.email LIKE ?)';
      params.push(term, term, term);
    }

    if (gender && gender !== 'all') {
      query += ' AND LOWER(sp.gender) = ?';
      params.push(gender.trim().toLowerCase());
    }

    if (stop_id && Number(stop_id) > 0) {
      query += ' AND sp.default_pickup_stop_id = ?';
      params.push(Number(stop_id));
    }

    if (record_status && record_status !== 'all') {
      query += ' AND sp.record_status = ?';
      params.push(record_status);
    }

    if (account_status && account_status !== 'all') {
      query += ' AND u.account_status = ?';
      params.push(account_status);
    }

    query += ' ORDER BY sp.usn ASC';

    const [students] = await pool.query(query, params);

    // Fetch overall statistics across all student records (unfiltered)
    const [statsRows] = await pool.query(`
      SELECT
        COUNT(*) AS total_students,
        SUM(CASE WHEN LOWER(sp.gender) = 'female' THEN 1 ELSE 0 END) AS female_count,
        SUM(CASE WHEN LOWER(sp.gender) = 'male' THEN 1 ELSE 0 END) AS male_count,
        SUM(CASE WHEN u.account_status = 'pending_setup' THEN 1 ELSE 0 END) AS pending_setup_count,
        SUM(CASE WHEN u.account_status = 'active' THEN 1 ELSE 0 END) AS active_count,
        SUM(CASE WHEN sp.record_status != 'verified' THEN 1 ELSE 0 END) AS review_count,
        SUM(CASE WHEN sp.default_pickup_stop_id IS NULL THEN 1 ELSE 0 END) AS missing_stop_count
      FROM student_profiles sp
      JOIN users u ON sp.user_id = u.id
    `);

    const [stopDist] = await pool.query(`
      SELECT s.id AS stop_id, s.stop_name, COUNT(sp.id) AS student_count
      FROM stops s
      LEFT JOIN student_profiles sp ON sp.default_pickup_stop_id = s.id
      WHERE s.stop_name NOT LIKE '%Campus%'
      GROUP BY s.id, s.stop_name
      ORDER BY student_count DESC, s.stop_name ASC
    `);

    const [conflicts] = await pool.query(`
      SELECT c.*,
             u.full_name AS db_full_name, u.email AS db_email,
             sp.usn AS db_srn, sp.gender AS db_gender, sp.department AS db_department,
             s_cur.stop_name AS db_stop_name,
             s_prop.stop_name AS proposed_stop_name,
             ru.full_name AS resolved_by_name
      FROM student_import_conflicts c
      LEFT JOIN student_profiles sp ON c.existing_student_id = sp.id
      LEFT JOIN users u ON c.existing_user_id = u.id
      LEFT JOIN stops s_cur ON sp.default_pickup_stop_id = s_cur.id
      LEFT JOIN stops s_prop ON c.proposed_stop_id = s_prop.id
      LEFT JOIN users ru ON c.resolved_by = ru.id
      ORDER BY c.resolution_status ASC, c.id ASC
    `);

    const [importLogs] = await pool.query(
      'SELECT * FROM student_import_logs ORDER BY created_at DESC LIMIT 10'
    );

    const stats = statsRows[0] || {};
    const pendingConflictsCount = conflicts.filter((c) => c.resolution_status === 'pending').length;
    const resolvedConflictsCount = conflicts.filter((c) => c.resolution_status !== 'pending').length;

    return res.status(200).json({
      success: true,
      count: students.length,
      data: students,
      summary: {
        total_students: Number(stats.total_students) || 0,
        female_count: Number(stats.female_count) || 0,
        male_count: Number(stats.male_count) || 0,
        pending_setup_count: Number(stats.pending_setup_count) || 0,
        active_count: Number(stats.active_count) || 0,
        review_count: Number(stats.review_count) || 0,
        missing_stop_count: Number(stats.missing_stop_count) || 0,
        pending_conflicts_count: pendingConflictsCount,
        resolved_conflicts_count: resolvedConflictsCount,
        stop_distribution: stopDist,
      },
      conflicts,
      import_logs: importLogs,
    });
  } catch (error) {
    console.error('getAllStudents error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to retrieve student records.',
    });
  }
}

/**
 * Admin: Update a student's assigned pickup stop.
 */
export async function updateStudentPickupStop(req, res) {
  try {
    const studentId = Number(req.params.studentId);
    const { pickup_stop_id } = req.body;

    if (!pickup_stop_id) {
      return res.status(400).json({
        success: false,
        message: 'A valid pickup_stop_id is required.',
      });
    }

    const [stops] = await pool.query(
      'SELECT id, stop_name FROM stops WHERE id = ?',
      [Number(pickup_stop_id)]
    );
    if (stops.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Selected pickup stop does not exist.',
      });
    }

    const [students] = await pool.query(
      'SELECT id FROM student_profiles WHERE id = ?',
      [studentId]
    );
    if (students.length === 0) {
      return res.status(404).json({
        success: false,
        message: 'Student profile not found.',
      });
    }

    await pool.query(
      'UPDATE student_profiles SET default_pickup_stop_id = ? WHERE id = ?',
      [Number(pickup_stop_id), studentId]
    );

    return res.status(200).json({
      success: true,
      message: `Pickup stop updated to ${stops[0].stop_name}.`,
      student_id: studentId,
      pickup_stop_id: Number(pickup_stop_id),
      stop_name: stops[0].stop_name,
    });
  } catch (error) {
    console.error('updateStudentPickupStop error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to update student pickup stop.',
    });
  }
}

/**
 * Admin: Reconcile a flagged duplicate conflict (accept PDF record or keep existing record).
 * Executes atomically inside an InnoDB transaction with row locks, duplicate guards,
 * idempotent repeat handling, and preservation of user_id, credentials, stops, and bookings.
 */
export async function resolveStudentConflict(req, res) {
  const conflictId = Number(req.params.conflictId);
  const { resolution } = req.body; // 'reconciled_with_pdf' | 'kept_existing'

  if (!Number.isInteger(conflictId) || conflictId <= 0) {
    return res.status(400).json({ success: false, message: 'Invalid conflict ID.' });
  }

  if (!['reconciled_with_pdf', 'kept_existing'].includes(resolution)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid resolution choice.',
    });
  }

  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();

    const [rows] = await conn.query(
      'SELECT * FROM student_import_conflicts WHERE id = ? FOR UPDATE',
      [conflictId]
    );
    if (rows.length === 0) {
      await conn.rollback();
      return res.status(404).json({ success: false, message: 'Conflict record not found.' });
    }

    const conflict = rows[0];

    // Safe idempotent handling on repeated execution
    if (conflict.resolution_status !== 'pending') {
      await conn.rollback();
      if (conflict.resolution_status === resolution) {
        return res.status(200).json({
          success: true,
          already_resolved: true,
          resolution,
          conflict_id: conflictId,
          srn: conflict.pdf_srn,
          message: `Conflict for ${conflict.pdf_srn} is already resolved (${resolution}).`,
        });
      }
      return res.status(409).json({
        success: false,
        message: `Conflict for ${conflict.pdf_srn} was already resolved as '${conflict.resolution_status}'.`,
      });
    }

    if (!conflict.existing_student_id || !conflict.existing_user_id) {
      await conn.rollback();
      return res.status(400).json({
        success: false,
        message: 'Conflict record is not linked to an existing student profile.',
      });
    }

    const [spRows] = await conn.query(
      'SELECT * FROM student_profiles WHERE id = ? FOR UPDATE',
      [conflict.existing_student_id]
    );
    const [uRows] = await conn.query(
      'SELECT * FROM users WHERE id = ? FOR UPDATE',
      [conflict.existing_user_id]
    );

    if (spRows.length === 0 || uRows.length === 0) {
      await conn.rollback();
      return res.status(404).json({
        success: false,
        message: 'Linked student or user record could not be located.',
      });
    }

    if (resolution === 'reconciled_with_pdf') {
      const normalizedSrn = String(conflict.pdf_srn || '').trim().toUpperCase();
      const normalizedEmail = String(conflict.pdf_email || '').trim();
      const normalizedName = String(conflict.pdf_full_name || '').trim();
      const normalizedDept = String(conflict.pdf_department || '').trim();
      const normalizedGender = String(conflict.pdf_gender || '').trim().toLowerCase();

      if (!normalizedSrn || !normalizedEmail || !normalizedName || !normalizedDept || !['female', 'male', 'other'].includes(normalizedGender)) {
        await conn.rollback();
        return res.status(400).json({
          success: false,
          message: 'PDF conflict payload is missing mandatory identity fields.',
        });
      }

      // Guard against duplicate SRNs or emails across other accounts
      const [dupEmail] = await conn.query(
        'SELECT id FROM users WHERE LOWER(email) = LOWER(?) AND id != ?',
        [normalizedEmail, conflict.existing_user_id]
      );
      if (dupEmail.length > 0) {
        await conn.rollback();
        return res.status(409).json({
          success: false,
          message: `Cannot reconcile: email ${normalizedEmail} is already assigned to another user account.`,
        });
      }

      const [dupSrn] = await conn.query(
        'SELECT id FROM student_profiles WHERE UPPER(usn) = UPPER(?) AND id != ?',
        [normalizedSrn, conflict.existing_student_id]
      );
      if (dupSrn.length > 0) {
        await conn.rollback();
        return res.status(409).json({
          success: false,
          message: `Cannot reconcile: SRN ${normalizedSrn} is already assigned to another student record.`,
        });
      }

      // Update ONLY conflicting identity fields; preserve user_id, password_hash, account_status, stops, bookings
      await conn.query(
        'UPDATE users SET full_name = ?, email = ? WHERE id = ?',
        [normalizedName, normalizedEmail, conflict.existing_user_id]
      );

      await conn.query(
        `UPDATE student_profiles
         SET usn = ?,
             department = ?,
             gender = ?,
             default_pickup_stop_id = COALESCE(default_pickup_stop_id, ?),
             record_status = 'verified',
             review_notes = NULL
         WHERE id = ?`,
        [normalizedSrn, normalizedDept, normalizedGender, conflict.proposed_stop_id, conflict.existing_student_id]
      );
    } else {
      await conn.query(
        `UPDATE student_profiles
         SET default_pickup_stop_id = COALESCE(default_pickup_stop_id, ?),
             record_status = 'verified',
             review_notes = NULL
         WHERE id = ?`,
        [conflict.proposed_stop_id, conflict.existing_student_id]
      );
    }

    await conn.query(
      `UPDATE student_import_conflicts
       SET resolution_status = ?, resolved_by = ?, resolved_at = NOW()
       WHERE id = ?`,
      [resolution, req.user.id, conflictId]
    );

    // Keep parent import log's pending review_count and summary_json synchronized
    const [pendingAgg] = await conn.query(
      `SELECT
         SUM(CASE WHEN resolution_status = 'pending' THEN 1 ELSE 0 END) AS remaining_pending,
         SUM(CASE WHEN resolution_status != 'pending' THEN 1 ELSE 0 END) AS completed_reconciliations
       FROM student_import_conflicts
       WHERE import_log_id = ?`,
      [conflict.import_log_id]
    );
    const remainingPending = Number(pendingAgg[0]?.remaining_pending) || 0;
    const completedReconciliations = Number(pendingAgg[0]?.completed_reconciliations) || 0;

    const [logRows] = await conn.query(
      'SELECT summary_json FROM student_import_logs WHERE id = ? FOR UPDATE',
      [conflict.import_log_id]
    );
    let updatedSummaryJson = null;
    if (logRows.length > 0 && logRows[0].summary_json) {
      try {
        const parsed = typeof logRows[0].summary_json === 'string'
          ? JSON.parse(logRows[0].summary_json)
          : { ...logRows[0].summary_json };
        parsed.review_count = remainingPending;
        parsed.resolved_conflicts_count = completedReconciliations;
        parsed.reconciliation_status = remainingPending === 0 ? 'completed' : 'pending_review';
        updatedSummaryJson = JSON.stringify(parsed);
      } catch {
        updatedSummaryJson = null;
      }
    }

    if (updatedSummaryJson !== null) {
      await conn.query(
        'UPDATE student_import_logs SET review_count = ?, summary_json = ? WHERE id = ?',
        [remainingPending, updatedSummaryJson, conflict.import_log_id]
      );
    } else {
      await conn.query(
        'UPDATE student_import_logs SET review_count = ? WHERE id = ?',
        [remainingPending, conflict.import_log_id]
      );
    }

    await conn.commit();

    return res.status(200).json({
      success: true,
      already_resolved: false,
      resolution,
      conflict_id: conflictId,
      student_id: conflict.existing_student_id,
      user_id: conflict.existing_user_id,
      srn: conflict.pdf_srn,
      remaining_pending: remainingPending,
      message:
        resolution === 'reconciled_with_pdf'
          ? `Student ${conflict.pdf_srn} reconciled with official PDF record (${conflict.pdf_full_name}).`
          : `Existing record preserved for ${conflict.pdf_srn}.`,
    });
  } catch (error) {
    try {
      await conn.rollback();
    } catch {}
    if (error.code === 'ER_DUP_ENTRY' || error.code === '23505') {
      return res.status(409).json({
        success: false,
        message: 'Duplicate SRN or email constraint prevented reconciliation.',
      });
    }
    console.error('resolveStudentConflict error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to resolve duplicate conflict.',
    });
  } finally {
    conn.release();
  }
}

/**
 * Admin: Issue a single-use password setup/reset token for a specific student.
 */
export async function generateStudentSetupToken(req, res) {
  try {
    const studentId = Number(req.params.studentId);

    const [rows] = await pool.query(
      `SELECT sp.id, sp.usn, u.id AS user_id, u.email, u.full_name
       FROM student_profiles sp
       JOIN users u ON sp.user_id = u.id
       WHERE sp.id = ?`,
      [studentId]
    );

    if (rows.length === 0) {
      return res.status(404).json({ success: false, message: 'Student not found.' });
    }

    const student = rows[0];
    const rawToken = crypto.randomBytes(8).toString('hex').toUpperCase();
    const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);

    await pool.query(
      `UPDATE users
       SET password_reset_token_hash = ?, password_reset_expires = ?, must_change_password = TRUE
       WHERE id = ?`,
      [tokenHash, expiresAt, student.user_id]
    );

    return res.status(200).json({
      success: true,
      message: `One-time setup token generated for ${student.full_name} (${student.usn}).`,
      setup_token: rawToken,
      expires_at: expiresAt.toISOString(),
    });
  } catch (error) {
    console.error('generateStudentSetupToken error:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to generate password setup token.',
    });
  }
}

/**
 * Admin: Import verified student batch from CSV payload (preserves existing records & assigns random existing stops).
 */
export async function importStudentBatch(req, res) {
  try {
    const { students = [], source_name = 'Admin CSV Import' } = req.body;
    if (!Array.isArray(students) || students.length === 0) {
      return res.status(400).json({ success: false, message: 'No student rows provided for import.' });
    }

    const [pickupStops] = await pool.query(
      "SELECT id, stop_name FROM stops WHERE stop_name NOT LIKE '%Campus%' ORDER BY id ASC"
    );
    if (pickupStops.length === 0) {
      return res.status(400).json({ success: false, message: 'No configured pickup stops available.' });
    }

    const [logInsert] = await pool.query(
      `INSERT INTO student_import_logs (imported_by, source_name, total_processed) VALUES (?, ?, ?)`,
      [req.user.id, source_name, students.length]
    );
    const importLogId = logInsert.insertId;

    let insertedCount = 0;
    let duplicateCount = 0;
    let reviewCount = 0;

    for (const row of students) {
      const fullName = (row.full_name || '').trim();
      const srn = (row.srn || row.usn || '').trim().toUpperCase();
      const email = (row.email || '').trim();
      const department = (row.department || '').trim();
      const genderRaw = (row.gender || '').trim().toLowerCase();
      const gender = genderRaw === 'female' ? 'female' : genderRaw === 'male' ? 'male' : null;
      const randomStop = pickupStops[crypto.randomInt(0, pickupStops.length)];

      if (!fullName || !srn || !email || !department || !gender) {
        reviewCount++;
        continue;
      }

      const [existing] = await pool.query(
        `SELECT sp.id AS student_id, sp.user_id, u.full_name, sp.gender
         FROM student_profiles sp JOIN users u ON sp.user_id = u.id
         WHERE sp.usn = ? OR LOWER(u.email) = LOWER(?)`,
        [srn, email]
      );

      if (existing.length > 0) {
        duplicateCount++;
        reviewCount++;
        await pool.query(
          `INSERT INTO student_import_conflicts
           (import_log_id, existing_student_id, existing_user_id, pdf_full_name, pdf_srn, pdf_email, pdf_department, pdf_gender, proposed_stop_id, conflict_reason)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [importLogId, existing[0].student_id, existing[0].user_id, fullName, srn, email, department, gender, randomStop.id, 'Duplicate SRN or email in import batch']
        );
        continue;
      }

      const lockedHash = `!PENDING_SETUP_${crypto.randomBytes(24).toString('hex')}`;
      const [userRes] = await pool.query(
        `INSERT INTO users (email, password_hash, full_name, phone, role, account_status, must_change_password)
         VALUES (?, ?, ?, NULL, 'student', 'pending_setup', TRUE)`,
        [email, lockedHash, fullName]
      );

      await pool.query(
        `INSERT INTO student_profiles (user_id, usn, department, semester, gender, default_pickup_stop_id, record_status)
         VALUES (?, ?, ?, NULL, ?, ?, 'verified')`,
        [userRes.insertId, srn, department, gender, randomStop.id]
      );

      insertedCount++;
    }

    await pool.query(
      `UPDATE student_import_logs SET inserted_count = ?, duplicate_count = ?, review_count = ? WHERE id = ?`,
      [insertedCount, duplicateCount, reviewCount, importLogId]
    );

    return res.status(200).json({
      success: true,
      message: `Processed ${students.length} records: ${insertedCount} inserted, ${duplicateCount} existing duplicates flagged.`,
      summary: { total_processed: students.length, inserted_count: insertedCount, duplicate_count: duplicateCount, review_count: reviewCount },
    });
  } catch (error) {
    console.error('importStudentBatch error:', error);
    return res.status(500).json({ success: false, message: 'Failed to execute student import.' });
  }
}
