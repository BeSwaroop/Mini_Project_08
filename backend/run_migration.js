import db from './config/db.js';

async function columnExists(table, column) {
  const [rows] = await db.query(
    `SELECT COUNT(*) as cnt FROM information_schema.COLUMNS 
     WHERE TABLE_SCHEMA = 'kle_bus_booking' AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
    [table, column]
  );
  return Number(rows[0]?.cnt) > 0;
}

async function tableExists(table) {
  const [rows] = await db.query(
    `SELECT COUNT(*) as cnt FROM information_schema.TABLES 
     WHERE TABLE_SCHEMA = 'kle_bus_booking' AND TABLE_NAME = ?`,
    [table]
  );
  return Number(rows[0]?.cnt) > 0;
}

async function run() {
  console.log('[MIGRATION] Starting schema migration for Drivers, Route Assignments, and Stop Counts...');

  // 1. Alter drivers table
  if (!(await columnExists('drivers', 'assigned_route_id'))) {
    console.log('+ Adding assigned_route_id to drivers...');
    await db.query('ALTER TABLE drivers ADD COLUMN assigned_route_id INT DEFAULT NULL');
    await db.query('ALTER TABLE drivers ADD CONSTRAINT fk_driver_route FOREIGN KEY (assigned_route_id) REFERENCES routes(id) ON DELETE SET NULL');
  }

  if (!(await columnExists('drivers', 'assigned_bus_id'))) {
    console.log('+ Adding assigned_bus_id to drivers...');
    await db.query('ALTER TABLE drivers ADD COLUMN assigned_bus_id INT DEFAULT NULL');
    await db.query('ALTER TABLE drivers ADD CONSTRAINT fk_driver_bus FOREIGN KEY (assigned_bus_id) REFERENCES buses(id) ON DELETE SET NULL');
  }

  if (!(await columnExists('drivers', 'is_active'))) {
    console.log('+ Adding is_active to drivers...');
    await db.query('ALTER TABLE drivers ADD COLUMN is_active BOOLEAN NOT NULL DEFAULT TRUE');
  }

  // 2. Alter bookings table
  if (!(await columnExists('bookings', 'route_id'))) {
    console.log('+ Adding route_id to bookings...');
    await db.query('ALTER TABLE bookings ADD COLUMN route_id INT DEFAULT NULL');
    await db.query('ALTER TABLE bookings ADD CONSTRAINT fk_booking_route FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE');
  }

  if (!(await columnExists('bookings', 'pickup_stop_id'))) {
    console.log('+ Adding pickup_stop_id to bookings...');
    await db.query('ALTER TABLE bookings ADD COLUMN pickup_stop_id INT DEFAULT NULL');
    await db.query('ALTER TABLE bookings ADD CONSTRAINT fk_booking_stop FOREIGN KEY (pickup_stop_id) REFERENCES stops(id) ON DELETE SET NULL');
    try {
      await db.query('CREATE INDEX idx_booking_stop ON bookings (trip_id, travel_date, pickup_stop_id, status)');
    } catch (e) {}
  }

  // 3. Create driver_route_assignments table
  if (!(await tableExists('driver_route_assignments'))) {
    console.log('+ Creating driver_route_assignments table...');
    await db.query(`
      CREATE TABLE IF NOT EXISTS driver_route_assignments (
        id INT AUTO_INCREMENT PRIMARY KEY,
        driver_id INT NOT NULL,
        route_id INT NOT NULL,
        bus_id INT DEFAULT NULL,
        assigned_by INT DEFAULT NULL,
        assignment_date DATE DEFAULT NULL,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
        CONSTRAINT fk_dra_driver FOREIGN KEY (driver_id) REFERENCES drivers(id) ON DELETE CASCADE,
        CONSTRAINT fk_dra_route FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE,
        CONSTRAINT fk_dra_bus FOREIGN KEY (bus_id) REFERENCES buses(id) ON DELETE SET NULL,
        INDEX idx_dra_driver_active (driver_id, is_active)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  }

  // 4. Create transport_policies table
  if (!(await tableExists('transport_policies'))) {
    console.log('+ Creating transport_policies table...');
    await db.query(`
      CREATE TABLE IF NOT EXISTS transport_policies (
        id INT AUTO_INCREMENT PRIMARY KEY,
        policy_key VARCHAR(50) NOT NULL UNIQUE,
        policy_value VARCHAR(255) NOT NULL,
        description VARCHAR(255) DEFAULT NULL,
        updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  }

  // Seed default policies
  await db.query(`
    INSERT INTO transport_policies (policy_key, policy_value, description)
    VALUES 
      ('allow_stop_skipping', 'false', 'Permit drivers to bypass zero-booking stops when safety cutoff has passed'),
      ('booking_cutoff_minutes', '15', 'Minutes before trip departure when passenger counts become final for drivers'),
      ('require_admin_approval_for_skipping', 'true', 'Require transport cell admin authorization before driver can skip stops')
    ON DUPLICATE KEY UPDATE description = VALUES(description)
  `);

  // 5. Create stop_boarding_logs table
  if (!(await tableExists('stop_boarding_logs'))) {
    console.log('+ Creating stop_boarding_logs table...');
    await db.query(`
      CREATE TABLE IF NOT EXISTS stop_boarding_logs (
        id INT AUTO_INCREMENT PRIMARY KEY,
        trip_id INT NOT NULL,
        travel_date DATE NOT NULL,
        stop_id INT NOT NULL,
        driver_id INT NOT NULL,
        boarding_status ENUM('pending', 'completed') NOT NULL DEFAULT 'completed',
        actual_boarding_count INT NOT NULL DEFAULT 0,
        completed_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_sbl_trip FOREIGN KEY (trip_id) REFERENCES bus_trips(id) ON DELETE CASCADE,
        CONSTRAINT fk_sbl_stop FOREIGN KEY (stop_id) REFERENCES stops(id) ON DELETE CASCADE,
        CONSTRAINT fk_sbl_driver FOREIGN KEY (driver_id) REFERENCES drivers(id) ON DELETE CASCADE,
        UNIQUE KEY uk_trip_date_stop (trip_id, travel_date, stop_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
  }

  // 6. Backfill existing bookings
  console.log('+ Backfilling bookings route_id and pickup_stop_id...');
  await db.query(`
    UPDATE bookings b
    JOIN bus_trips bt ON b.trip_id = bt.id
    SET b.route_id = bt.route_id
    WHERE b.route_id IS NULL
  `);

  await db.query(`
    UPDATE bookings b
    JOIN student_profiles sp ON b.student_id = sp.id
    SET b.pickup_stop_id = sp.default_pickup_stop_id
    WHERE b.pickup_stop_id IS NULL AND sp.default_pickup_stop_id IS NOT NULL
  `);

  await db.query(`
    UPDATE bookings b
    JOIN route_stops rs ON b.route_id = rs.route_id AND rs.stop_order = 1
    SET b.pickup_stop_id = rs.stop_id
    WHERE b.pickup_stop_id IS NULL
  `);

  // 7. Configure initial fixed route assignments for drivers
  console.log('+ Setting initial fixed route assignments for Ramesh Patil & Manjunath Belagavi...');
  await db.query('UPDATE drivers SET assigned_route_id = 1, assigned_bus_id = 1 WHERE id = 1');
  await db.query('UPDATE drivers SET assigned_route_id = 2, assigned_bus_id = 2 WHERE id = 2');

  // Insert active records into driver_route_assignments
  const [d1] = await db.query('SELECT id FROM driver_route_assignments WHERE driver_id = 1 AND route_id = 1');
  if (d1.length === 0) {
    await db.query('INSERT INTO driver_route_assignments (driver_id, route_id, bus_id, is_active) VALUES (1, 1, 1, TRUE)');
  }

  const [d2] = await db.query('SELECT id FROM driver_route_assignments WHERE driver_id = 2 AND route_id = 2');
  if (d2.length === 0) {
    await db.query('INSERT INTO driver_route_assignments (driver_id, route_id, bus_id, is_active) VALUES (2, 2, 2, TRUE)');
  }

  console.log('[MIGRATION COMPLETE] Schema successfully enhanced!');
  process.exit(0);
}

run().catch(err => {
  console.error('[MIGRATION ERROR]', err);
  process.exit(1);
});
