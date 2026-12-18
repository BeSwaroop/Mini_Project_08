import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

async function migrateDb(dbName) {
  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: dbName,
  });

  try {
    console.log(`\n=== APPLYING FACULTY SEAT, UNIQUE CONSTRAINT & AUDIT MIGRATION TO ${dbName} ===`);

    // 1. Users role ENUM + faculty support
    await conn.query(`
      ALTER TABLE users
      MODIFY COLUMN role ENUM('student', 'driver', 'admin', 'faculty') NOT NULL DEFAULT 'student'
    `);

    // 2. Buses faculty_seats + invariant sync (female + male + faculty = total)
    await conn.query(`
      ALTER TABLE buses
      ADD COLUMN IF NOT EXISTS faculty_seats INT NOT NULL DEFAULT 5 AFTER male_seats
    `);

    const [buses] = await conn.query('SELECT id, total_seats, female_seats, male_seats, faculty_seats FROM buses');
    for (const b of buses) {
      const total = Number(b.total_seats) || 50;
      const faculty = 5;
      const studentPool = Math.max(0, total - faculty);
      const female = Math.floor(studentPool * 0.4);
      const male = studentPool - female;
      await conn.query(
        'UPDATE buses SET faculty_seats = ?, female_seats = ?, male_seats = ? WHERE id = ?',
        [faculty, female, male, b.id]
      );
    }

    // 3. Trip_availability faculty columns + invariant sync
    await conn.query(`
      ALTER TABLE trip_availability
      ADD COLUMN IF NOT EXISTS faculty_capacity INT NOT NULL DEFAULT 5 AFTER male_available,
      ADD COLUMN IF NOT EXISTS faculty_booked INT NOT NULL DEFAULT 0 AFTER faculty_capacity,
      ADD COLUMN IF NOT EXISTS faculty_available INT NOT NULL DEFAULT 5 AFTER faculty_booked
    `);

    const [availRows] = await conn.query(`
      SELECT ta.id, ta.trip_id, ta.travel_date,
             b.total_seats, b.female_seats, b.male_seats, b.faculty_seats
      FROM trip_availability ta
      JOIN bus_trips bt ON ta.trip_id = bt.id
      LEFT JOIN buses b ON bt.bus_id = b.id
    `);
    for (const a of availRows) {
      const [counts] = await conn.query(
        `SELECT category, COUNT(*) AS cnt FROM bookings
         WHERE trip_id = ? AND travel_date = ? AND status = 'confirmed'
         GROUP BY category`,
        [a.trip_id, a.travel_date]
      );
      let fB = 0, mB = 0, facB = 0;
      counts.forEach((c) => {
        if (c.category === 'female') fB = Number(c.cnt);
        else if (c.category === 'male') mB = Number(c.cnt);
        else if (c.category === 'faculty') facB = Number(c.cnt);
      });
      const tCap = Number(a.total_seats) || 50;
      const facCap = Number(a.faculty_seats) ?? 5;
      const fCap = Number(a.female_seats) ?? Math.floor((tCap - facCap) * 0.4);
      const mCap = Number(a.male_seats) ?? (tCap - facCap - fCap);
      const fAv = Math.max(0, fCap - fB);
      const mAv = Math.max(0, mCap - mB);
      const facAv = Math.max(0, facCap - facB);
      await conn.query(
        `UPDATE trip_availability
         SET total_capacity = ?, total_booked = ?, total_available = ?,
             female_capacity = ?, female_booked = ?, female_available = ?,
             male_capacity = ?, male_booked = ?, male_available = ?,
             faculty_capacity = ?, faculty_booked = ?, faculty_available = ?
         WHERE id = ?`,
        [tCap, fB + mB + facB, fAv + mAv + facAv, fCap, fB, fAv, mCap, mB, mAv, facCap, facB, facAv, a.id]
      );
    }

    // 4. Bookings: user_id, nullable student_id, faculty category, DB-level unique active slot constraint
    await conn.query(`
      ALTER TABLE bookings
      ADD COLUMN IF NOT EXISTS user_id INT DEFAULT NULL AFTER id,
      MODIFY COLUMN student_id INT DEFAULT NULL,
      MODIFY COLUMN category ENUM('female', 'male', 'faculty') NOT NULL
    `);

    await conn.query(`
      UPDATE bookings b
      JOIN student_profiles sp ON b.student_id = sp.id
      SET b.user_id = sp.user_id
      WHERE b.user_id IS NULL
    `);

    const [fkBookUser] = await conn.query(
      `SELECT COUNT(*) AS cnt FROM information_schema.TABLE_CONSTRAINTS
       WHERE CONSTRAINT_SCHEMA = ? AND TABLE_NAME = 'bookings' AND CONSTRAINT_NAME = 'fk_booking_user'`,
      [dbName]
    );
    if (Number(fkBookUser[0]?.cnt) === 0) {
      await conn.query(
        'ALTER TABLE bookings ADD CONSTRAINT fk_booking_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE'
      );
    }

    // Generated column + unique index preventing duplicate active confirmed bookings across processes
    const [genCol] = await conn.query(
      `SELECT COUNT(*) AS cnt FROM information_schema.COLUMNS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'bookings' AND COLUMN_NAME = 'active_user_slot'`,
      [dbName]
    );
    if (Number(genCol[0]?.cnt) === 0) {
      await conn.query(`
        ALTER TABLE bookings
        ADD COLUMN active_user_slot VARCHAR(120)
        AS (IF(status = 'confirmed', CONCAT(COALESCE(user_id, 0), ':', travel_date, ':', journey_direction), NULL)) PERSISTENT
      `);
    }

    const [ukBooking] = await conn.query(
      `SELECT COUNT(*) AS cnt FROM information_schema.STATISTICS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'bookings' AND INDEX_NAME = 'uk_one_active_booking'`,
      [dbName]
    );
    if (Number(ukBooking[0]?.cnt) === 0) {
      await conn.query('ALTER TABLE bookings ADD UNIQUE KEY uk_one_active_booking (active_user_slot)');
    }

    // 5. Waitlists: user_id, pickup_stop_id, nullable student_id, faculty category
    await conn.query(`
      ALTER TABLE waitlists
      ADD COLUMN IF NOT EXISTS user_id INT DEFAULT NULL AFTER id,
      ADD COLUMN IF NOT EXISTS pickup_stop_id INT DEFAULT NULL AFTER trip_id,
      MODIFY COLUMN student_id INT DEFAULT NULL,
      MODIFY COLUMN category ENUM('female', 'male', 'faculty') NOT NULL
    `);

    await conn.query(`
      UPDATE waitlists w
      JOIN student_profiles sp ON w.student_id = sp.id
      SET w.user_id = sp.user_id
      WHERE w.user_id IS NULL
    `);

    // 6. Admin Audit Logs Table
    await conn.query(`
      CREATE TABLE IF NOT EXISTS admin_audit_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        admin_user_id INT DEFAULT NULL,
        action_type VARCHAR(60) NOT NULL,
        target_type VARCHAR(40) NOT NULL,
        target_id INT DEFAULT NULL,
        summary VARCHAR(255) NOT NULL,
        details_json JSON DEFAULT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_aal_admin FOREIGN KEY (admin_user_id) REFERENCES users(id) ON DELETE SET NULL,
        INDEX idx_aal_action (action_type, created_at),
        INDEX idx_aal_target (target_type, target_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    console.log(`[OK] ${dbName} migrated cleanly.`);
  } finally {
    await conn.end();
  }
}

async function main() {
  await migrateDb(process.env.DB_NAME || 'kle_bus_booking');
  const checkConn = await mysql.createConnection({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
  });
  const [dbs] = await checkConn.query("SHOW DATABASES LIKE 'kle_bus_booking_test'");
  await checkConn.end();
  if (dbs.length > 0) {
    await migrateDb('kle_bus_booking_test');
  }
}

main().catch((err) => {
  console.error('Migration failed:', err);
  process.exit(1);
});
