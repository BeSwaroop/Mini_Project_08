-- Migration: 10 Unassigned Pending Driver Profiles Support
-- KLE Technological University — Dr. M. S. Sheshgiri Campus, Belagavi

USE kle_bus_booking;

ALTER TABLE drivers
    ADD COLUMN IF NOT EXISTS driver_code VARCHAR(20) DEFAULT NULL,
    MODIFY COLUMN license_number VARCHAR(50) DEFAULT NULL,
    MODIFY COLUMN contact_number VARCHAR(20) DEFAULT NULL;

SET @uk_dc_exists = (
    SELECT COUNT(*) FROM information_schema.STATISTICS
    WHERE TABLE_SCHEMA = DATABASE()
      AND TABLE_NAME = 'drivers'
      AND INDEX_NAME = 'uk_driver_code'
);
SET @sql = IF(@uk_dc_exists = 0, 'ALTER TABLE drivers ADD UNIQUE KEY uk_driver_code (driver_code)', 'SELECT 1');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;
