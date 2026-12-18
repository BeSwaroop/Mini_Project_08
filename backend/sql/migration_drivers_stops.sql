-- Migration: Multiple Drivers, Fixed Route Assignment and Stop-Wise Passenger Count
-- KLE Technological University — Dr. M. S. Sheshgiri Campus, Belagavi
-- Campus Transport & Slot Booking System

USE kle_bus_booking;

-- 1. Alter drivers table to support fixed route & bus assignment and active status
ALTER TABLE drivers
    ADD COLUMN IF NOT EXISTS assigned_route_id INT DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS assigned_bus_id INT DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;

-- Add foreign keys if they don't already exist
SET @fk_dr_exists = (
    SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
    WHERE CONSTRAINT_SCHEMA = 'kle_bus_booking'
      AND TABLE_NAME = 'drivers'
      AND CONSTRAINT_NAME = 'fk_driver_route'
);
SET @sql = IF(@fk_dr_exists = 0, 'ALTER TABLE drivers ADD CONSTRAINT fk_driver_route FOREIGN KEY (assigned_route_id) REFERENCES routes(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @fk_db_exists = (
    SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
    WHERE CONSTRAINT_SCHEMA = 'kle_bus_booking'
      AND TABLE_NAME = 'drivers'
      AND CONSTRAINT_NAME = 'fk_driver_bus'
);
SET @sql = IF(@fk_db_exists = 0, 'ALTER TABLE drivers ADD CONSTRAINT fk_driver_bus FOREIGN KEY (assigned_bus_id) REFERENCES buses(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 2. Alter bookings table to store route_id and pickup_stop_id
ALTER TABLE bookings
    ADD COLUMN IF NOT EXISTS route_id INT DEFAULT NULL,
    ADD COLUMN IF NOT EXISTS pickup_stop_id INT DEFAULT NULL;

SET @fk_br_exists = (
    SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
    WHERE CONSTRAINT_SCHEMA = 'kle_bus_booking'
      AND TABLE_NAME = 'bookings'
      AND CONSTRAINT_NAME = 'fk_booking_route'
);
SET @sql = IF(@fk_br_exists = 0, 'ALTER TABLE bookings ADD CONSTRAINT fk_booking_route FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @fk_bs_exists = (
    SELECT COUNT(*) FROM information_schema.TABLE_CONSTRAINTS
    WHERE CONSTRAINT_SCHEMA = 'kle_bus_booking'
      AND TABLE_NAME = 'bookings'
      AND CONSTRAINT_NAME = 'fk_booking_stop'
);
SET @sql = IF(@fk_bs_exists = 0, 'ALTER TABLE bookings ADD CONSTRAINT fk_booking_stop FOREIGN KEY (pickup_stop_id) REFERENCES stops(id) ON DELETE SET NULL', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- Create index for high-performance stop-wise aggregation
SET @idx_stop_exists = (
    SELECT COUNT(*) FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = 'kle_bus_booking'
      AND TABLE_NAME = 'bookings'
      AND INDEX_NAME = 'idx_booking_stop'
);
SET @sql = IF(@idx_stop_exists = 0, 'CREATE INDEX idx_booking_stop ON bookings (trip_id, travel_date, pickup_stop_id, status)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

-- 3. Create driver_route_assignments table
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Create transport_policies table for stop skipping and cutoff rules
CREATE TABLE IF NOT EXISTS transport_policies (
    id INT AUTO_INCREMENT PRIMARY KEY,
    policy_key VARCHAR(50) NOT NULL UNIQUE,
    policy_value VARCHAR(255) NOT NULL,
    description VARCHAR(255) DEFAULT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Seed default transport policies
INSERT INTO transport_policies (policy_key, policy_value, description)
VALUES 
    ('allow_stop_skipping', 'false', 'Permit drivers to bypass zero-booking stops when safety cutoff has passed'),
    ('booking_cutoff_minutes', '15', 'Minutes before trip departure when passenger counts become final for drivers'),
    ('require_admin_approval_for_skipping', 'true', 'Require transport cell admin authorization before driver can skip stops')
ON DUPLICATE KEY UPDATE 
    description = VALUES(description);

-- 5. Create stop_boarding_logs table for driver boarding recording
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
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Backfill existing data
-- A. Backfill route_id in bookings from bus_trips
UPDATE bookings b
JOIN bus_trips bt ON b.trip_id = bt.id
SET b.route_id = bt.route_id
WHERE b.route_id IS NULL;

-- B. Backfill pickup_stop_id from student default stop or route's first stop
UPDATE bookings b
JOIN student_profiles sp ON b.student_id = sp.id
SET b.pickup_stop_id = sp.default_pickup_stop_id
WHERE b.pickup_stop_id IS NULL AND sp.default_pickup_stop_id IS NOT NULL;

-- If still null, assign the origin stop (stop_order = 1) for that route
UPDATE bookings b
JOIN route_stops rs ON b.route_id = rs.route_id AND rs.stop_order = 1
SET b.pickup_stop_id = rs.stop_id
WHERE b.pickup_stop_id IS NULL;

-- C. Set initial fixed route assignments for existing drivers
UPDATE drivers SET assigned_route_id = 1, assigned_bus_id = 1 WHERE id = 1 AND assigned_route_id IS NULL;
UPDATE drivers SET assigned_route_id = 2, assigned_bus_id = 2 WHERE id = 2 AND assigned_route_id IS NULL;

-- D. Insert into driver_route_assignments
INSERT IGNORE INTO driver_route_assignments (driver_id, route_id, bus_id, is_active)
SELECT 1, 1, 1, TRUE FROM DUAL
WHERE NOT EXISTS (SELECT 1 FROM driver_route_assignments WHERE driver_id = 1 AND route_id = 1);

INSERT IGNORE INTO driver_route_assignments (driver_id, route_id, bus_id, is_active)
SELECT 2, 2, 2, TRUE FROM DUAL
WHERE NOT EXISTS (SELECT 2 FROM driver_route_assignments WHERE driver_id = 2 AND route_id = 2);

