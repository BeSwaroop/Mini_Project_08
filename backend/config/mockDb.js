import bcrypt from 'bcryptjs';

const defaultPasswordHash = bcrypt.hashSync('password123', 10);

export const mockData = {
  users: [
    { id: 1, email: 'admin@kletech.ac.in', password_hash: defaultPasswordHash, full_name: 'Dr. S. K. Transport Admin', phone: '9845012345', role: 'admin', account_status: 'active', must_change_password: false, created_at: new Date() },
    { id: 2, email: 'driver.ramesh@kletech.ac.in', password_hash: defaultPasswordHash, full_name: 'Ramesh Patil', phone: '9448123456', role: 'driver', account_status: 'active', must_change_password: false, created_at: new Date() },
    { id: 3, email: 'driver.manjunath@kletech.ac.in', password_hash: defaultPasswordHash, full_name: 'Manjunath Belagavi', phone: '9448123457', role: 'driver', account_status: 'active', must_change_password: false, created_at: new Date() },
    { id: 4, email: '02fe24bcs001@kletech.ac.in', password_hash: defaultPasswordHash, full_name: 'Aarav Kulkarni', phone: '9845112233', role: 'student', account_status: 'active', must_change_password: false, created_at: new Date() },
    { id: 5, email: '02fe24bcs019@kletech.ac.in', password_hash: defaultPasswordHash, full_name: 'Swaroop Hegde', phone: '9845998877', role: 'student', account_status: 'active', must_change_password: false, created_at: new Date() },
    { id: 6, email: '02fe24bcs045@kletech.ac.in', password_hash: defaultPasswordHash, full_name: 'Ananya Rao', phone: '9845667788', role: 'student', account_status: 'active', must_change_password: false, created_at: new Date() },
  ],
  student_profiles: [
    { id: 1, user_id: 4, usn: '02FE24BCS001', department: 'Computer Science and Engineering', semester: 4, gender: 'male', default_pickup_stop_id: 1, default_pickup_stop: 'Indal Main Gate (R1)' },
    { id: 2, user_id: 5, usn: '02FE24BCS019', department: 'Computer Science and Engineering', semester: 4, gender: 'male', default_pickup_stop_id: 6, default_pickup_stop: 'Hanuman Nagar 1st Cross (R2)' },
    { id: 3, user_id: 6, usn: '02FE24BCS045', department: 'Computer Science and Engineering', semester: 4, gender: 'female', default_pickup_stop_id: 9, default_pickup_stop: 'Mahantesh Nagar Circle (R3)' },
  ],
  drivers: [
    { id: 1, user_id: 2, driver_code: 'DRV-01', license_number: 'KA-22-DL-2015-0018', contact_number: '9448123456', experience_years: 8, status: 'available', assigned_route_id: 1, assigned_bus_id: 1, is_active: true },
    { id: 2, user_id: 3, driver_code: 'DRV-02', license_number: 'KA-22-DL-2012-0094', contact_number: '9448123457', experience_years: 12, status: 'available', assigned_route_id: 2, assigned_bus_id: 2, is_active: true },
  ],
  buses: [
    { id: 1, bus_number: 'BUS-01', registration_number: 'KA-22-F-1011', total_seats: 52, female_seats: 20, male_seats: 32, status: 'active', created_at: new Date() },
    { id: 2, bus_number: 'BUS-02', registration_number: 'KA-22-F-1012', total_seats: 50, female_seats: 20, male_seats: 30, status: 'active', created_at: new Date() },
    { id: 3, bus_number: 'BUS-03', registration_number: 'KA-22-F-1013', total_seats: 52, female_seats: 20, male_seats: 32, status: 'active', created_at: new Date() },
    { id: 4, bus_number: 'BUS-04', registration_number: 'KA-22-F-1014', total_seats: 48, female_seats: 18, male_seats: 30, status: 'active', created_at: new Date() },
    { id: 5, bus_number: 'BUS-05', registration_number: 'KA-22-F-1015', total_seats: 52, female_seats: 20, male_seats: 32, status: 'active', created_at: new Date() },
    { id: 6, bus_number: 'BUS-06', registration_number: 'KA-22-F-1016', total_seats: 50, female_seats: 20, male_seats: 30, status: 'active', created_at: new Date() },
    { id: 7, bus_number: 'BUS-07', registration_number: 'KA-22-F-1017', total_seats: 52, female_seats: 20, male_seats: 32, status: 'active', created_at: new Date() },
    { id: 8, bus_number: 'BUS-08', registration_number: 'KA-22-F-1018', total_seats: 55, female_seats: 22, male_seats: 33, status: 'active', created_at: new Date() },
  ],
  routes: [
    { id: 1, route_code: 'R1', route_name: 'Indal', start_point: 'Indal Main Gate', destination: 'KLE Tech Sheshgiri Campus', is_active: 1, description: 'Covers Indal, Nehru Nagar, Kolhapur Circle, CBT to Campus', total_stops: 6 },
    { id: 2, route_code: 'R2', route_name: 'Hanuman Nagar', start_point: 'Hanuman Nagar 1st Cross', destination: 'KLE Tech Sheshgiri Campus', is_active: 1, description: 'Covers Hanuman Nagar, Club Road, Bogarves to Campus', total_stops: 4 },
    { id: 3, route_code: 'R3', route_name: 'Mahantesh Nagar', start_point: 'Mahantesh Nagar Circle', destination: 'KLE Tech Sheshgiri Campus', is_active: 1, description: 'Covers Mahantesh Nagar, MM Ext, Camp to Campus', total_stops: 4 },
    { id: 4, route_code: 'R4', route_name: 'Kanabargi', start_point: 'Kanabargi Bus Stand', destination: 'KLE Tech Sheshgiri Campus', is_active: 1, description: 'Covers Kanabargi, Auto Nagar, Chennamma Circle, Tilakwadi', total_stops: 5 },
    { id: 5, route_code: 'R5', route_name: 'Shahpur', start_point: 'Nath Pai Circle', destination: 'KLE Tech Sheshgiri Campus', is_active: 1, description: 'Covers Shahpur, Vadgaon, Khasbag to Campus', total_stops: 4 },
    { id: 6, route_code: 'R6', route_name: 'Sahyadri Nagar', start_point: 'Sahyadri Nagar Water Tank', destination: 'KLE Tech Sheshgiri Campus', is_active: 1, description: 'Covers Sahyadri Nagar, Ganesh Temple, Mandoli Road to Campus', total_stops: 4 },
    { id: 7, route_code: 'R7', route_name: 'Samra', start_point: 'Sambre Airport Road Junction', destination: 'KLE Tech Sheshgiri Campus', is_active: 1, description: 'Covers Samre/Sambre, Mutyanatti, Gandhi Nagar to Campus', total_stops: 4 },
    { id: 8, route_code: 'R8', route_name: 'Khanapur', start_point: 'Khanapur Depot', destination: 'KLE Tech Sheshgiri Campus', is_active: 1, description: 'Covers Khanapur, Peeranwadi, Macche to Campus', total_stops: 4 },
  ],
  stops: [
    { id: 1, stop_name: 'Indal Main Gate', landmark: 'Indal Colony Entrance', latitude: 15.8912, longitude: 74.5204 },
    { id: 2, stop_name: 'Nehru Nagar Circle', landmark: 'Near Nehru Nagar Bus Bay', latitude: 15.8821, longitude: 74.5152 },
    { id: 3, stop_name: 'Kolhapur Circle', landmark: 'Opposite Traffic Police Kiosk', latitude: 15.8753, longitude: 74.511 },
    { id: 4, stop_name: 'Fort Lake View', landmark: 'Near Fort Lake Garden', latitude: 15.867, longitude: 74.509 },
    { id: 5, stop_name: 'Belagavi CBT', landmark: 'Central Bus Terminal Platform 4', latitude: 15.861, longitude: 74.505 },
    { id: 6, stop_name: 'Hanuman Nagar 1st Cross', landmark: 'Near Maruti Temple', latitude: 15.8789, longitude: 74.5298 },
    { id: 7, stop_name: 'Club Road Junction', landmark: 'Near Belgaum Club', latitude: 15.868, longitude: 74.521 },
    { id: 8, stop_name: 'Bogarves Circle', landmark: 'Near Bogarves Bus Shelter', latitude: 15.854, longitude: 74.508 },
    { id: 9, stop_name: 'Mahantesh Nagar Circle', landmark: 'Near Syndicate Bank', latitude: 15.885, longitude: 74.538 },
    { id: 10, stop_name: 'MM Extension Cross', landmark: 'Near Post Office', latitude: 15.876, longitude: 74.531 },
    { id: 11, stop_name: 'Camp Cantonment Board', landmark: 'Opposite St. Pauls School', latitude: 15.851, longitude: 74.501 },
    { id: 12, stop_name: 'Kanabargi Bus Stand', landmark: 'Village Gram Panchayat', latitude: 15.901, longitude: 74.542 },
    { id: 13, stop_name: 'Auto Nagar Junction', landmark: 'Industrial Area Entry', latitude: 15.89, longitude: 74.535 },
    { id: 14, stop_name: 'Chennamma Circle', landmark: 'Rani Chennamma Statue', latitude: 15.859, longitude: 74.51 },
    { id: 15, stop_name: 'Tilakwadi 1st Gate', landmark: 'Railway Crossing Gate 1', latitude: 15.845, longitude: 74.505 },
    { id: 16, stop_name: 'Nath Pai Circle', landmark: 'Shahpur Main Road', latitude: 15.839, longitude: 74.514 },
    { id: 17, stop_name: 'Vadgaon Market', landmark: 'Vadgaon Old Post Office', latitude: 15.832, longitude: 74.519 },
    { id: 18, stop_name: 'Khasbag Corner', landmark: 'Near Shivaji Ground', latitude: 15.83, longitude: 74.511 },
    { id: 19, stop_name: 'Sahyadri Nagar Water Tank', landmark: 'Near Water Treatment Unit', latitude: 15.892, longitude: 74.498 },
    { id: 20, stop_name: 'Ganesh Temple Cross', landmark: 'Sahyadri Colony', latitude: 15.881, longitude: 74.499 },
    { id: 21, stop_name: 'Mandoli Road Corner', landmark: 'Near Belagavi Military Camp', latitude: 15.862, longitude: 74.495 },
    { id: 22, stop_name: 'Sambre Airport Road Junction', landmark: 'Air Force Base Turn', latitude: 15.8615, longitude: 74.605 },
    { id: 23, stop_name: 'Mutyanatti Cross', landmark: 'State Highway 20', latitude: 15.86, longitude: 74.575 },
    { id: 24, stop_name: 'Gandhi Nagar Arch', landmark: 'Near Super Market', latitude: 15.861, longitude: 74.545 },
    { id: 25, stop_name: 'Khanapur Depot', landmark: 'Khanapur Old Bus Stand', latitude: 15.635, longitude: 74.516 },
    { id: 26, stop_name: 'Peeranwadi Cross', landmark: 'Near NH 4A Bypass', latitude: 15.815, longitude: 74.475 },
    { id: 27, stop_name: 'Macche Industrial Area', landmark: 'Near Tata Motors Depot', latitude: 15.818, longitude: 74.488 },
    { id: 28, stop_name: 'KLE Tech Sheshgiri Campus', landmark: 'Main Gate, Udyambag, Belagavi', latitude: 15.8285, longitude: 74.4938 },
  ],
  route_stops: [
    // R1: Indal (Verified Belagavi distances & travel times)
    { route_id: 1, stop_id: 1, stop_order: 1, scheduled_pickup_time: '07:45 AM', distance_to_next_km: 1.8, time_to_next_min: 5 },
    { route_id: 1, stop_id: 2, stop_order: 2, scheduled_pickup_time: '07:55 AM', distance_to_next_km: 1.2, time_to_next_min: 4 },
    { route_id: 1, stop_id: 3, stop_order: 3, scheduled_pickup_time: '08:05 AM', distance_to_next_km: 1.0, time_to_next_min: 3 },
    { route_id: 1, stop_id: 4, stop_order: 4, scheduled_pickup_time: '08:15 AM', distance_to_next_km: 1.1, time_to_next_min: 4 },
    { route_id: 1, stop_id: 5, stop_order: 5, scheduled_pickup_time: '08:25 AM', distance_to_next_km: 3.5, time_to_next_min: 10 },
    { route_id: 1, stop_id: 28, stop_order: 6, scheduled_pickup_time: '08:45 AM', distance_to_next_km: 0, time_to_next_min: 0 },

    // R2: Hanuman Nagar
    { route_id: 2, stop_id: 6, stop_order: 1, scheduled_pickup_time: '07:50 AM', distance_to_next_km: 1.5, time_to_next_min: 5 },
    { route_id: 2, stop_id: 7, stop_order: 2, scheduled_pickup_time: '08:05 AM', distance_to_next_km: 1.8, time_to_next_min: 5 },
    { route_id: 2, stop_id: 8, stop_order: 3, scheduled_pickup_time: '08:20 AM', distance_to_next_km: 3.2, time_to_next_min: 9 },
    { route_id: 2, stop_id: 28, stop_order: 4, scheduled_pickup_time: '08:45 AM', distance_to_next_km: 0, time_to_next_min: 0 },

    // R3: Mahantesh Nagar
    { route_id: 3, stop_id: 9, stop_order: 1, scheduled_pickup_time: '07:40 AM', distance_to_next_km: 1.3, time_to_next_min: 4 },
    { route_id: 3, stop_id: 10, stop_order: 2, scheduled_pickup_time: '07:55 AM', distance_to_next_km: 3.2, time_to_next_min: 9 },
    { route_id: 3, stop_id: 11, stop_order: 3, scheduled_pickup_time: '08:15 AM', distance_to_next_km: 3.6, time_to_next_min: 10 },
    { route_id: 3, stop_id: 28, stop_order: 4, scheduled_pickup_time: '08:45 AM', distance_to_next_km: 0, time_to_next_min: 0 },

    // R4: Kanabargi
    { route_id: 4, stop_id: 12, stop_order: 1, scheduled_pickup_time: '07:35 AM', distance_to_next_km: 1.6, time_to_next_min: 5 },
    { route_id: 4, stop_id: 13, stop_order: 2, scheduled_pickup_time: '07:50 AM', distance_to_next_km: 3.8, time_to_next_min: 10 },
    { route_id: 4, stop_id: 14, stop_order: 3, scheduled_pickup_time: '08:10 AM', distance_to_next_km: 1.8, time_to_next_min: 5 },
    { route_id: 4, stop_id: 15, stop_order: 4, scheduled_pickup_time: '08:25 AM', distance_to_next_km: 2.4, time_to_next_min: 7 },
    { route_id: 4, stop_id: 28, stop_order: 5, scheduled_pickup_time: '08:45 AM', distance_to_next_km: 0, time_to_next_min: 0 },

    // R5: Shahpur
    { route_id: 5, stop_id: 16, stop_order: 1, scheduled_pickup_time: '08:00 AM', distance_to_next_km: 1.2, time_to_next_min: 4 },
    { route_id: 5, stop_id: 17, stop_order: 2, scheduled_pickup_time: '08:12 AM', distance_to_next_km: 0.9, time_to_next_min: 3 },
    { route_id: 5, stop_id: 18, stop_order: 3, scheduled_pickup_time: '08:25 AM', distance_to_next_km: 2.5, time_to_next_min: 7 },
    { route_id: 5, stop_id: 28, stop_order: 4, scheduled_pickup_time: '08:45 AM', distance_to_next_km: 0, time_to_next_min: 0 },

    // R6: Sahyadri Nagar
    { route_id: 6, stop_id: 19, stop_order: 1, scheduled_pickup_time: '07:45 AM', distance_to_next_km: 1.1, time_to_next_min: 3 },
    { route_id: 6, stop_id: 20, stop_order: 2, scheduled_pickup_time: '08:00 AM', distance_to_next_km: 2.3, time_to_next_min: 6 },
    { route_id: 6, stop_id: 21, stop_order: 3, scheduled_pickup_time: '08:20 AM', distance_to_next_km: 4.1, time_to_next_min: 11 },
    { route_id: 6, stop_id: 28, stop_order: 4, scheduled_pickup_time: '08:45 AM', distance_to_next_km: 0, time_to_next_min: 0 },

    // R7: Samra
    { route_id: 7, stop_id: 22, stop_order: 1, scheduled_pickup_time: '07:30 AM', distance_to_next_km: 3.8, time_to_next_min: 8 },
    { route_id: 7, stop_id: 23, stop_order: 2, scheduled_pickup_time: '07:50 AM', distance_to_next_km: 3.6, time_to_next_min: 8 },
    { route_id: 7, stop_id: 24, stop_order: 3, scheduled_pickup_time: '08:10 AM', distance_to_next_km: 5.8, time_to_next_min: 14 },
    { route_id: 7, stop_id: 28, stop_order: 4, scheduled_pickup_time: '08:45 AM', distance_to_next_km: 0, time_to_next_min: 0 },

    // R8: Khanapur
    { route_id: 8, stop_id: 25, stop_order: 1, scheduled_pickup_time: '07:20 AM', distance_to_next_km: 18.5, time_to_next_min: 24 },
    { route_id: 8, stop_id: 26, stop_order: 2, scheduled_pickup_time: '07:50 AM', distance_to_next_km: 2.1, time_to_next_min: 5 },
    { route_id: 8, stop_id: 27, stop_order: 3, scheduled_pickup_time: '08:15 AM', distance_to_next_km: 1.9, time_to_next_min: 5 },
    { route_id: 8, stop_id: 28, stop_order: 4, scheduled_pickup_time: '08:45 AM', distance_to_next_km: 0, time_to_next_min: 0 },
  ],
  bus_trips: [
    // Morning Shift 1 (All 8 Routes R1 to R8 to Campus)
    { id: 1, trip_code: 'TRIP_01', trip_name: 'Morning Shift 1 - Indal', trip_type: 'morning_pickup', route_id: 1, bus_id: 1, driver_id: 1, departure_time: '07:45:00', arrival_time: '08:45:00', operating_days: 'Mon-Sat', status: 'scheduled' },
    { id: 2, trip_code: 'TRIP_01', trip_name: 'Morning Shift 1 - Hanuman Nagar', trip_type: 'morning_pickup', route_id: 2, bus_id: 2, driver_id: 2, departure_time: '07:50:00', arrival_time: '08:45:00', operating_days: 'Mon-Sat', status: 'scheduled' },
    { id: 3, trip_code: 'TRIP_01', trip_name: 'Morning Shift 1 - Mahantesh Nagar', trip_type: 'morning_pickup', route_id: 3, bus_id: 3, driver_id: null, departure_time: '07:40:00', arrival_time: '08:45:00', operating_days: 'Mon-Sat', status: 'scheduled' },
    { id: 4, trip_code: 'TRIP_01', trip_name: 'Morning Shift 1 - Kanabargi', trip_type: 'morning_pickup', route_id: 4, bus_id: 4, driver_id: null, departure_time: '07:35:00', arrival_time: '08:45:00', operating_days: 'Mon-Sat', status: 'scheduled' },
    { id: 5, trip_code: 'TRIP_01', trip_name: 'Morning Shift 1 - Shahpur', trip_type: 'morning_pickup', route_id: 5, bus_id: 5, driver_id: null, departure_time: '08:00:00', arrival_time: '08:45:00', operating_days: 'Mon-Sat', status: 'scheduled' },
    { id: 6, trip_code: 'TRIP_01', trip_name: 'Morning Shift 1 - Sahyadri Nagar', trip_type: 'morning_pickup', route_id: 6, bus_id: 6, driver_id: null, departure_time: '07:45:00', arrival_time: '08:45:00', operating_days: 'Mon-Sat', status: 'scheduled' },
    { id: 7, trip_code: 'TRIP_01', trip_name: 'Morning Shift 1 - Samra', trip_type: 'morning_pickup', route_id: 7, bus_id: 7, driver_id: null, departure_time: '07:30:00', arrival_time: '08:45:00', operating_days: 'Mon-Sat', status: 'scheduled' },
    { id: 8, trip_code: 'TRIP_01', trip_name: 'Morning Shift 1 - Khanapur', trip_type: 'morning_pickup', route_id: 8, bus_id: 8, driver_id: null, departure_time: '07:20:00', arrival_time: '08:45:00', operating_days: 'Mon-Sat', status: 'scheduled' },

    // Morning Shift 2 (Routes R1, R2, R3, R4 to Campus)
    { id: 9, trip_code: 'TRIP_02', trip_name: 'Morning Shift 2 - Indal', trip_type: 'morning_pickup', route_id: 1, bus_id: 1, driver_id: 1, departure_time: '08:45:00', arrival_time: '09:30:00', operating_days: 'Mon-Sat', status: 'scheduled' },
    { id: 10, trip_code: 'TRIP_02', trip_name: 'Morning Shift 2 - Hanuman Nagar', trip_type: 'morning_pickup', route_id: 2, bus_id: 2, driver_id: 2, departure_time: '08:45:00', arrival_time: '09:30:00', operating_days: 'Mon-Sat', status: 'scheduled' },
    { id: 11, trip_code: 'TRIP_02', trip_name: 'Morning Shift 2 - Mahantesh Nagar', trip_type: 'morning_pickup', route_id: 3, bus_id: 3, driver_id: null, departure_time: '08:45:00', arrival_time: '09:30:00', operating_days: 'Mon-Sat', status: 'scheduled' },
    { id: 12, trip_code: 'TRIP_02', trip_name: 'Morning Shift 2 - Kanabargi', trip_type: 'morning_pickup', route_id: 4, bus_id: 4, driver_id: null, departure_time: '08:45:00', arrival_time: '09:30:00', operating_days: 'Mon-Sat', status: 'scheduled' },

    // Evening Return Shift 1 (All 8 Routes from Campus)
    { id: 13, trip_code: 'TRIP_03', trip_name: 'Evening Return Shift 1 - Indal', trip_type: 'regular_return', route_id: 1, bus_id: 1, driver_id: 1, departure_time: '16:30:00', arrival_time: '17:30:00', operating_days: 'Mon-Fri', status: 'scheduled' },
    { id: 14, trip_code: 'TRIP_03', trip_name: 'Evening Return Shift 1 - Hanuman Nagar', trip_type: 'regular_return', route_id: 2, bus_id: 2, driver_id: 2, departure_time: '16:30:00', arrival_time: '17:30:00', operating_days: 'Mon-Fri', status: 'scheduled' },
    { id: 15, trip_code: 'TRIP_03', trip_name: 'Evening Return Shift 1 - Mahantesh Nagar', trip_type: 'regular_return', route_id: 3, bus_id: 3, driver_id: null, departure_time: '16:30:00', arrival_time: '17:30:00', operating_days: 'Mon-Fri', status: 'scheduled' },
    { id: 16, trip_code: 'TRIP_03', trip_name: 'Evening Return Shift 1 - Kanabargi', trip_type: 'regular_return', route_id: 4, bus_id: 4, driver_id: null, departure_time: '16:30:00', arrival_time: '17:30:00', operating_days: 'Mon-Fri', status: 'scheduled' },
    { id: 17, trip_code: 'TRIP_03', trip_name: 'Evening Return Shift 1 - Shahpur', trip_type: 'regular_return', route_id: 5, bus_id: 5, driver_id: null, departure_time: '16:30:00', arrival_time: '17:30:00', operating_days: 'Mon-Fri', status: 'scheduled' },
    { id: 18, trip_code: 'TRIP_03', trip_name: 'Evening Return Shift 1 - Sahyadri Nagar', trip_type: 'regular_return', route_id: 6, bus_id: 6, driver_id: null, departure_time: '16:30:00', arrival_time: '17:30:00', operating_days: 'Mon-Fri', status: 'scheduled' },
    { id: 19, trip_code: 'TRIP_03', trip_name: 'Evening Return Shift 1 - Samra', trip_type: 'regular_return', route_id: 7, bus_id: 7, driver_id: null, departure_time: '16:30:00', arrival_time: '17:30:00', operating_days: 'Mon-Fri', status: 'scheduled' },
    { id: 20, trip_code: 'TRIP_03', trip_name: 'Evening Return Shift 1 - Khanapur', trip_type: 'regular_return', route_id: 8, bus_id: 8, driver_id: null, departure_time: '16:30:00', arrival_time: '17:30:00', operating_days: 'Mon-Fri', status: 'scheduled' },

    // Evening Return Shift 2 (Routes R1, R2, R3, R4 from Campus)
    { id: 21, trip_code: 'TRIP_04', trip_name: 'Evening Return Shift 2 - Indal', trip_type: 'regular_return', route_id: 1, bus_id: 1, driver_id: 1, departure_time: '17:30:00', arrival_time: '18:30:00', operating_days: 'Mon-Fri', status: 'scheduled' },
    { id: 22, trip_code: 'TRIP_04', trip_name: 'Evening Return Shift 2 - Hanuman Nagar', trip_type: 'regular_return', route_id: 2, bus_id: 2, driver_id: 2, departure_time: '17:30:00', arrival_time: '18:30:00', operating_days: 'Mon-Fri', status: 'scheduled' },
    { id: 23, trip_code: 'TRIP_04', trip_name: 'Evening Return Shift 2 - Mahantesh Nagar', trip_type: 'regular_return', route_id: 3, bus_id: 3, driver_id: null, departure_time: '17:30:00', arrival_time: '18:30:00', operating_days: 'Mon-Fri', status: 'scheduled' },
    { id: 24, trip_code: 'TRIP_04', trip_name: 'Evening Return Shift 2 - Kanabargi', trip_type: 'regular_return', route_id: 4, bus_id: 4, driver_id: null, departure_time: '17:30:00', arrival_time: '18:30:00', operating_days: 'Mon-Fri', status: 'scheduled' },

    // Saturday Afternoon Return (Special Trip 05 across Routes)
    { id: 25, trip_code: 'TRIP_05', trip_name: 'Saturday Afternoon Return - Indal', trip_type: 'saturday_return', route_id: 1, bus_id: 1, driver_id: 1, departure_time: '13:30:00', arrival_time: '14:30:00', operating_days: 'Saturday Only', status: 'scheduled' },
    { id: 26, trip_code: 'TRIP_05', trip_name: 'Saturday Afternoon Return - Hanuman Nagar', trip_type: 'saturday_return', route_id: 2, bus_id: 2, driver_id: 2, departure_time: '13:30:00', arrival_time: '14:30:00', operating_days: 'Saturday Only', status: 'scheduled' },
    { id: 27, trip_code: 'TRIP_05', trip_name: 'Saturday Afternoon Return - Mahantesh Nagar', trip_type: 'saturday_return', route_id: 3, bus_id: 3, driver_id: null, departure_time: '13:30:00', arrival_time: '14:30:00', operating_days: 'Saturday Only', status: 'scheduled' },
    { id: 28, trip_code: 'TRIP_05', trip_name: 'Saturday Afternoon Return - Kanabargi', trip_type: 'saturday_return', route_id: 4, bus_id: 4, driver_id: null, departure_time: '13:30:00', arrival_time: '14:30:00', operating_days: 'Saturday Only', status: 'scheduled' },
  ],
  bookings: [
    // Pre-populate with sample confirmed booking
    { id: 1, student_id: 1, trip_id: 1, route_id: 1, pickup_stop_id: 1, travel_date: '2026-11-10', journey_direction: 'morning_pickup', category: 'male', status: 'confirmed', created_at: new Date('2026-11-06T10:00:00Z') },
  ],
  waitlists: [
    // Pre-populate sample waitlist
    { id: 1, student_id: 2, trip_id: 1, travel_date: '2026-11-10', journey_direction: 'morning_pickup', category: 'male', position: 1, priority: 0, is_urgent: false, status: 'waiting', created_at: new Date('2026-11-06T10:05:00Z') },
  ],
  trip_availability: [],
  idempotency_keys: [],
  driver_route_assignments: [
    { id: 1, driver_id: 1, route_id: 1, bus_id: 1, is_active: true, created_at: new Date() },
    { id: 2, driver_id: 2, route_id: 2, bus_id: 2, is_active: true, created_at: new Date() },
  ],
  transport_policies: [
    { id: 1, policy_key: 'allow_stop_skipping', policy_value: 'false', description: 'Permit drivers to bypass zero-booking stops when safety cutoff has passed' },
    { id: 2, policy_key: 'booking_cutoff_minutes', policy_value: '15', description: 'Minutes before trip departure when passenger counts become final for drivers' },
    { id: 3, policy_key: 'require_admin_approval_for_skipping', policy_value: 'true', description: 'Require transport cell admin authorization before driver can skip stops' },
  ],
  stop_boarding_logs: [],
};

let nextBookingId = 2;
let nextWaitlistId = 2;
let nextBusId = 9;
let nextRouteId = 9;
let nextStopId = 29;
let nextAvailabilityId = 1;
let nextIdempotencyId = 1;

// Active transaction snapshots for simulated rollback
let activeSnapshots = [];

export function createMockConnection() {
  let snapshot = null;
  return {
    beginTransaction: async () => {
      snapshot = JSON.stringify({
        bookings: mockData.bookings,
        waitlists: mockData.waitlists,
        trip_availability: mockData.trip_availability,
        idempotency_keys: mockData.idempotency_keys,
      });
      activeSnapshots.push(snapshot);
    },
    commit: async () => {
      snapshot = null;
    },
    rollback: async () => {
      if (snapshot) {
        const restored = JSON.parse(snapshot);
        mockData.bookings = restored.bookings;
        mockData.waitlists = restored.waitlists;
        mockData.trip_availability = restored.trip_availability;
        mockData.idempotency_keys = restored.idempotency_keys;
        snapshot = null;
      }
    },
    query: async (sql, params) => executeMockQuery(sql, params),
    release: () => {},
  };
}

export function executeMockQuery(sql, params = []) {
  const s = sql.trim().toLowerCase().replace(/\s+/g, ' ');

  // TRIP AVAILABILITY: SELECT by trip_id and travel_date (with or without FOR UPDATE)
  if (s.includes('from trip_availability') && s.includes('trip_id = ?') && s.includes('travel_date = ?')) {
    const tripId = Number(params[0]);
    const travelDate = params[1];
    let avail = mockData.trip_availability.find((a) => a.trip_id === tripId && a.travel_date === travelDate);
    if (!avail) {
      const trip = mockData.bus_trips.find((t) => t.id === tripId) || {};
      const bus = mockData.buses.find((b) => b.id === trip.bus_id) || {};
      const total = Number(bus.total_seats) || 50;
      const female = Number(bus.female_seats) || 20;
      const male = Number(bus.male_seats) || (total - female);
      const fBooked = mockData.bookings.filter((b) => b.trip_id === tripId && b.travel_date === travelDate && b.category === 'female' && b.status === 'confirmed').length;
      const mBooked = mockData.bookings.filter((b) => b.trip_id === tripId && b.travel_date === travelDate && b.category === 'male' && b.status === 'confirmed').length;
      avail = {
        id: nextAvailabilityId++,
        trip_id: tripId,
        travel_date: travelDate,
        total_capacity: total,
        total_booked: fBooked + mBooked,
        total_available: total - (fBooked + mBooked),
        female_capacity: female,
        female_booked: fBooked,
        female_available: female - fBooked,
        male_capacity: male,
        male_booked: mBooked,
        male_available: male - mBooked,
        version: 0,
        created_at: new Date(),
        updated_at: new Date(),
      };
      mockData.trip_availability.push(avail);
    }
    return [[{ ...avail }]];
  }

  // TRIP AVAILABILITY: INSERT
  if (s.startsWith('insert into trip_availability')) {
    const newAvail = {
      id: nextAvailabilityId++,
      trip_id: Number(params[0]),
      travel_date: params[1],
      total_capacity: Number(params[2]),
      total_booked: Number(params[3] || 0),
      total_available: Number(params[4]),
      female_capacity: Number(params[5]),
      female_booked: Number(params[6] || 0),
      female_available: Number(params[7]),
      male_capacity: Number(params[8]),
      male_booked: Number(params[9] || 0),
      male_available: Number(params[10]),
      version: 0,
      created_at: new Date(),
      updated_at: new Date(),
    };
    mockData.trip_availability.push(newAvail);
    return [{ insertId: newAvail.id }];
  }

  // TRIP AVAILABILITY: UPDATE (Atomic conditional decrement / release)
  if (s.startsWith('update trip_availability')) {
    let tripId = null;
    let travelDate = null;
    for (let i = 0; i < params.length; i++) {
      if (typeof params[i] === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(params[i])) {
        travelDate = params[i];
      }
    }
    // Also check last numeric parameter for tripId
    for (let i = params.length - 1; i >= 0; i--) {
      if (typeof params[i] === 'number') {
        tripId = params[i];
        break;
      }
    }

    const avail = mockData.trip_availability.find((a) => (tripId ? a.trip_id === tripId : true) && (travelDate ? a.travel_date === travelDate : true));
    if (avail) {
      if (s.includes('female_booked = female_booked + 1')) {
        if (avail.female_available <= 0) return [{ affectedRows: 0 }];
        avail.female_booked += 1;
        avail.female_available -= 1;
        avail.total_booked += 1;
        avail.total_available -= 1;
        avail.version += 1;
      } else if (s.includes('male_booked = male_booked + 1')) {
        if (avail.male_available <= 0) return [{ affectedRows: 0 }];
        avail.male_booked += 1;
        avail.male_available -= 1;
        avail.total_booked += 1;
        avail.total_available -= 1;
        avail.version += 1;
      } else if (s.includes('female_booked = female_booked - 1')) {
        avail.female_booked = Math.max(0, avail.female_booked - 1);
        avail.female_available = Math.min(avail.female_capacity, avail.female_available + 1);
        avail.total_booked = Math.max(0, avail.total_booked - 1);
        avail.total_available = Math.min(avail.total_capacity, avail.total_available + 1);
        avail.version += 1;
      } else if (s.includes('male_booked = male_booked - 1')) {
        avail.male_booked = Math.max(0, avail.male_booked - 1);
        avail.male_available = Math.min(avail.male_capacity, avail.male_available + 1);
        avail.total_booked = Math.max(0, avail.total_booked - 1);
        avail.total_available = Math.min(avail.total_capacity, avail.total_available + 1);
        avail.version += 1;
      }
      return [{ affectedRows: 1 }];
    }
    return [{ affectedRows: 0 }];
  }

  // IDEMPOTENCY: SELECT
  if (s.includes('from idempotency_keys') && s.includes('idempotency_key = ?')) {
    const key = params[0];
    const match = mockData.idempotency_keys.filter((k) => k.idempotency_key === key);
    return [match];
  }

  // IDEMPOTENCY: INSERT
  if (s.startsWith('insert into idempotency_keys')) {
    const key = params[0];
    const userId = Number(params[1]);
    const hash = params[2];
    const expiresAt = params[3] || new Date(Date.now() + 86400000);
    const item = {
      id: nextIdempotencyId++,
      idempotency_key: key,
      user_id: userId,
      request_hash: hash,
      status: 'pending',
      response_code: null,
      response_body: null,
      created_at: new Date(),
      expires_at: expiresAt,
    };
    mockData.idempotency_keys.push(item);
    return [{ insertId: item.id }];
  }

  // IDEMPOTENCY: UPDATE
  if (s.startsWith('update idempotency_keys set status = ?')) {
    const status = params[0];
    const code = Number(params[1]);
    const body = typeof params[2] === 'string' ? JSON.parse(params[2]) : params[2];
    const key = params[3];
    const item = mockData.idempotency_keys.find((k) => k.idempotency_key === key);
    if (item) {
      item.status = status;
      item.response_code = code;
      item.response_body = body;
      return [{ affectedRows: 1 }];
    }
    return [{ affectedRows: 0 }];
  }

  // BOOKINGS: Check active booking for restriction
  if (s.includes('from bookings') && s.includes('student_id = ?') && s.includes('travel_date = ?') && s.includes('journey_direction = ?')) {
    const studentId = Number(params[0]);
    const travelDate = params[1];
    const journeyDir = params[2];
    const match = mockData.bookings.filter(
      (b) => b.student_id === studentId && b.travel_date === travelDate && b.journey_direction === journeyDir && b.status === 'confirmed'
    );
    return [match];
  }

  // BOOKINGS: By Trip ID, Travel Date, and Category (Count capacity)
  if (s.includes('from bookings') && s.includes('trip_id = ?') && s.includes('travel_date = ?') && s.includes('category = ?')) {
    const tripId = Number(params[0]);
    const travelDate = params[1];
    const category = params[2];
    const match = mockData.bookings.filter(
      (b) => b.trip_id === tripId && b.travel_date === travelDate && b.category === category && b.status === 'confirmed'
    );
    return [match];
  }

  // BOOKINGS: By Student ID (handles both with or without table alias 'b')
  if (s.includes('from bookings') && (s.includes('student_id = ?') || s.includes('b.student_id = ?')) && !s.includes('travel_date = ?')) {
    const studentId = Number(params[0]);
    const res = mockData.bookings
      .filter((b) => b.student_id === studentId)
      .map((b) => {
        const trip = mockData.bus_trips.find((t) => t.id === b.trip_id) || {};
        const route = mockData.routes.find((r) => r.id === trip.route_id) || {};
        return {
          ...b,
          trip_code: trip.trip_code,
          trip_name: trip.trip_name,
          departure_time: trip.departure_time,
          arrival_time: trip.arrival_time,
          route_code: route.route_code,
          route_name: route.route_name,
        };
      });
    return [res];
  }

  // BOOKINGS: All bookings for a date
  if (s.includes('from bookings') && s.includes('travel_date = ?')) {
    const travelDate = params[0];
    const res = mockData.bookings.filter((b) => b.travel_date === travelDate && b.status === 'confirmed');
    return [res];
  }

  // BOOKINGS: All active bookings
  if (s.includes('select * from bookings where status = "confirmed"')) {
    return [mockData.bookings.filter((b) => b.status === 'confirmed')];
  }

  // BOOKINGS: INSERT
  if (s.startsWith('insert into bookings')) {
    const newBooking = {
      id: nextBookingId++,
      student_id: Number(params[0]),
      trip_id: Number(params[1]),
      travel_date: params[2],
      journey_direction: params[3],
      category: params[4],
      status: 'confirmed',
      created_at: new Date(),
    };
    mockData.bookings.push(newBooking);
    return [{ insertId: newBooking.id }];
  }

  // BOOKINGS: CANCEL / UPDATE
  if (s.startsWith('update bookings set status = ? where id = ?')) {
    const status = params[0];
    const id = Number(params[1]);
    const b = mockData.bookings.find((item) => item.id === id);
    if (b) b.status = status;
    return [{ affectedRows: b ? 1 : 0 }];
  }

  // WAITLISTS: Check active waitlist restriction
  if (s.includes('from waitlists') && s.includes('student_id = ?') && s.includes('travel_date = ?') && s.includes('journey_direction = ?')) {
    const studentId = Number(params[0]);
    const travelDate = params[1];
    const journeyDir = params[2];
    const match = mockData.waitlists.filter(
      (w) => w.student_id === studentId && w.travel_date === travelDate && w.journey_direction === journeyDir && w.status === 'waiting'
    );
    return [match];
  }

  // WAITLISTS: By Student ID (with or without table alias 'w')
  if (s.includes('from waitlists') && (s.includes('student_id = ?') || s.includes('w.student_id = ?')) && !s.includes('travel_date = ?')) {
    const studentId = Number(params[0]);
    const res = mockData.waitlists
      .filter((w) => w.student_id === studentId)
      .map((w) => {
        const trip = mockData.bus_trips.find((t) => t.id === w.trip_id) || {};
        const route = mockData.routes.find((r) => r.id === trip.route_id) || {};
        return {
          ...w,
          trip_code: trip.trip_code,
          trip_name: trip.trip_name,
          departure_time: trip.departure_time,
          route_code: route.route_code,
          route_name: route.route_name,
        };
      });
    return [res];
  }

  // WAITLISTS: By Trip, Date, Category (Ordered by priority DESC, created_at ASC)
  if (s.includes('from waitlists') && s.includes('trip_id = ?') && s.includes('travel_date = ?')) {
    const tripId = Number(params[0]);
    const travelDate = params[1];
    let res = mockData.waitlists.filter(
      (w) => w.trip_id === tripId && w.travel_date === travelDate && w.status === 'waiting'
    );
    if (s.includes('category = ?')) {
      const cat = params[2];
      res = res.filter((w) => w.category === cat);
    }
    // Sort by priority DESC, then created_at ASC (FIFO tie-breaker)
    res.sort((a, b) => b.priority - a.priority || new Date(a.created_at) - new Date(b.created_at));
    return [res];
  }

  // WAITLISTS: All active waitlists (for Admin)
  if (s.includes('from waitlists w') && s.includes('sp.user_id = u.id')) {
    const res = mockData.waitlists
      .filter((w) => w.status === 'waiting')
      .map((w) => {
        const student = mockData.student_profiles.find((s) => s.id === w.student_id) || {};
        const user = mockData.users.find((u) => u.id === student.user_id) || {};
        const trip = mockData.bus_trips.find((t) => t.id === w.trip_id) || {};
        const route = mockData.routes.find((r) => r.id === trip.route_id) || {};
        return {
          ...w,
          student_name: user.full_name || 'Student',
          usn: student.usn || 'N/A',
          gender: student.gender || 'male',
          trip_code: trip.trip_code,
          trip_name: trip.trip_name,
          departure_time: trip.departure_time,
          route_code: route.route_code,
          route_name: route.route_name,
        };
      })
      .sort((a, b) => b.priority - a.priority || new Date(a.created_at) - new Date(b.created_at));
    return [res];
  }

  // WAITLISTS: INSERT
  if (s.startsWith('insert into waitlists')) {
    const studentId = Number(params[0]);
    const tripId = Number(params[1]);
    const travelDate = params[2];
    const journeyDir = params[3];
    const category = params[4];
    const position = Number(params[5]);
    const priority = Number(params[6] || 0);
    const isUrgent = Boolean(params[7]);

    const newWaitlist = {
      id: nextWaitlistId++,
      student_id: studentId,
      trip_id: tripId,
      travel_date: travelDate,
      journey_direction: journeyDir,
      category,
      position,
      priority,
      is_urgent: isUrgent,
      status: 'waiting',
      created_at: new Date(),
    };
    mockData.waitlists.push(newWaitlist);
    return [{ insertId: newWaitlist.id }];
  }

  // WAITLISTS: UPDATE PRIORITY (Admin authorized)
  if (s.startsWith('update waitlists set priority = ?, is_urgent = ? where id = ?')) {
    const priority = Number(params[0]);
    const isUrgent = Boolean(params[1]);
    const id = Number(params[2]);
    const w = mockData.waitlists.find((item) => item.id === id);
    if (w) {
      w.priority = priority;
      w.is_urgent = isUrgent;
    }
    return [{ affectedRows: w ? 1 : 0 }];
  }

  // WAITLISTS: CANCEL / ALLOCATE
  if (s.startsWith('update waitlists set status = ? where id = ?')) {
    const status = params[0];
    const id = Number(params[1]);
    const w = mockData.waitlists.find((item) => item.id === id);
    if (w) w.status = status;
    return [{ affectedRows: w ? 1 : 0 }];
  }

  // STUDENT PROFILES: by user_id (with or without alias 'sp')
  if (s.includes('from student_profiles') && (s.includes('user_id = ?') || s.includes('sp.user_id = ?'))) {
    const uid = Number(params[0]);
    let p = mockData.student_profiles.filter((item) => item.user_id === uid);
    // If testing as another user (such as Admin), fallback to first registered student profile
    if (p.length === 0 && mockData.student_profiles.length > 0) {
      p = [mockData.student_profiles[0]];
    }
    return [p];
  }

  // STUDENT PROFILES: all or limit
  if (s.includes('from student_profiles')) {
    return [mockData.student_profiles];
  }

  // ROUTE STOPS (for specific route or all routes for Graph Construction)
  if (s.includes('from route_stops rs') && (s.includes('join stops s') || s.includes('where rs.route_id = ?'))) {
    let sourceList = mockData.route_stops;
    if (s.includes('where rs.route_id = ?') && params.length > 0) {
      const rId = Number(params[0]);
      sourceList = sourceList.filter((rs) => rs.route_id === rId);
    }
    const res = sourceList.map((rs, idx) => {
      const stop = mockData.stops.find((st) => st.id === rs.stop_id) || {};
      const route = mockData.routes.find((r) => r.id === rs.route_id) || {};
      return {
        id: idx + 1,
        route_stop_id: idx + 1,
        route_id: rs.route_id,
        route_code: route.route_code,
        route_name: route.route_name,
        stop_id: rs.stop_id,
        stop_order: rs.stop_order,
        scheduled_pickup_time: rs.scheduled_pickup_time,
        distance_to_next_km: rs.distance_to_next_km || 2.0,
        time_to_next_min: rs.time_to_next_min || 5,
        stop_name: stop.stop_name,
        landmark: stop.landmark,
        latitude: stop.latitude,
        longitude: stop.longitude,
      };
    });
    return [res];
  }

  // Fallback to Sprint 1 query handler
  return executeMockQuerySprint1(s, params);
}

function executeMockQuerySprint1(s, params) {
  // Users auth lookup by email
  if (s.includes('from users where email = ?') || s.includes('from users where lower(email) = ?')) {
    const email = params[0]?.toLowerCase();
    const match = mockData.users.filter((u) => u.email.toLowerCase() === email);
    return [match];
  }

  // Users lookup by USN
  if (s.includes('join student_profiles sp on u.id = sp.user_id') && s.includes('where sp.usn = ?')) {
    const usn = params[0]?.toUpperCase();
    const sp = mockData.student_profiles.find((p) => p.usn === usn);
    if (!sp) return [[]];
    const u = mockData.users.find((u) => u.id === sp.user_id);
    return [u ? [u] : []];
  }

  // Users lookup by driver_code
  if (s.includes('join drivers d on u.id = d.user_id') && s.includes('upper(d.driver_code) = ?')) {
    const code = params[0]?.toUpperCase();
    const drv = mockData.drivers.find((d) => d.driver_code?.toUpperCase() === code);
    if (!drv) return [[]];
    const u = mockData.users.find((u) => u.id === drv.user_id);
    return [u ? [u] : []];
  }

  // Driver profile query
  if (s.includes('from drivers') && s.includes('where user_id = ?')) {
    const uid = params[0];
    const d = mockData.drivers.filter((d) => d.user_id === uid);
    return [d];
  }

  // User by ID
  if (s.includes('from users where id = ?')) {
    const uid = Number(params[0]);
    const u = mockData.users.filter((u) => u.id === uid);
    return [u];
  }

  // Stops for a route
  if (s.includes('from route_stops rs') && s.includes('where rs.route_id = ?')) {
    const routeId = Number(params[0]);
    const res = mockData.route_stops
      .filter((rs) => rs.route_id === routeId)
      .sort((a, b) => a.stop_order - b.stop_order)
      .map((rs, idx) => {
        const stop = mockData.stops.find((s) => s.id === rs.stop_id) || {};
        return {
          route_stop_id: idx + 1,
          stop_id: stop.id,
          stop_name: stop.stop_name,
          landmark: stop.landmark,
          latitude: stop.latitude,
          longitude: stop.longitude,
          stop_order: rs.stop_order,
          scheduled_pickup_time: rs.scheduled_pickup_time,
          distance_to_next_km: rs.distance_to_next_km || 2.0,
          time_to_next_min: rs.time_to_next_min || 5,
        };
      });
    return [res];
  }

  // Routes: getAll
  if (s.includes('from routes') && !s.includes('where id = ?') && !s.includes('where r.id = ?')) {
    const res = mockData.routes.map((r) => {
      const stopCount = mockData.route_stops.filter((rs) => rs.route_id === r.id).length;
      return { ...r, total_stops: stopCount };
    });
    return [res];
  }

  // Routes: getById
  if (s.includes('from routes') && (s.includes('where id = ?') || s.includes('where r.id = ?'))) {
    const id = Number(params[0]);
    const r = mockData.routes.filter((r) => r.id === id);
    return [r];
  }

  // Stops: getAll
  if (s.includes('from stops order by stop_name asc')) {
    return [[...mockData.stops].sort((a, b) => a.stop_name.localeCompare(b.stop_name))];
  }

  // Stops: getById
  if (s.includes('from stops where id = ?')) {
    const id = Number(params[0]);
    const st = mockData.stops.filter((s) => s.id === id);
    return [st];
  }

  // Buses: getAll
  if (s.includes('from buses')) {
    let res = [...mockData.buses];
    if (s.includes('where status = ?')) {
      res = res.filter((b) => b.status === params[0]);
    }
    if (s.includes('where id = ?')) {
      res = res.filter((b) => b.id === Number(params[0]));
    }
    return [res];
  }

  // Trips / Timetable
  if (s.includes('from bus_trips bt')) {
    let res = mockData.bus_trips.map((t) => {
      const route = mockData.routes.find((r) => r.id === t.route_id) || {};
      const bus = mockData.buses.find((b) => b.id === t.bus_id) || {};
      const driver = mockData.drivers.find((d) => d.id === t.driver_id);
      const user = driver ? mockData.users.find((u) => u.id === driver.user_id) : null;
      return {
        trip_id: t.id,
        id: t.id,
        trip_code: t.trip_code,
        trip_name: t.trip_name,
        trip_type: t.trip_type,
        route_id: t.route_id,
        route_code: route.route_code,
        route_name: route.route_name,
        start_point: route.start_point,
        destination: route.destination,
        bus_number: bus.bus_number,
        registration_number: bus.registration_number,
        total_seats: bus.total_seats,
        female_seats: bus.female_seats,
        male_seats: bus.male_seats,
        departure_time: t.departure_time,
        arrival_time: t.arrival_time,
        operating_days: t.operating_days,
        status: t.status,
        driver_name: user?.full_name || 'Assigned Driver',
        driver_contact: driver?.contact_number || '',
      };
    });

    if (params.length > 0 && (s.includes('where bt.id = ?') || s.includes('where id = ?'))) {
      const tId = Number(params[0]);
      res = res.filter((t) => t.id === tId);
    } else if (params.length > 0 && s.includes('route_id = ?')) {
      const rId = Number(params[0]);
      res = res.filter((t) => t.route_id === rId);
    }
    if (s.includes('operating_days like "%saturday%"')) {
      res = res.filter((t) => t.operating_days.includes('Sat'));
    } else if (s.includes('operating_days != "saturday only"')) {
      res = res.filter((t) => t.operating_days !== 'Saturday Only');
    }

    return [res];
  }

  // Transport policies
  if (s.includes('from transport_policies')) {
    return [[...mockData.transport_policies]];
  }

  // Driver with users, route, bus join
  if (s.includes('from drivers d') && s.includes('join users u on d.user_id = u.id')) {
    let list = mockData.drivers.map((d) => {
      const u = mockData.users.find((u) => u.id === d.user_id) || {};
      const r = mockData.routes.find((r) => r.id === d.assigned_route_id) || {};
      const b = mockData.buses.find((b) => b.id === d.assigned_bus_id) || {};
      const tripCount = mockData.bus_trips.filter((t) => t.driver_id === d.id).length;
      return {
        ...d,
        id: d.id,
        driver_id: d.id,
        full_name: u.full_name,
        email: u.email,
        phone: u.phone,
        assigned_route_code: r.route_code || null,
        assigned_route_name: r.route_name || null,
        route_start: r.start_point || null,
        route_destination: r.destination || null,
        assigned_bus_number: b.bus_number || null,
        assigned_bus_reg: b.registration_number || null,
        assigned_trip_count: tripCount,
        assigned_trips_count: tripCount,
      };
    });

    if (s.includes('where d.user_id = ?')) {
      const uid = Number(params[0]);
      list = list.filter((d) => d.user_id === uid);
    }
    return [list];
  }

  // Stop-wise passenger count aggregation query
  if (s.includes('confirmed_passenger_count') || (s.includes('from route_stops rs') && s.includes('left join bookings b'))) {
    const travelDate = params[0];
    const tripId = Number(params[1]);
    const trip = mockData.bus_trips.find((t) => t.id === tripId);
    if (!trip) return [[]];

    const routeStops = mockData.route_stops
      .filter((rs) => rs.route_id === trip.route_id)
      .sort((a, b) => a.stop_order - b.stop_order);

    const result = routeStops.map((rs) => {
      const stop = mockData.stops.find((st) => st.id === rs.stop_id) || {};
      const matchingBookings = mockData.bookings.filter(
        (b) =>
          b.trip_id === tripId &&
          b.travel_date === travelDate &&
          b.pickup_stop_id === rs.stop_id &&
          b.status === 'confirmed'
      );

      const summaries = matchingBookings.map((b) => {
        const sp = mockData.student_profiles.find((p) => p.id === b.student_id);
        const u = sp ? mockData.users.find((user) => user.id === sp.user_id) : null;
        return `${u?.full_name || 'Student'} (${sp?.usn || ''})`;
      });

      return {
        stop_order: rs.stop_order,
        scheduled_pickup_time: rs.scheduled_pickup_time,
        stop_id: rs.stop_id,
        stop_name: stop.stop_name,
        landmark: stop.landmark,
        confirmed_passenger_count: matchingBookings.length,
        passenger_summary: summaries.join(', '),
      };
    });

    return [result];
  }

  return [[]];
}
