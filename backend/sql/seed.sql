-- KLE Technological University, Dr. M. S. Sheshgiri Campus, Belagavi
-- Official Routes R1 - R8, Bus Fleet, Trips (Including Saturday Trip 05) Seed Script

USE kle_bus_booking;

-- Insert Stops
INSERT IGNORE INTO stops (id, stop_name, landmark, latitude, longitude) VALUES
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
(28, 'KLE Tech Sheshgiri Campus', 'Main Gate, Udyambag, Belagavi', 15.8285000, 74.4938000);

-- Insert 8 Official KLE Tech Routes
INSERT IGNORE INTO routes (id, route_code, route_name, start_point, destination, is_active, description) VALUES
(1, 'R1', 'Indal', 'Indal Main Gate', 'KLE Tech Sheshgiri Campus', 1, 'Covers Indal, Nehru Nagar, Kolhapur Circle, CBT to Campus'),
(2, 'R2', 'Hanuman Nagar', 'Hanuman Nagar 1st Cross', 'KLE Tech Sheshgiri Campus', 1, 'Covers Hanuman Nagar, Club Road, Bogarves to Campus'),
(3, 'R3', 'Mahantesh Nagar', 'Mahantesh Nagar Circle', 'KLE Tech Sheshgiri Campus', 1, 'Covers Mahantesh Nagar, MM Ext, Camp to Campus'),
(4, 'R4', 'Kanabargi', 'Kanabargi Bus Stand', 'KLE Tech Sheshgiri Campus', 1, 'Covers Kanabargi, Auto Nagar, Chennamma Circle, Tilakwadi'),
(5, 'R5', 'Shahpur', 'Nath Pai Circle', 'KLE Tech Sheshgiri Campus', 1, 'Covers Shahpur, Vadgaon, Khasbag to Campus'),
(6, 'R6', 'Sahyadri Nagar', 'Sahyadri Nagar Water Tank', 'KLE Tech Sheshgiri Campus', 1, 'Covers Sahyadri Nagar, Ganesh Temple, Mandoli Road to Campus'),
(7, 'R7', 'Samra', 'Sambre Airport Road Junction', 'KLE Tech Sheshgiri Campus', 1, 'Covers Samre/Sambre, Mutyanatti, Gandhi Nagar to Campus'),
(8, 'R8', 'Khanapur', 'Khanapur Depot', 'KLE Tech Sheshgiri Campus', 1, 'Covers Khanapur, Peeranwadi, Macche to Campus');

-- Insert Route_Stops (Sequence and scheduled pickup timings for morning trip)
INSERT IGNORE INTO route_stops (route_id, stop_id, stop_order, scheduled_pickup_time) VALUES
-- R1: Indal
(1, 1, 1, '07:45 AM'),
(1, 2, 2, '07:55 AM'),
(1, 3, 3, '08:05 AM'),
(1, 4, 4, '08:15 AM'),
(1, 5, 5, '08:25 AM'),
(1, 28, 6, '08:45 AM'),

-- R2: Hanuman Nagar
(2, 6, 1, '07:50 AM'),
(2, 7, 2, '08:05 AM'),
(2, 8, 3, '08:20 AM'),
(2, 28, 4, '08:45 AM'),

-- R3: Mahantesh Nagar
(3, 9, 1, '07:40 AM'),
(3, 10, 2, '07:55 AM'),
(3, 11, 3, '08:15 AM'),
(3, 28, 4, '08:45 AM'),

-- R4: Kanabargi
(4, 12, 1, '07:35 AM'),
(4, 13, 2, '07:50 AM'),
(4, 14, 3, '08:10 AM'),
(4, 15, 4, '08:25 AM'),
(4, 28, 5, '08:45 AM'),

-- R5: Shahpur
(5, 16, 1, '08:00 AM'),
(5, 17, 2, '08:12 AM'),
(5, 18, 3, '08:25 AM'),
(5, 28, 4, '08:45 AM'),

-- R6: Sahyadri Nagar
(6, 19, 1, '07:45 AM'),
(6, 20, 2, '08:00 AM'),
(6, 21, 3, '08:20 AM'),
(6, 28, 4, '08:45 AM'),

-- R7: Samra
(7, 22, 1, '07:30 AM'),
(7, 23, 2, '07:50 AM'),
(7, 24, 3, '08:10 AM'),
(7, 28, 4, '08:45 AM'),

-- R8: Khanapur
(8, 25, 1, '07:20 AM'),
(8, 26, 2, '07:50 AM'),
(8, 27, 3, '08:15 AM'),
(8, 28, 4, '08:45 AM');

-- Insert Buses (Fleet)
INSERT IGNORE INTO buses (id, bus_number, registration_number, total_seats, status) VALUES
(1, 'BUS-01', 'KA-22-F-1011', 52, 'active'),
(2, 'BUS-02', 'KA-22-F-1012', 50, 'active'),
(3, 'BUS-03', 'KA-22-F-1013', 52, 'active'),
(4, 'BUS-04', 'KA-22-F-1014', 48, 'active'),
(5, 'BUS-05', 'KA-22-F-1015', 52, 'active'),
(6, 'BUS-06', 'KA-22-F-1016', 50, 'active'),
(7, 'BUS-07', 'KA-22-F-1017', 52, 'active'),
(8, 'BUS-08', 'KA-22-F-1018', 55, 'active');

-- Insert Users (Password is 'password123' bcrypt hashed)
-- Admin
INSERT IGNORE INTO users (id, email, password_hash, full_name, phone, role) VALUES
(1, 'admin@kletech.ac.in', '$2a$10$wS2aB8E6wKq5g.yQv5n31ex8YwB1p9Y5d5a.0PjC7V3j7hR8XQ4jO', 'Dr. S. K. Transport Admin', '9845012345', 'admin');

-- Drivers
INSERT IGNORE INTO users (id, email, password_hash, full_name, phone, role) VALUES
(2, 'driver.ramesh@kletech.ac.in', '$2a$10$wS2aB8E6wKq5g.yQv5n31ex8YwB1p9Y5d5a.0PjC7V3j7hR8XQ4jO', 'Ramesh Patil', '9448123456', 'driver'),
(3, 'driver.manjunath@kletech.ac.in', '$2a$10$wS2aB8E6wKq5g.yQv5n31ex8YwB1p9Y5d5a.0PjC7V3j7hR8XQ4jO', 'Manjunath Belagavi', '9448123457', 'driver');

-- Students
INSERT IGNORE INTO users (id, email, password_hash, full_name, phone, role) VALUES
(4, '02fe24bcs001@kletech.ac.in', '$2a$10$wS2aB8E6wKq5g.yQv5n31ex8YwB1p9Y5d5a.0PjC7V3j7hR8XQ4jO', 'Aarav Kulkarni', '9845112233', 'student'),
(5, '02fe24bcs019@kletech.ac.in', '$2a$10$wS2aB8E6wKq5g.yQv5n31ex8YwB1p9Y5d5a.0PjC7V3j7hR8XQ4jO', 'Swaroop Hegde', '9845998877', 'student');

-- Driver Profiles
INSERT IGNORE INTO drivers (id, user_id, license_number, contact_number, experience_years, status) VALUES
(1, 2, 'KA-22-DL-2015-0018', '9448123456', 8, 'available'),
(2, 3, 'KA-22-DL-2012-0094', '9448123457', 12, 'available');

-- Student Profiles
INSERT IGNORE INTO student_profiles (id, user_id, usn, department, semester, default_pickup_stop_id) VALUES
(1, 4, '02FE24BCS001', 'Computer Science and Engineering', 4, 1),
(2, 5, '02FE24BCS019', 'Computer Science and Engineering', 4, 6);

-- Bus Trips (Trips 01 to 05 across Routes R1 - R8, with Trip 05 as Saturday-only Return)
INSERT IGNORE INTO bus_trips (id, trip_code, trip_name, trip_type, route_id, bus_id, driver_id, departure_time, arrival_time, operating_days, status) VALUES
-- Morning Shift 1 (All 8 Routes R1 to R8 to Campus)
(1, 'TRIP_01', 'Morning Shift 1 - Indal', 'morning_pickup', 1, 1, 1, '07:45:00', '08:45:00', 'Mon-Sat', 'scheduled'),
(2, 'TRIP_01', 'Morning Shift 1 - Hanuman Nagar', 'morning_pickup', 2, 2, 2, '07:50:00', '08:45:00', 'Mon-Sat', 'scheduled'),
(3, 'TRIP_01', 'Morning Shift 1 - Mahantesh Nagar', 'morning_pickup', 3, 3, NULL, '07:40:00', '08:45:00', 'Mon-Sat', 'scheduled'),
(4, 'TRIP_01', 'Morning Shift 1 - Kanabargi', 'morning_pickup', 4, 4, NULL, '07:35:00', '08:45:00', 'Mon-Sat', 'scheduled'),
(5, 'TRIP_01', 'Morning Shift 1 - Shahpur', 'morning_pickup', 5, 5, NULL, '08:00:00', '08:45:00', 'Mon-Sat', 'scheduled'),
(6, 'TRIP_01', 'Morning Shift 1 - Sahyadri Nagar', 'morning_pickup', 6, 6, NULL, '07:45:00', '08:45:00', 'Mon-Sat', 'scheduled'),
(7, 'TRIP_01', 'Morning Shift 1 - Samra', 'morning_pickup', 7, 7, NULL, '07:30:00', '08:45:00', 'Mon-Sat', 'scheduled'),
(8, 'TRIP_01', 'Morning Shift 1 - Khanapur', 'morning_pickup', 8, 8, NULL, '07:20:00', '08:45:00', 'Mon-Sat', 'scheduled'),

-- Morning Shift 2 (Routes R1, R2, R3, R4 to Campus)
(9, 'TRIP_02', 'Morning Shift 2 - Indal', 'morning_pickup', 1, 1, 1, '08:45:00', '09:30:00', 'Mon-Sat', 'scheduled'),
(10, 'TRIP_02', 'Morning Shift 2 - Hanuman Nagar', 'morning_pickup', 2, 2, 2, '08:45:00', '09:30:00', 'Mon-Sat', 'scheduled'),
(11, 'TRIP_02', 'Morning Shift 2 - Mahantesh Nagar', 'morning_pickup', 3, 3, NULL, '08:45:00', '09:30:00', 'Mon-Sat', 'scheduled'),
(12, 'TRIP_02', 'Morning Shift 2 - Kanabargi', 'morning_pickup', 4, 4, NULL, '08:45:00', '09:30:00', 'Mon-Sat', 'scheduled'),

-- Evening Return Shift 1 (All 8 Routes from Campus)
(13, 'TRIP_03', 'Evening Return Shift 1 - Indal', 'regular_return', 1, 1, 1, '16:30:00', '17:30:00', 'Mon-Fri', 'scheduled'),
(14, 'TRIP_03', 'Evening Return Shift 1 - Hanuman Nagar', 'regular_return', 2, 2, 2, '16:30:00', '17:30:00', 'Mon-Fri', 'scheduled'),
(15, 'TRIP_03', 'Evening Return Shift 1 - Mahantesh Nagar', 'regular_return', 3, 3, NULL, '16:30:00', '17:30:00', 'Mon-Fri', 'scheduled'),
(16, 'TRIP_03', 'Evening Return Shift 1 - Kanabargi', 'regular_return', 4, 4, NULL, '16:30:00', '17:30:00', 'Mon-Fri', 'scheduled'),
(17, 'TRIP_03', 'Evening Return Shift 1 - Shahpur', 'regular_return', 5, 5, NULL, '16:30:00', '17:30:00', 'Mon-Fri', 'scheduled'),
(18, 'TRIP_03', 'Evening Return Shift 1 - Sahyadri Nagar', 'regular_return', 6, 6, NULL, '16:30:00', '17:30:00', 'Mon-Fri', 'scheduled'),
(19, 'TRIP_03', 'Evening Return Shift 1 - Samra', 'regular_return', 7, 7, NULL, '16:30:00', '17:30:00', 'Mon-Fri', 'scheduled'),
(20, 'TRIP_03', 'Evening Return Shift 1 - Khanapur', 'regular_return', 8, 8, NULL, '16:30:00', '17:30:00', 'Mon-Fri', 'scheduled'),

-- Evening Return Shift 2 (Routes R1, R2, R3, R4 from Campus)
(21, 'TRIP_04', 'Evening Return Shift 2 - Indal', 'regular_return', 1, 1, 1, '17:30:00', '18:30:00', 'Mon-Fri', 'scheduled'),
(22, 'TRIP_04', 'Evening Return Shift 2 - Hanuman Nagar', 'regular_return', 2, 2, 2, '17:30:00', '18:30:00', 'Mon-Fri', 'scheduled'),
(23, 'TRIP_04', 'Evening Return Shift 2 - Mahantesh Nagar', 'regular_return', 3, 3, NULL, '17:30:00', '18:30:00', 'Mon-Fri', 'scheduled'),
(24, 'TRIP_04', 'Evening Return Shift 2 - Kanabargi', 'regular_return', 4, 4, NULL, '17:30:00', '18:30:00', 'Mon-Fri', 'scheduled'),

-- Saturday Afternoon Return (Special Trip 05 across Routes)
(25, 'TRIP_05', 'Saturday Afternoon Return - Indal', 'saturday_return', 1, 1, 1, '13:30:00', '14:30:00', 'Saturday Only', 'scheduled'),
(26, 'TRIP_05', 'Saturday Afternoon Return - Hanuman Nagar', 'saturday_return', 2, 2, 2, '13:30:00', '14:30:00', 'Saturday Only', 'scheduled'),
(27, 'TRIP_05', 'Saturday Afternoon Return - Mahantesh Nagar', 'saturday_return', 3, 3, NULL, '13:30:00', '14:30:00', 'Saturday Only', 'scheduled'),
(28, 'TRIP_05', 'Saturday Afternoon Return - Kanabargi', 'saturday_return', 4, 4, NULL, '13:30:00', '14:30:00', 'Saturday Only', 'scheduled');

