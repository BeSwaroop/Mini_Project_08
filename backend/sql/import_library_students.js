import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import db from '../config/db.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function importFirst100Students() {
  const dataPath = path.join(__dirname, '../data/library_first_100_students.json');
  const studentsData = JSON.parse(fs.readFileSync(dataPath, 'utf8'));

  if (!db.isLive()) {
    // Allow db initialization to complete
    await db.query('SELECT 1');
    if (!db.isLive()) {
      throw new Error('Live MySQL connection is required to import student records.');
    }
  }

  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();

    // 1. Fetch existing pickup stops only (exclude final Campus terminus)
    const [pickupStops] = await conn.query(
      "SELECT id, stop_name FROM stops WHERE stop_name NOT LIKE '%Campus%' ORDER BY id ASC"
    );
    if (pickupStops.length === 0) {
      throw new Error('No pickup stops found in database. Cannot assign pickup stops.');
    }

    // 2. Create import audit log header first (updated at end)
    const [logInsert] = await conn.query(
      `INSERT INTO student_import_logs (imported_by, source_name, total_processed, inserted_count, duplicate_count, review_count)
       VALUES (1, '04-10-2024-Name Correction list-455 Students_Library.pdf (First 100 Records)', ?, 0, 0, 0)`,
      [studentsData.length]
    );
    const importLogId = logInsert.insertId;

    let insertedCount = 0;
    let duplicateCount = 0;
    let reviewCount = 0;
    const duplicates = [];
    const reviewRecords = [];
    const stopDistribution = {};
    pickupStops.forEach((s) => { stopDistribution[s.stop_name] = 0; });

    for (const row of studentsData) {
      const fullName = (row.full_name || '').trim();
      const srn = (row.srn || '').trim().toUpperCase();
      const email = (row.email || '').trim();
      const department = (row.department || '').trim();
      const genderRaw = (row.gender || '').trim().toLowerCase();
      const gender = genderRaw === 'female' ? 'female' : genderRaw === 'male' ? 'male' : null;

      // Pick random existing pickup stop
      const randomStop = pickupStops[crypto.randomInt(0, pickupStops.length)];

      // Mandatory field check
      if (!fullName || !srn || !email || !department || !gender) {
        reviewCount++;
        reviewRecords.push({ sl_no: row.sl_no, srn, reason: 'Missing mandatory field' });
        continue;
      }

      // Check existing by SRN or email (case-insensitive)
      const [existingBySrn] = await conn.query(
        `SELECT sp.id as student_id, sp.user_id, sp.usn, sp.gender, sp.department, sp.default_pickup_stop_id, sp.record_status,
                u.full_name, u.email
         FROM student_profiles sp
         JOIN users u ON sp.user_id = u.id
         WHERE sp.usn = ? OR LOWER(u.email) = LOWER(?)`,
        [srn, email]
      );

      if (existingBySrn.length > 0) {
        const existing = existingBySrn[0];
        duplicateCount++;

        const isExactVerifiedMatch =
          existing.record_status === 'verified' &&
          existing.usn.toUpperCase() === srn &&
          existing.email.toLowerCase() === email.toLowerCase() &&
          existing.full_name.trim().toUpperCase() === fullName.toUpperCase() &&
          existing.department.trim().toUpperCase() === department.toUpperCase() &&
          existing.gender.toLowerCase() === gender;

        if (isExactVerifiedMatch) {
          // Safe idempotent skip: record already exists and matches official PDF cleanly
          continue;
        }

        reviewCount++;

        const mismatchDetails = [];
        if (existing.full_name.toUpperCase() !== fullName.toUpperCase()) {
          mismatchDetails.push(`DB Name="${existing.full_name}" vs PDF Name="${fullName}"`);
        }
        if (existing.gender.toLowerCase() !== gender) {
          mismatchDetails.push(`DB Gender="${existing.gender}" vs PDF Gender="${gender}"`);
        }
        const conflictReason = mismatchDetails.length > 0
          ? `Existing record conflict (${mismatchDetails.join('; ')})`
          : 'SRN / College Email already exists in database';

        // Flag for admin manual review WITHOUT overwriting existing valid student record
        await conn.query(
          `UPDATE student_profiles SET record_status = 'duplicate_conflict', review_notes = ? WHERE id = ?`,
          [conflictReason.substring(0, 250), existing.student_id]
        );

        await conn.query(
          `INSERT INTO student_import_conflicts
           (import_log_id, existing_student_id, existing_user_id, pdf_sl_no, pdf_full_name, pdf_srn, pdf_email, pdf_department, pdf_gender, proposed_stop_id, conflict_reason)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [importLogId, existing.student_id, existing.user_id, row.sl_no, fullName, srn, email, department, gender, randomStop.id, conflictReason]
        );

        duplicates.push({
          sl_no: row.sl_no,
          srn,
          existing_name: existing.full_name,
          pdf_name: fullName,
          reason: conflictReason,
        });
        reviewRecords.push({ sl_no: row.sl_no, srn, reason: conflictReason });
        continue;
      }

      // Unguessable locked password placeholder until student completes secure first-login setup
      const lockedHash = `!PENDING_SETUP_${crypto.randomBytes(24).toString('hex')}`;

      const [userRes] = await conn.query(
        `INSERT INTO users (email, password_hash, full_name, phone, role, account_status, must_change_password)
         VALUES (?, ?, ?, NULL, 'student', 'pending_setup', TRUE)`,
        [email, lockedHash, fullName]
      );

      await conn.query(
        `INSERT INTO student_profiles (user_id, usn, department, semester, gender, default_pickup_stop_id, record_status)
         VALUES (?, ?, ?, NULL, ?, ?, 'verified')`,
        [userRes.insertId, srn, department, gender, randomStop.id]
      );

      insertedCount++;
      stopDistribution[randomStop.stop_name] = (stopDistribution[randomStop.stop_name] || 0) + 1;
    }

    const summary = {
      total_processed: studentsData.length,
      inserted_count: insertedCount,
      duplicate_count: duplicateCount,
      review_count: reviewCount,
      duplicates,
      stop_distribution: stopDistribution,
    };

    await conn.query(
      `UPDATE student_import_logs
       SET inserted_count = ?, duplicate_count = ?, review_count = ?, summary_json = ?
       WHERE id = ?`,
      [insertedCount, duplicateCount, reviewCount, JSON.stringify(summary), importLogId]
    );

    await conn.commit();

    console.log('\n======================================================');
    console.log('  PDF STUDENT IMPORT SUMMARY');
    console.log('======================================================');
    console.log('Total records processed:', studentsData.length);
    console.log('Successfully inserted records:', insertedCount);
    console.log('Existing duplicate records:', duplicateCount);
    console.log('Records requiring manual review:', reviewCount);
    console.log('Duplicate details:', JSON.stringify(duplicates, null, 2));
    console.log('Students assigned per pickup stop:', JSON.stringify(stopDistribution, null, 2));
    console.log('======================================================\n');
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
    process.exit(0);
  }
}

importFirst100Students().catch((err) => {
  console.error('Import failed:', err);
  process.exit(1);
});
