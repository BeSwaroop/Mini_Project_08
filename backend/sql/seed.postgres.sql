-- KLE Technological University, Dr. M. S. Sheshgiri Campus, Belagavi
-- Official Routes R1 - R8, Bus Fleet, Trips, Drivers, Students & Policies Seed Script (PostgreSQL / Supabase)

-- 1. Stops (28 Verified Belagavi & Campus Stops)
INSERT INTO stops (id, stop_name, landmark, latitude, longitude) VALUES
(1, 'Indal Main Gate', 'Indal Colony Entrance', 15.8912000, 74.5204000),
(2, 'Nehru Nagar Circle', 'Near Nehru Nagar Bus Bay', 15.8821000, 74.5152000),
(3, 'Kolhapur Circle', 'Opposite Traffic Police Kiosk', 15.8753000, 74.5110000),
(4, 'Fort Lake View', 'Near Fort Lake Garden', 15.8670000, 74.5090000),
(5, 'Belagavi CBT', 'Central Bus Terminal Platform 4', 15.8610000, 74.5050000),
(6, 'Hanuman Nagar 1st Cross', 'Near Maruti Temple', 15.8789000, 74.5298000),
(7, 'Club Road Junction', 'Near Belgaum Club', 15.8680000, 74.5210000),
(8, 'Bogarves Circle', 'Near Bogarves Bus Shelter', 15.8540000, 74.5080000),
(9, 'Mahantesh Nagar Circle', 'Near Syndicate Bank', 15.8850000, 74.5380000),
(10, 'MM Extension Cross', 'Near Post Office', 15.8760000, 74.5310000),
(11, 'Camp Cantonment Board', 'Opposite St. Pauls School', 15.8510000, 74.5010000),
(12, 'Kanabargi Bus Stand', 'Village Gram Panchayat', 15.9010000, 74.5420000),
(13, 'Auto Nagar Junction', 'Industrial Area Entry', 15.8900000, 74.5350000),
(14, 'Chennamma Circle', 'Rani Chennamma Statue', 15.8590000, 74.5100000),
(15, 'Tilakwadi 1st Gate', 'Railway Crossing Gate 1', 15.8450000, 74.5050000),
(16, 'Nath Pai Circle', 'Shahpur Main Road', 15.8390000, 74.5140000),
(17, 'Vadgaon Market', 'Vadgaon Old Post Office', 15.8320000, 74.5190000),
(18, 'Khasbag Corner', 'Near Shivaji Ground', 15.8300000, 74.5110000),
(19, 'Sahyadri Nagar Water Tank', 'Near Water Treatment Unit', 15.8920000, 74.4980000),
(20, 'Ganesh Temple Cross', 'Sahyadri Colony', 15.8810000, 74.4990000),
(21, 'Mandoli Road Corner', 'Near Belagavi Military Camp', 15.8620000, 74.4950000),
(22, 'Sambre Airport Road Junction', 'Air Force Base Turn', 15.8615000, 74.6050000),
(23, 'Mutyanatti Cross', 'State Highway 20', 15.8600000, 74.5750000),
(24, 'Gandhi Nagar Arch', 'Near Super Market', 15.8610000, 74.5450000),
(25, 'Khanapur Depot', 'Khanapur Old Bus Stand', 15.6350000, 74.5160000),
(26, 'Peeranwadi Cross', 'Near NH 4A Bypass', 15.8150000, 74.4750000),
(27, 'Macche Industrial Area', 'Near Tata Motors Depot', 15.8180000, 74.4880000),
(28, 'KLE Tech Sheshgiri Campus', 'Main Gate, Udyambag, Belagavi', 15.8285000, 74.4938000)
ON CONFLICT DO NOTHING;

-- 2. Official KLE Tech Routes (R1 - R8)
INSERT INTO routes (id, route_code, route_name, start_point, destination, is_active, description) VALUES
(1, 'R1', 'Indal', 'Indal Main Gate', 'KLE Tech Sheshgiri Campus', 1, 'Covers Indal, Nehru Nagar, Kolhapur Circle, CBT to Campus'),
(2, 'R2', 'Hanuman Nagar', 'Hanuman Nagar 1st Cross', 'KLE Tech Sheshgiri Campus', 1, 'Covers Hanuman Nagar, Club Road, Bogarves to Campus'),
(3, 'R3', 'Mahantesh Nagar', 'Mahantesh Nagar Circle', 'KLE Tech Sheshgiri Campus', 1, 'Covers Mahantesh Nagar, MM Ext, Camp to Campus'),
(4, 'R4', 'Kanabargi', 'Kanabargi Bus Stand', 'KLE Tech Sheshgiri Campus', 1, 'Covers Kanabargi, Auto Nagar, Chennamma Circle, Tilakwadi'),
(5, 'R5', 'Shahpur', 'Nath Pai Circle', 'KLE Tech Sheshgiri Campus', 1, 'Covers Shahpur, Vadgaon, Khasbag to Campus'),
(6, 'R6', 'Sahyadri Nagar', 'Sahyadri Nagar Water Tank', 'KLE Tech Sheshgiri Campus', 1, 'Covers Sahyadri Nagar, Ganesh Temple, Mandoli Road to Campus'),
(7, 'R7', 'Samra', 'Sambre Airport Road Junction', 'KLE Tech Sheshgiri Campus', 1, 'Covers Samre/Sambre, Mutyanatti, Gandhi Nagar to Campus'),
(8, 'R8', 'Khanapur', 'Khanapur Depot', 'KLE Tech Sheshgiri Campus', 1, 'Covers Khanapur, Peeranwadi, Macche to Campus')
ON CONFLICT DO NOTHING;

-- 3. Route_Stops with Verified Distances & Times
INSERT INTO route_stops (route_id, stop_id, stop_order, scheduled_pickup_time, distance_to_next_km, time_to_next_min) VALUES
(1, 1, 1, '07:45 AM', 1.80, 5),
(1, 2, 2, '07:55 AM', 1.20, 4),
(1, 3, 3, '08:05 AM', 1.00, 3),
(1, 4, 4, '08:15 AM', 1.10, 4),
(1, 5, 5, '08:25 AM', 3.50, 10),
(1, 28, 6, '08:45 AM', 0.00, 0),
(2, 6, 1, '07:50 AM', 1.50, 5),
(2, 7, 2, '08:05 AM', 1.80, 5),
(2, 8, 3, '08:20 AM', 3.20, 9),
(2, 28, 4, '08:45 AM', 0.00, 0),
(3, 9, 1, '07:40 AM', 1.30, 4),
(3, 10, 2, '07:55 AM', 3.20, 9),
(3, 11, 3, '08:15 AM', 3.60, 10),
(3, 28, 4, '08:45 AM', 0.00, 0),
(4, 12, 1, '07:35 AM', 1.60, 5),
(4, 13, 2, '07:50 AM', 3.80, 10),
(4, 14, 3, '08:10 AM', 1.80, 5),
(4, 15, 4, '08:25 AM', 2.40, 7),
(4, 28, 5, '08:45 AM', 0.00, 0),
(5, 16, 1, '08:00 AM', 1.20, 4),
(5, 17, 2, '08:12 AM', 0.90, 3),
(5, 18, 3, '08:25 AM', 2.50, 7),
(5, 28, 4, '08:45 AM', 0.00, 0),
(6, 19, 1, '07:45 AM', 1.10, 3),
(6, 20, 2, '08:00 AM', 2.30, 6),
(6, 21, 3, '08:20 AM', 4.10, 11),
(6, 28, 4, '08:45 AM', 0.00, 0),
(7, 22, 1, '07:30 AM', 3.80, 8),
(7, 23, 2, '07:50 AM', 3.60, 8),
(7, 24, 3, '08:10 AM', 5.80, 14),
(7, 28, 4, '08:45 AM', 0.00, 0),
(8, 25, 1, '07:20 AM', 18.50, 24),
(8, 26, 2, '07:50 AM', 2.10, 5),
(8, 27, 3, '08:15 AM', 1.90, 5),
(8, 28, 4, '08:45 AM', 0.00, 0)
ON CONFLICT DO NOTHING;

-- 4. Buses Fleet (female + male + faculty = total)
INSERT INTO buses (id, bus_number, registration_number, total_seats, female_seats, male_seats, faculty_seats, status) VALUES
(1, 'BUS-01', 'KA-22-F-1011', 52, 18, 29, 5, 'active'),
(2, 'BUS-02', 'KA-22-F-1012', 50, 18, 27, 5, 'active'),
(3, 'BUS-03', 'KA-22-F-1013', 52, 18, 29, 5, 'active'),
(4, 'BUS-04', 'KA-22-F-1014', 48, 17, 26, 5, 'active'),
(5, 'BUS-05', 'KA-22-F-1015', 52, 18, 29, 5, 'active'),
(6, 'BUS-06', 'KA-22-F-1016', 50, 18, 27, 5, 'active'),
(7, 'BUS-07', 'KA-22-F-1017', 52, 18, 29, 5, 'active'),
(8, 'BUS-08', 'KA-22-F-1018', 55, 20, 30, 5, 'active')
ON CONFLICT DO NOTHING;

-- 5. Users (Password: 'password123')
INSERT INTO users (id, email, password_hash, full_name, phone, role, account_status, must_change_password) VALUES
(1, 'admin@kletech.ac.in', '$2a$10$p9s2gNH.IfYX.BgdOaFT.urS/lpIkbFHnQ4vAEVk8AeJYwXXAL7sK', 'Dr. S. K. Transport Admin', '9845012345', 'admin', 'active', FALSE),
(2, 'driver.ramesh@kletech.ac.in', '$2a$10$p9s2gNH.IfYX.BgdOaFT.urS/lpIkbFHnQ4vAEVk8AeJYwXXAL7sK', 'Ramesh Patil', '9448123456', 'driver', 'active', FALSE),
(3, 'driver.manjunath@kletech.ac.in', '$2a$10$p9s2gNH.IfYX.BgdOaFT.urS/lpIkbFHnQ4vAEVk8AeJYwXXAL7sK', 'Manjunath Belagavi', '9448123457', 'driver', 'active', FALSE),
(4, '02fe24bcs001@kletech.ac.in', '$2a$10$p9s2gNH.IfYX.BgdOaFT.urS/lpIkbFHnQ4vAEVk8AeJYwXXAL7sK', 'Aarav Kulkarni', '9845112233', 'student', 'active', FALSE),
(5, '02fe24bcs019@kletech.ac.in', '$2a$10$p9s2gNH.IfYX.BgdOaFT.urS/lpIkbFHnQ4vAEVk8AeJYwXXAL7sK', 'Swaroop Hegde', '9845998877', 'student', 'active', FALSE),
(6, '02fe24bcs045@kletech.ac.in', '$2a$10$p9s2gNH.IfYX.BgdOaFT.urS/lpIkbFHnQ4vAEVk8AeJYwXXAL7sK', 'Ananya Rao', '9845667788', 'student', 'active', FALSE)
ON CONFLICT DO NOTHING;

-- 6. Drivers
INSERT INTO drivers (id, user_id, driver_code, license_number, contact_number, experience_years, status, assigned_route_id, assigned_bus_id, is_active) VALUES
(1, 2, 'DRV-01', 'KA-22-DL-2015-0018', '9448123456', 8, 'available', 1, 1, TRUE),
(2, 3, 'DRV-02', 'KA-22-DL-2012-0094', '9448123457', 12, 'available', 2, 2, TRUE)
ON CONFLICT DO NOTHING;

INSERT INTO driver_route_assignments (id, driver_id, route_id, bus_id, is_active) VALUES
(1, 1, 1, 1, TRUE),
(2, 2, 2, 2, TRUE)
ON CONFLICT DO NOTHING;

-- 7. Student Profiles
INSERT INTO student_profiles (id, user_id, usn, department, semester, gender, default_pickup_stop_id, record_status) VALUES
(1, 4, '02FE24BCS001', 'Computer Science and Engineering', 4, 'male', 1, 'verified'),
(2, 5, '02FE24BCS019', 'Computer Science and Engineering', 4, 'male', 6, 'verified'),
(3, 6, '02FE24BCS045', 'Computer Science and Engineering', 4, 'female', 9, 'verified')
ON CONFLICT DO NOTHING;

-- 8. Bus Trips (28 Scheduled Trips across R1-R8)
INSERT INTO bus_trips (id, trip_code, trip_name, trip_type, route_id, bus_id, driver_id, departure_time, arrival_time, operating_days, status) VALUES
(1, 'TRIP_01', 'Morning Shift 1 - Indal', 'morning_pickup', 1, 1, 1, '07:45:00', '08:45:00', 'Mon-Sat', 'scheduled'),
(2, 'TRIP_01', 'Morning Shift 1 - Hanuman Nagar', 'morning_pickup', 2, 2, 2, '07:50:00', '08:45:00', 'Mon-Sat', 'scheduled'),
(3, 'TRIP_01', 'Morning Shift 1 - Mahantesh Nagar', 'morning_pickup', 3, 3, NULL, '07:40:00', '08:45:00', 'Mon-Sat', 'scheduled'),
(4, 'TRIP_01', 'Morning Shift 1 - Kanabargi', 'morning_pickup', 4, 4, NULL, '07:35:00', '08:45:00', 'Mon-Sat', 'scheduled'),
(5, 'TRIP_01', 'Morning Shift 1 - Shahpur', 'morning_pickup', 5, 5, NULL, '08:00:00', '08:45:00', 'Mon-Sat', 'scheduled'),
(6, 'TRIP_01', 'Morning Shift 1 - Sahyadri Nagar', 'morning_pickup', 6, 6, NULL, '07:45:00', '08:45:00', 'Mon-Sat', 'scheduled'),
(7, 'TRIP_01', 'Morning Shift 1 - Samra', 'morning_pickup', 7, 7, NULL, '07:30:00', '08:45:00', 'Mon-Sat', 'scheduled'),
(8, 'TRIP_01', 'Morning Shift 1 - Khanapur', 'morning_pickup', 8, 8, NULL, '07:20:00', '08:45:00', 'Mon-Sat', 'scheduled'),
(9, 'TRIP_02', 'Morning Shift 2 - Indal', 'morning_pickup', 1, 1, 1, '08:45:00', '09:30:00', 'Mon-Sat', 'scheduled'),
(10, 'TRIP_02', 'Morning Shift 2 - Hanuman Nagar', 'morning_pickup', 2, 2, 2, '08:45:00', '09:30:00', 'Mon-Sat', 'scheduled'),
(11, 'TRIP_02', 'Morning Shift 2 - Mahantesh Nagar', 'morning_pickup', 3, 3, NULL, '08:45:00', '09:30:00', 'Mon-Sat', 'scheduled'),
(12, 'TRIP_02', 'Morning Shift 2 - Kanabargi', 'morning_pickup', 4, 4, NULL, '08:45:00', '09:30:00', 'Mon-Sat', 'scheduled'),
(13, 'TRIP_03', 'Evening Return Shift 1 - Indal', 'regular_return', 1, 1, 1, '16:30:00', '17:30:00', 'Mon-Fri', 'scheduled'),
(14, 'TRIP_03', 'Evening Return Shift 1 - Hanuman Nagar', 'regular_return', 2, 2, 2, '16:30:00', '17:30:00', 'Mon-Fri', 'scheduled'),
(15, 'TRIP_03', 'Evening Return Shift 1 - Mahantesh Nagar', 'regular_return', 3, 3, NULL, '16:30:00', '17:30:00', 'Mon-Fri', 'scheduled'),
(16, 'TRIP_03', 'Evening Return Shift 1 - Kanabargi', 'regular_return', 4, 4, NULL, '16:30:00', '17:30:00', 'Mon-Fri', 'scheduled'),
(17, 'TRIP_03', 'Evening Return Shift 1 - Shahpur', 'regular_return', 5, 5, NULL, '16:30:00', '17:30:00', 'Mon-Fri', 'scheduled'),
(18, 'TRIP_03', 'Evening Return Shift 1 - Sahyadri Nagar', 'regular_return', 6, 6, NULL, '16:30:00', '17:30:00', 'Mon-Fri', 'scheduled'),
(19, 'TRIP_03', 'Evening Return Shift 1 - Samra', 'regular_return', 7, 7, NULL, '16:30:00', '17:30:00', 'Mon-Fri', 'scheduled'),
(20, 'TRIP_03', 'Evening Return Shift 1 - Khanapur', 'regular_return', 8, 8, NULL, '16:30:00', '17:30:00', 'Mon-Fri', 'scheduled'),
(21, 'TRIP_04', 'Evening Return Shift 2 - Indal', 'regular_return', 1, 1, 1, '17:30:00', '18:30:00', 'Mon-Fri', 'scheduled'),
(22, 'TRIP_04', 'Evening Return Shift 2 - Hanuman Nagar', 'regular_return', 2, 2, 2, '17:30:00', '18:30:00', 'Mon-Fri', 'scheduled'),
(23, 'TRIP_04', 'Evening Return Shift 2 - Mahantesh Nagar', 'regular_return', 3, 3, NULL, '17:30:00', '18:30:00', 'Mon-Fri', 'scheduled'),
(24, 'TRIP_04', 'Evening Return Shift 2 - Kanabargi', 'regular_return', 4, 4, NULL, '17:30:00', '18:30:00', 'Mon-Fri', 'scheduled'),
(25, 'TRIP_05', 'Saturday Afternoon Return - Indal', 'saturday_return', 1, 1, 1, '13:30:00', '14:30:00', 'Saturday Only', 'scheduled'),
(26, 'TRIP_05', 'Saturday Afternoon Return - Hanuman Nagar', 'saturday_return', 2, 2, 2, '13:30:00', '14:30:00', 'Saturday Only', 'scheduled'),
(27, 'TRIP_05', 'Saturday Afternoon Return - Mahantesh Nagar', 'saturday_return', 3, 3, NULL, '13:30:00', '14:30:00', 'Saturday Only', 'scheduled'),
(28, 'TRIP_05', 'Saturday Afternoon Return - Kanabargi', 'saturday_return', 4, 4, NULL, '13:30:00', '14:30:00', 'Saturday Only', 'scheduled')
ON CONFLICT DO NOTHING;

-- 9. Default Transport Policies
INSERT INTO transport_policies (policy_key, policy_value, description) VALUES
('allow_stop_skipping', 'false', 'Permit drivers to bypass zero-booking stops when safety cutoff has passed'),
('booking_cutoff_minutes', '15', 'Minutes before trip departure when passenger counts become final for drivers'),
('require_admin_approval_for_skipping', 'true', 'Require transport cell admin authorization before driver can skip stops')
ON CONFLICT (policy_key) DO UPDATE SET description = EXCLUDED.description;

-- 10. Sync Identity Sequences after explicit ID seeding
SELECT setval(pg_get_serial_sequence('stops', 'id'), COALESCE((SELECT MAX(id) FROM stops), 1), true);
SELECT setval(pg_get_serial_sequence('routes', 'id'), COALESCE((SELECT MAX(id) FROM routes), 1), true);
SELECT setval(pg_get_serial_sequence('route_stops', 'id'), COALESCE((SELECT MAX(id) FROM route_stops), 1), true);
SELECT setval(pg_get_serial_sequence('buses', 'id'), COALESCE((SELECT MAX(id) FROM buses), 1), true);
SELECT setval(pg_get_serial_sequence('users', 'id'), COALESCE((SELECT MAX(id) FROM users), 1), true);
SELECT setval(pg_get_serial_sequence('drivers', 'id'), COALESCE((SELECT MAX(id) FROM drivers), 1), true);
SELECT setval(pg_get_serial_sequence('driver_route_assignments', 'id'), COALESCE((SELECT MAX(id) FROM driver_route_assignments), 1), true);
SELECT setval(pg_get_serial_sequence('student_profiles', 'id'), COALESCE((SELECT MAX(id) FROM student_profiles), 1), true);
SELECT setval(pg_get_serial_sequence('bus_trips', 'id'), COALESCE((SELECT MAX(id) FROM bus_trips), 1), true);
SELECT setval(pg_get_serial_sequence('transport_policies', 'id'), COALESCE((SELECT MAX(id) FROM transport_policies), 1), true);
