import crypto from 'crypto';
import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

async function applyToDatabase(dbName) {
  const pool = await mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: dbName,
    multipleStatements: true,
  });

  const conn = await pool.getConnection();
  try {
    console.log(`\n=== MIGRATING & SEEDING 10 DRIVER PROFILES IN ${dbName} ===`);

    // 1. Apply DDL outside transaction (MySQL implicit commit on DDL)
    await conn.query(`
      ALTER TABLE drivers
        ADD COLUMN IF NOT EXISTS driver_code VARCHAR(20) DEFAULT NULL,
        MODIFY COLUMN license_number VARCHAR(50) DEFAULT NULL,
        MODIFY COLUMN contact_number VARCHAR(20) DEFAULT NULL
    `);

    const [ukRows] = await conn.query(
      `SELECT COUNT(*) AS cnt FROM information_schema.STATISTICS
       WHERE TABLE_SCHEMA = ? AND TABLE_NAME = 'drivers' AND INDEX_NAME = 'uk_driver_code'`,
      [dbName]
    );
    if (Number(ukRows[0]?.cnt) === 0) {
      await conn.query('ALTER TABLE drivers ADD UNIQUE KEY uk_driver_code (driver_code)');
    }

    await conn.beginTransaction();

    // 2. Remove old sample driver assignments so all 10 profiles start unassigned cleanly
    await conn.query('UPDATE bus_trips SET driver_id = NULL');
    await conn.query('UPDATE driver_route_assignments SET is_active = FALSE');

    // 3. Provision Driver 01 .. Driver 10
    const [existingDrivers] = await conn.query(
      `SELECT d.id AS driver_id, d.user_id, u.email, u.full_name, d.driver_code
       FROM drivers d
       JOIN users u ON d.user_id = u.id
       ORDER BY d.id ASC`
    );

    const results = [];

    for (let i = 1; i <= 10; i++) {
      const numStr = String(i).padStart(2, '0');
      const fullName = `Driver ${numStr}`;
      const driverCode = `DRV-${numStr}`;
      const email = `driver${numStr}@kletech.ac.in`;
      const lockedHash = `!PENDING_SETUP_${crypto.randomBytes(24).toString('hex')}`;

      const byCodeOrEmail = existingDrivers.find(
        (d) =>
          (d.driver_code && d.driver_code.toUpperCase() === driverCode) ||
          (d.email && d.email.toLowerCase() === email)
      );

      // Map legacy sample drivers (id=1, id=2) in-place to Driver 01 & Driver 02 so FK references remain intact
      const legacyTarget =
        !byCodeOrEmail && (i === 1 || i === 2)
          ? existingDrivers.find((d) => Number(d.driver_id) === i)
          : null;

      const target = byCodeOrEmail || legacyTarget;

      if (target) {
        await conn.query(
          `UPDATE users
           SET full_name = ?,
               email = ?,
               phone = NULL,
               password_hash = ?,
               role = 'driver',
               account_status = 'pending_setup',
               must_change_password = TRUE,
               password_reset_token_hash = NULL,
               password_reset_expires = NULL
           WHERE id = ?`,
          [fullName, email, lockedHash, target.user_id]
        );

        await conn.query(
          `UPDATE drivers
           SET driver_code = ?,
               license_number = NULL,
               contact_number = NULL,
               experience_years = 0,
               status = 'available',
               assigned_route_id = NULL,
               assigned_bus_id = NULL,
               is_active = TRUE
           WHERE id = ?`,
          [driverCode, target.driver_id]
        );

        results.push({ driver_id: target.driver_id, user_id: target.user_id, driverCode, fullName, email, action: 'converted_pending' });
      } else {
        const [uRes] = await conn.query(
          `INSERT INTO users (email, password_hash, full_name, phone, role, account_status, must_change_password)
           VALUES (?, ?, ?, NULL, 'driver', 'pending_setup', TRUE)`,
          [email, lockedHash, fullName]
        );
        const newUserId = uRes.insertId;

        const [dRes] = await conn.query(
          `INSERT INTO drivers (user_id, driver_code, license_number, contact_number, experience_years, status, assigned_route_id, assigned_bus_id, is_active)
           VALUES (?, ?, NULL, NULL, 0, 'available', NULL, NULL, TRUE)`,
          [newUserId, driverCode]
        );

        results.push({ driver_id: dRes.insertId, user_id: newUserId, driverCode, fullName, email, action: 'inserted_pending' });
      }
    }

    await conn.commit();
    console.table(results);
    console.log(`[OK] ${dbName}: 10 pending unassigned driver profiles ready.`);
  } catch (err) {
    try {
      await conn.rollback();
    } catch {}
    throw err;
  } finally {
    conn.release();
    await pool.end();
  }
}

async function main() {
  await applyToDatabase(process.env.DB_NAME || 'kle_bus_booking');
  // Also sync isolated test database if it exists
  try {
    const checkConn = await mysql.createConnection({
      host: process.env.DB_HOST || 'localhost',
      port: Number(process.env.DB_PORT) || 3306,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
    });
    const [dbs] = await checkConn.query("SHOW DATABASES LIKE 'kle_bus_booking_test'");
    await checkConn.end();
    if (dbs.length > 0) {
      await applyToDatabase('kle_bus_booking_test');
    }
  } catch (err) {
    console.warn('Skipping test DB sync:', err.message);
  }
}

main().catch((err) => {
  console.error('Driver migration/seed failed:', err);
  process.exit(1);
});
