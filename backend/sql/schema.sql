-- KLE Technological University, Dr. M. S. Sheshgiri Campus, Belagavi
-- Bus Seat and Slot Booking System - Sprint 1 + Sprint 2 Schema
-- Optimized for XAMPP MySQL (InnoDB, UTF-8)

CREATE DATABASE IF NOT EXISTS kle_bus_booking;
USE kle_bus_booking;

-- 1. Users Table (Core credentials & Role-Based Authentication)
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(120) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    phone VARCHAR(20) DEFAULT NULL,
    role ENUM('student', 'driver', 'admin', 'faculty') NOT NULL DEFAULT 'student',
    account_status ENUM('active', 'inactive', 'pending_setup') NOT NULL DEFAULT 'active',
    must_change_password BOOLEAN NOT NULL DEFAULT FALSE,
    password_reset_token_hash VARCHAR(64) DEFAULT NULL,
    password_reset_expires DATETIME DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_user_role (role)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Stops Master Table
CREATE TABLE IF NOT EXISTS stops (
    id INT AUTO_INCREMENT PRIMARY KEY,
    stop_name VARCHAR(120) NOT NULL UNIQUE,
    landmark VARCHAR(150) DEFAULT NULL,
    latitude DECIMAL(10, 7) DEFAULT NULL,
    longitude DECIMAL(10, 7) DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Student Profiles Table (1-to-1 extension with users, category-aware)
CREATE TABLE IF NOT EXISTS student_profiles (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL UNIQUE,
    usn VARCHAR(30) NOT NULL UNIQUE,
    department VARCHAR(80) NOT NULL,
    semester INT DEFAULT NULL,
    gender ENUM('male', 'female', 'other') NOT NULL DEFAULT 'male',
    default_pickup_stop_id INT DEFAULT NULL,
    record_status ENUM('verified', 'needs_review', 'duplicate_conflict') NOT NULL DEFAULT 'verified',
    review_notes VARCHAR(255) DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_student_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_student_stop FOREIGN KEY (default_pickup_stop_id) REFERENCES stops(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Drivers Table (1-to-1 extension with users, fixed route & bus assignment)
CREATE TABLE IF NOT EXISTS drivers (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT NOT NULL UNIQUE,
    driver_code VARCHAR(20) DEFAULT NULL UNIQUE,
    license_number VARCHAR(50) DEFAULT NULL UNIQUE,
    contact_number VARCHAR(20) DEFAULT NULL,
    experience_years INT DEFAULT 0,
    status ENUM('available', 'on_trip', 'off_duty') DEFAULT 'available',
    assigned_route_id INT DEFAULT NULL,
    assigned_bus_id INT DEFAULT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_driver_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_driver_route FOREIGN KEY (assigned_route_id) REFERENCES routes(id) ON DELETE SET NULL,
    CONSTRAINT fk_driver_bus FOREIGN KEY (assigned_bus_id) REFERENCES buses(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Buses Fleet Table (Category-wise capacity: female + male = total)
CREATE TABLE IF NOT EXISTS buses (
    id INT AUTO_INCREMENT PRIMARY KEY,
    bus_number VARCHAR(20) NOT NULL UNIQUE,
    registration_number VARCHAR(30) NOT NULL UNIQUE,
    total_seats INT NOT NULL DEFAULT 50,
    female_seats INT NOT NULL DEFAULT 20,
    male_seats INT NOT NULL DEFAULT 25,
    faculty_seats INT NOT NULL DEFAULT 5,
    status ENUM('active', 'maintenance', 'inactive') NOT NULL DEFAULT 'active',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_bus_status (status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 6. Routes Master Table (KLE Tech Official R1 to R8)
CREATE TABLE IF NOT EXISTS routes (
    id INT AUTO_INCREMENT PRIMARY KEY,
    route_code VARCHAR(10) NOT NULL UNIQUE,
    route_name VARCHAR(100) NOT NULL,
    start_point VARCHAR(100) NOT NULL,
    destination VARCHAR(100) NOT NULL DEFAULT 'KLE Tech Sheshgiri Campus',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    description TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 7. Route_Stops (Junction table with verified road distance & estimated time)
CREATE TABLE IF NOT EXISTS route_stops (
    id INT AUTO_INCREMENT PRIMARY KEY,
    route_id INT NOT NULL,
    stop_id INT NOT NULL,
    stop_order INT NOT NULL,
    scheduled_pickup_time VARCHAR(20) DEFAULT NULL,
    distance_to_next_km DECIMAL(5, 2) DEFAULT 2.00,
    time_to_next_min INT DEFAULT 5,
    CONSTRAINT fk_routestops_route FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE,
    CONSTRAINT fk_routestops_stop FOREIGN KEY (stop_id) REFERENCES stops(id) ON DELETE CASCADE,
    UNIQUE KEY uk_route_stop_order (route_id, stop_order),
    UNIQUE KEY uk_route_stop (route_id, stop_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 8. Bus_Trips Table (Trips 01–05, Trip 05 Saturday-only return)
CREATE TABLE IF NOT EXISTS bus_trips (
    id INT AUTO_INCREMENT PRIMARY KEY,
    trip_code VARCHAR(20) NOT NULL,
    trip_name VARCHAR(100) NOT NULL,
    trip_type ENUM('morning_pickup', 'regular_return', 'saturday_return') NOT NULL,
    route_id INT NOT NULL,
    bus_id INT DEFAULT NULL,
    driver_id INT DEFAULT NULL,
    departure_time TIME NOT NULL,
    arrival_time TIME NOT NULL,
    operating_days VARCHAR(50) NOT NULL DEFAULT 'Mon-Fri',
    status ENUM('scheduled', 'in_progress', 'completed', 'cancelled') NOT NULL DEFAULT 'scheduled',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_trip_route FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE,
    CONSTRAINT fk_trip_bus FOREIGN KEY (bus_id) REFERENCES buses(id) ON DELETE SET NULL,
    CONSTRAINT fk_trip_driver FOREIGN KEY (driver_id) REFERENCES drivers(id) ON DELETE SET NULL,
    INDEX idx_trip_route (route_id),
    INDEX idx_trip_days (operating_days)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 9. Bookings Table (Category-based reservation with stop-wise passenger tracking)
CREATE TABLE IF NOT EXISTS bookings (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT DEFAULT NULL,
    student_id INT DEFAULT NULL,
    trip_id INT NOT NULL,
    route_id INT DEFAULT NULL,
    pickup_stop_id INT DEFAULT NULL,
    travel_date DATE NOT NULL,
    journey_direction ENUM('morning_pickup', 'regular_return', 'saturday_return') NOT NULL,
    category ENUM('female', 'male', 'faculty') NOT NULL,
    status ENUM('confirmed', 'cancelled') NOT NULL DEFAULT 'confirmed',
    active_user_slot VARCHAR(120) AS (IF(status = 'confirmed', CONCAT(COALESCE(user_id, 0), ':', travel_date, ':', journey_direction), NULL)) PERSISTENT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_booking_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
    CONSTRAINT fk_booking_student FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
    CONSTRAINT fk_booking_trip FOREIGN KEY (trip_id) REFERENCES bus_trips(id) ON DELETE CASCADE,
    CONSTRAINT fk_booking_route FOREIGN KEY (route_id) REFERENCES routes(id) ON DELETE CASCADE,
    CONSTRAINT fk_booking_stop FOREIGN KEY (pickup_stop_id) REFERENCES stops(id) ON DELETE SET NULL,
    UNIQUE KEY uk_one_active_booking (active_user_slot),
    INDEX idx_booking_restriction (student_id, travel_date, journey_direction, status),
    INDEX idx_booking_stop (trip_id, travel_date, pickup_stop_id, status)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 10. Waitlists Table (FIFO + Priority Queue, separate male/female/faculty queues)
CREATE TABLE IF NOT EXISTS waitlists (
    id INT AUTO_INCREMENT PRIMARY KEY,
    user_id INT DEFAULT NULL,
    student_id INT DEFAULT NULL,
    trip_id INT NOT NULL,
    pickup_stop_id INT DEFAULT NULL,
    travel_date DATE NOT NULL,
    journey_direction ENUM('morning_pickup', 'regular_return', 'saturday_return') NOT NULL,
    category ENUM('female', 'male', 'faculty') NOT NULL,
    position INT NOT NULL,
    priority INT NOT NULL DEFAULT 0,
    is_urgent BOOLEAN NOT NULL DEFAULT FALSE,
    status ENUM('waiting', 'allocated', 'cancelled') NOT NULL DEFAULT 'waiting',
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_waitlist_student FOREIGN KEY (student_id) REFERENCES student_profiles(id) ON DELETE CASCADE,
    CONSTRAINT fk_waitlist_trip FOREIGN KEY (trip_id) REFERENCES bus_trips(id) ON DELETE CASCADE,
    INDEX idx_waitlist_queue (trip_id, travel_date, category, status, priority, created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 11. Trip Availability Table (Row-level lockable resource for E1 Concurrent Slot Allocation Engine)
CREATE TABLE IF NOT EXISTS trip_availability (
    id INT AUTO_INCREMENT PRIMARY KEY,
    trip_id INT NOT NULL,
    travel_date DATE NOT NULL,
    total_capacity INT NOT NULL,
    total_booked INT NOT NULL DEFAULT 0,
    total_available INT NOT NULL,
    female_capacity INT NOT NULL,
    female_booked INT NOT NULL DEFAULT 0,
    female_available INT NOT NULL,
    male_capacity INT NOT NULL,
    male_booked INT NOT NULL DEFAULT 0,
    male_available INT NOT NULL,
    faculty_capacity INT NOT NULL DEFAULT 5,
    faculty_booked INT NOT NULL DEFAULT 0,
    faculty_available INT NOT NULL DEFAULT 5,
    version INT NOT NULL DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_avail_trip FOREIGN KEY (trip_id) REFERENCES bus_trips(id) ON DELETE CASCADE,
    UNIQUE KEY uk_trip_date (trip_id, travel_date),
    INDEX idx_avail_lookup (trip_id, travel_date, female_available, male_available)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 12. Idempotency Keys Table (Request deduplication for E1 Engine)
CREATE TABLE IF NOT EXISTS idempotency_keys (
    id INT AUTO_INCREMENT PRIMARY KEY,
    idempotency_key VARCHAR(128) NOT NULL UNIQUE,
    user_id INT NOT NULL,
    request_hash VARCHAR(64) NOT NULL,
    status ENUM('pending', 'completed', 'failed') NOT NULL DEFAULT 'pending',
    response_code INT DEFAULT NULL,
    response_body JSON DEFAULT NULL,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    expires_at DATETIME NOT NULL,
    INDEX idx_idempotency_lookup (idempotency_key, user_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 13. Driver Route Assignments Table (Historical and active fixed route assignments)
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

-- 14. Transport Policies Table (Stop skipping policy and booking cutoff configuration)
CREATE TABLE IF NOT EXISTS transport_policies (
    id INT AUTO_INCREMENT PRIMARY KEY,
    policy_key VARCHAR(50) NOT NULL UNIQUE,
    policy_value VARCHAR(255) NOT NULL,
    description VARCHAR(255) DEFAULT NULL,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 15. Stop Boarding Logs Table (Driver recorded pickup and boarding verification)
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
