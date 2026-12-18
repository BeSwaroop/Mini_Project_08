import assert from 'assert';
import bcrypt from 'bcryptjs';
import { spawn } from 'node:child_process';
import { createRequire } from 'module';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backendDir = path.resolve(__dirname, '..');

const backendRequire = createRequire('file:///C:/Users/SWAROOP/Desktop/Mini_Project_08/backend/package.json');
const frontendRequire = createRequire('file:///C:/Users/SWAROOP/Desktop/Mini_Project_08/frontend/package.json');
const mysql = backendRequire('mysql2/promise');
const { io: ioClient } = frontendRequire('socket.io-client');

const TEST_DB = 'kle_bus_booking_test';
const W1_PORT = 5051;
const W2_PORT = 5052;
const W1_URL = `http://127.0.0.1:${W1_PORT}/api`;
const W2_URL = `http://127.0.0.1:${W2_PORT}/api`;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function apiReq(baseUrl, urlPath, { method = 'GET', token = null, body = null, headers = {} } = {}) {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try {
    data = await res.json();
  } catch {
    data = null;
  }
  return { status: res.status, data };
}

async function waitForServerHealth(baseUrl) {
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch(`${baseUrl}/health`);
      if (res.ok) return true;
    } catch {}
    await sleep(250);
  }
  throw new Error(`Timed out waiting for worker at ${baseUrl}`);
}

function spawnWorker(port) {
  const child = spawn('node', ['server.js'], {
    cwd: backendDir,
    env: {
      ...process.env,
      PORT: String(port),
      DB_NAME: TEST_DB,
    },
    stdio: ['ignore', 'pipe', 'pipe'],
    windowsHide: true,
  });
  return child;
}

async function verifyAvailabilityInvariants(pool, tripId, travelDate, label) {
  const [availRows] = await pool.query(
    'SELECT * FROM trip_availability WHERE trip_id = ? AND travel_date = ?',
    [tripId, travelDate]
  );
  assert.strictEqual(availRows.length, 1, `[${label}] Expected exact 1 trip_availability row`);
  const av = availRows[0];

  const [counts] = await pool.query(
    `SELECT category, COUNT(*) AS cnt FROM bookings
     WHERE trip_id = ? AND travel_date = ? AND status = 'confirmed'
     GROUP BY category`,
    [tripId, travelDate]
  );
  let f = 0, m = 0, fac = 0;
  counts.forEach((c) => {
    if (c.category === 'female') f = Number(c.cnt);
    else if (c.category === 'male') m = Number(c.cnt);
    else if (c.category === 'faculty') fac = Number(c.cnt);
  });

  assert(av.female_available >= 0, `[${label}] Negative female_available: ${av.female_available}`);
  assert(av.male_available >= 0, `[${label}] Negative male_available: ${av.male_available}`);
  assert(av.faculty_available >= 0, `[${label}] Negative faculty_available: ${av.faculty_available}`);
  assert(av.total_available >= 0, `[${label}] Negative total_available: ${av.total_available}`);

  assert.strictEqual(Number(av.female_booked), f, `[${label}] female_booked mismatch`);
  assert.strictEqual(Number(av.male_booked), m, `[${label}] male_booked mismatch`);
  assert.strictEqual(Number(av.faculty_booked), fac, `[${label}] faculty_booked mismatch`);
  assert.strictEqual(Number(av.total_booked), f + m + fac, `[${label}] total_booked mismatch`);
  assert.strictEqual(
    Number(av.female_available) + Number(av.male_available) + Number(av.faculty_available),
    Number(av.total_available),
    `[${label}] category availability sum != total_available`
  );
  assert(f <= Number(av.female_capacity), `[${label}] Female overbooked: ${f} > ${av.female_capacity}`);
  assert(m <= Number(av.male_capacity), `[${label}] Male overbooked: ${m} > ${av.male_capacity}`);
  assert(fac <= Number(av.faculty_capacity), `[${label}] Faculty overbooked: ${fac} > ${av.faculty_capacity}`);
  assert(f + m + fac <= Number(av.total_capacity), `[${label}] Total overbooked`);
}

async function runSuite() {
  console.log('======================================================================');
  console.log('  KLE TECH BUS PORTAL — 12-SCENARIO CONCURRENCY & REALTIME AUDIT SUITE');
  console.log(`  Isolated Test Database: ${TEST_DB}`);
  console.log('======================================================================\n');

  const pool = await mysql.createPool({
    host: '127.0.0.1',
    port: 3306,
    user: 'root',
    password: '',
    database: TEST_DB,
    connectionLimit: 25,
  });

  const w1 = spawnWorker(W1_PORT);
  const w2 = spawnWorker(W2_PORT);
  const activeSockets = [];

  try {
    await Promise.all([waitForServerHealth(W1_URL), waitForServerHealth(W2_URL)]);
    console.log(`[BOOT] Spawned 2 isolated Node/Express+Socket.IO workers (${W1_PORT} & ${W2_PORT}) on ${TEST_DB}.\n`);

    const pwHash = await bcrypt.hash('TestPass@2026', 8);

    // ------------------------------------------------------------------
    // ISOLATED FIXTURE SETUP IN kle_bus_booking_test
    // ------------------------------------------------------------------
    await pool.query('DELETE FROM bookings');
    await pool.query('DELETE FROM waitlists');
    await pool.query('DELETE FROM trip_availability');
    await pool.query('DELETE FROM idempotency_keys');
    await pool.query('DELETE FROM admin_audit_logs');
    await pool.query('DELETE FROM driver_route_assignments');
    await pool.query('UPDATE bus_trips SET driver_id = NULL');
    await pool.query("DELETE FROM bus_trips WHERE trip_code LIKE 'AUDIT_%'");
    await pool.query("DELETE FROM buses WHERE bus_number LIKE 'AUDIT-%'");
    await pool.query("DELETE FROM users WHERE email LIKE 'audit.%@kletech.ac.in' OR role = 'admin' OR role = 'faculty'");

    // Ensure official reference stops, routes R1-R8, and route_stops exist in kle_bus_booking_test
    await pool.query(`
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
      (12, 'Kanabargi Bus Stand', 'Village Gram Panchayat', 15.9010000, 74.5420000),
      (28, 'KLE Tech Sheshgiri Campus', 'Main Gate, Udyambag, Belagavi', 15.8285000, 74.4938000)
    `);
    await pool.query(`
      INSERT IGNORE INTO routes (id, route_code, route_name, start_point, destination, is_active) VALUES
      (1, 'R1', 'Indal', 'Indal Main Gate', 'KLE Tech Sheshgiri Campus', 1),
      (2, 'R2', 'Hanuman Nagar', 'Hanuman Nagar 1st Cross', 'KLE Tech Sheshgiri Campus', 1),
      (3, 'R3', 'Mahantesh Nagar', 'Mahantesh Nagar Circle', 'KLE Tech Sheshgiri Campus', 1),
      (4, 'R4', 'Kanabargi', 'Kanabargi Bus Stand', 'KLE Tech Sheshgiri Campus', 1)
    `);
    await pool.query(`
      INSERT IGNORE INTO route_stops (route_id, stop_id, stop_order, scheduled_pickup_time) VALUES
      (1, 1, 1, '07:45 AM'), (1, 2, 2, '07:55 AM'), (1, 3, 3, '08:05 AM'), (1, 28, 4, '08:45 AM'),
      (2, 6, 1, '07:50 AM'), (2, 7, 2, '08:05 AM'), (2, 8, 3, '08:20 AM'), (2, 28, 4, '08:45 AM'),
      (3, 9, 1, '07:40 AM'), (3, 28, 2, '08:45 AM'),
      (4, 12, 1, '07:35 AM'), (4, 28, 2, '08:45 AM')
    `);

    // Create 3 Admin users
    const admins = [];
    for (let a = 1; a <= 3; a++) {
      const email = `audit.admin${a}@kletech.ac.in`;
      const [uRes] = await pool.query(
        `INSERT INTO users (email, password_hash, full_name, role, account_status, must_change_password)
         VALUES (?, ?, ?, 'admin', 'active', FALSE)`,
        [email, pwHash, `Audit Admin ${a}`]
      );
      const login = await apiReq(W1_URL, '/auth/login', {
        method: 'POST',
        body: { identifier: email, password: 'TestPass@2026' },
      });
      assert.strictEqual(login.status, 200);
      admins.push({ id: uRes.insertId, email, token: login.data.token });
    }

    // Activate all 10 existing drivers in test DB with distinct test credentials + routes
    await pool.query(
      `UPDATE drivers d JOIN users u ON d.user_id = u.id
       SET u.password_hash = ?, u.account_status = 'active', u.must_change_password = FALSE,
           d.is_active = TRUE, d.assigned_route_id = NULL, d.assigned_bus_id = NULL`,
      [pwHash]
    );
    const [drvRows] = await pool.query('SELECT d.id, d.driver_code, u.id AS user_id, u.email FROM drivers d JOIN users u ON d.user_id = u.id ORDER BY d.id ASC');
    assert.strictEqual(drvRows.length, 10);
    const driverTokens = [];
    for (const dr of drvRows) {
      const lg = await apiReq(W1_URL, '/auth/login', {
        method: 'POST',
        body: { identifier: dr.driver_code, password: 'TestPass@2026' },
      });
      assert.strictEqual(lg.status, 200, `Driver ${dr.driver_code} login failed`);
      driverTokens.push({ ...dr, token: lg.data.token });
    }

    // Create 50 Test Students (25 Female, 25 Male)
    const students = [];
    for (let s = 1; s <= 50; s++) {
      const pad = String(s).padStart(3, '0');
      const gender = s <= 25 ? 'female' : 'male';
      const email = `audit.student${pad}@kletech.ac.in`;
      const usn = `AUDIT26CS${pad}`;
      const [uRes] = await pool.query(
        `INSERT INTO users (email, password_hash, full_name, role, account_status, must_change_password)
         VALUES (?, ?, ?, 'student', 'active', FALSE)`,
        [email, pwHash, `Audit Student ${pad}`]
      );
      const [spRes] = await pool.query(
        `INSERT INTO student_profiles (user_id, usn, department, semester, gender, default_pickup_stop_id, record_status)
         VALUES (?, ?, 'CS', 4, ?, 1, 'verified')`,
        [uRes.insertId, usn, gender]
      );
      const lg = await apiReq(W1_URL, '/auth/login', {
        method: 'POST',
        body: { identifier: usn, password: 'TestPass@2026' },
      });
      assert.strictEqual(lg.status, 200);
      students.push({ userId: uRes.insertId, studentId: spRes.insertId, usn, gender, token: lg.data.token });
    }
    const femaleStudents = students.filter((s) => s.gender === 'female');
    const maleStudents = students.filter((s) => s.gender === 'male');

    // Create 8 Test Faculty Users
    const facultyUsers = [];
    for (let f = 1; f <= 8; f++) {
      const email = `audit.faculty${f}@kletech.ac.in`;
      const [uRes] = await pool.query(
        `INSERT INTO users (email, password_hash, full_name, role, account_status, must_change_password)
         VALUES (?, ?, ?, 'faculty', 'active', FALSE)`,
        [email, pwHash, `Prof. Audit Faculty ${f}`]
      );
      const lg = await apiReq(W1_URL, '/auth/login', {
        method: 'POST',
        body: { identifier: email, password: 'TestPass@2026' },
      });
      assert.strictEqual(lg.status, 200);
      facultyUsers.push({ userId: uRes.insertId, email, token: lg.data.token });
    }

    // Create isolated test buses & trips
    const [b40] = await pool.query(
      `INSERT INTO buses (bus_number, registration_number, total_seats, female_seats, male_seats, faculty_seats, status)
       VALUES ('AUDIT-BUS-40', 'KA-22-AUD-0040', 40, 20, 20, 0, 'active')`
    );
    const [b50] = await pool.query(
      `INSERT INTO buses (bus_number, registration_number, total_seats, female_seats, male_seats, faculty_seats, status)
       VALUES ('AUDIT-BUS-50', 'KA-22-AUD-0050', 50, 20, 25, 5, 'active')`
    );
    const [t40Res] = await pool.query(
      `INSERT INTO bus_trips (trip_code, trip_name, trip_type, route_id, bus_id, driver_id, departure_time, arrival_time, operating_days, status)
       VALUES ('AUDIT_T40', 'Audit 40-Seat Trip', 'morning_pickup', 1, ?, 1, '07:45:00', '08:45:00', 'Mon-Fri', 'scheduled')`,
      [b40.insertId]
    );
    const [t50Res] = await pool.query(
      `INSERT INTO bus_trips (trip_code, trip_name, trip_type, route_id, bus_id, driver_id, departure_time, arrival_time, operating_days, status)
       VALUES ('AUDIT_T50', 'Audit 50-Seat Faculty Trip', 'morning_pickup', 2, ?, 2, '07:50:00', '08:45:00', 'Mon-Fri', 'scheduled')`,
      [b50.insertId]
    );
    const [tAltRes] = await pool.query(
      `INSERT INTO bus_trips (trip_code, trip_name, trip_type, route_id, bus_id, driver_id, departure_time, arrival_time, operating_days, status)
       VALUES ('AUDIT_ALT', 'Audit Alternate Trip', 'morning_pickup', 3, ?, 3, '08:00:00', '08:45:00', 'Mon-Fri', 'scheduled')`,
      [b40.insertId]
    );
    const trip40Id = t40Res.insertId;
    const trip50Id = t50Res.insertId;
    const tripAltId = tAltRes.insertId;

    const results = [];
    const recordPass = (id, name, details) => {
      console.log(`[PASS] ${id}: ${name} -> ${details}`);
      results.push({ id, name, status: 'PASS', details });
    };

    // ==================================================================
    // TEST 1 — SIMULTANEOUS BOOKING (50 Students for 40 Places)
    // ==================================================================
    const d1 = '2027-01-11';
    const t1Responses = await Promise.all(
      students.map((st, idx) =>
        apiReq(W1_URL, '/bookings/book', {
          method: 'POST',
          token: st.token,
          body: { trip_id: trip40Id, travel_date: d1, journey_direction: 'morning_pickup', pickup_stop_id: 1 },
          headers: { 'X-Idempotency-Key': `t1-${idx}-${Date.now()}` },
        })
      )
    );
    const t1Confirmed = t1Responses.filter((r) => r.status === 201 && r.data?.success);
    const t1Full = t1Responses.filter((r) => r.data?.categoryFull);
    assert.strictEqual(t1Confirmed.length, 40, `Expected 40 confirmed, got ${t1Confirmed.length}`);
    assert.strictEqual(t1Full.length, 10, `Expected 10 full refusals, got ${t1Full.length}`);
    await verifyAvailabilityInvariants(pool, trip40Id, d1, 'TEST 1');
    recordPass('TEST 1', 'Simultaneous Booking (50 -> 40)', `confirmed=${t1Confirmed.length}, rejected_full=${t1Full.length}, 0 duplicates`);

    // ==================================================================
    // TEST 2 — FEMALE CAPACITY (20 Competing for Last 1 Female Seat)
    // ==================================================================
    await pool.query('DELETE FROM bookings WHERE trip_id = ?', [trip40Id]);
    await pool.query('DELETE FROM trip_availability WHERE trip_id = ?', [trip40Id]);
    const d2 = '2027-01-12';
    // Leave 1 female seat remaining (book 4 female seats first? Even cleaner: use 19 booked via first 19 or set bus cap)
    // Pre-book 19 female seats via first 19? Wait we have 25 females, wait let's book 5 then test remaining, or set capacity=20 & pre-book 5 + simulate with remaining 20 females!
    // Even simpler: pre-set female_capacity=20, female_booked=19, female_available=1 on trip_availability for d2, and race 20 female students!
    await pool.query(
      `INSERT INTO trip_availability (trip_id, travel_date, total_capacity, total_booked, total_available, female_capacity, female_booked, female_available, male_capacity, male_booked, male_available, faculty_capacity, faculty_booked, faculty_available)
       VALUES (?, ?, 40, 19, 21, 20, 19, 1, 20, 0, 20, 0, 0, 0)`,
      [trip40Id, d2]
    );
    const t2Res = await Promise.all(
      femaleStudents.slice(0, 20).map((st, idx) =>
        apiReq(W1_URL, '/bookings/book', {
          method: 'POST',
          token: st.token,
          body: { trip_id: trip40Id, travel_date: d2, journey_direction: 'morning_pickup', pickup_stop_id: 1 },
          headers: { 'X-Idempotency-Key': `t2-${idx}` },
        })
      )
    );
    const t2Conf = t2Res.filter((r) => r.status === 201 && r.data?.success);
    assert.strictEqual(t2Conf.length, 1, `Expected exact 1 female confirmation, got ${t2Conf.length}`);
    recordPass('TEST 2', 'Female Last-Seat Race (20 -> 1)', `confirmed=${t2Conf.length}, categoryFull=${t2Res.length - t2Conf.length}`);

    // ==================================================================
    // TEST 3 — MALE CAPACITY (20 Competing for Last 1 Male Seat)
    // ==================================================================
    const d3 = '2027-01-13';
    await pool.query(
      `INSERT INTO trip_availability (trip_id, travel_date, total_capacity, total_booked, total_available, female_capacity, female_booked, female_available, male_capacity, male_booked, male_available, faculty_capacity, faculty_booked, faculty_available)
       VALUES (?, ?, 40, 19, 21, 20, 0, 20, 20, 19, 1, 0, 0, 0)`,
      [trip40Id, d3]
    );
    const t3Res = await Promise.all(
      maleStudents.slice(0, 20).map((st, idx) =>
        apiReq(W1_URL, '/bookings/book', {
          method: 'POST',
          token: st.token,
          body: { trip_id: trip40Id, travel_date: d3, journey_direction: 'morning_pickup', pickup_stop_id: 1 },
          headers: { 'X-Idempotency-Key': `t3-${idx}` },
        })
      )
    );
    const t3Conf = t3Res.filter((r) => r.status === 201 && r.data?.success);
    assert.strictEqual(t3Conf.length, 1, `Expected exact 1 male confirmation, got ${t3Conf.length}`);
    recordPass('TEST 3', 'Male Last-Seat Race (20 -> 1)', `confirmed=${t3Conf.length}, categoryFull=${t3Res.length - t3Conf.length}`);

    // ==================================================================
    // TEST 4 — FACULTY RESERVED CAPACITY (5 Faculty Separate from 45 Student)
    // ==================================================================
    const d4 = '2027-01-14';
    // 50 students book on trip50 (20F, 25M, 5 Faculty = 50 total)
    const t4StudentRes = await Promise.all(
      students.map((st, idx) =>
        apiReq(W1_URL, '/bookings/book', {
          method: 'POST',
          token: st.token,
          body: { trip_id: trip50Id, travel_date: d4, journey_direction: 'morning_pickup', pickup_stop_id: 6 },
          headers: { 'X-Idempotency-Key': `t4-s-${idx}` },
        })
      )
    );
    const t4StudConf = t4StudentRes.filter((r) => r.status === 201);
    assert.strictEqual(t4StudConf.length, 45, `Expected max 45 student bookings (20F+25M), got ${t4StudConf.length}`);
    // Verify students did NOT touch faculty_available (still 5)
    const [avAfterStud] = await pool.query('SELECT * FROM trip_availability WHERE trip_id = ? AND travel_date = ?', [trip50Id, d4]);
    assert.strictEqual(Number(avAfterStud[0].faculty_available), 5, 'Students consumed faculty seats!');
    // Now 8 faculty compete for the 5 faculty seats
    const t4FacRes = await Promise.all(
      facultyUsers.map((fac, idx) =>
        apiReq(W1_URL, '/bookings/book', {
          method: 'POST',
          token: fac.token,
          body: { trip_id: trip50Id, travel_date: d4, journey_direction: 'morning_pickup', pickup_stop_id: 6 },
          headers: { 'X-Idempotency-Key': `t4-f-${idx}` },
        })
      )
    );
    const t4FacConf = t4FacRes.filter((r) => r.status === 201);
    assert.strictEqual(t4FacConf.length, 5, `Expected 5 faculty confirmations, got ${t4FacConf.length}`);
    await verifyAvailabilityInvariants(pool, trip50Id, d4, 'TEST 4');
    recordPass('TEST 4', 'Faculty 5-Seat Isolation (45 Student + 5 Faculty)', `students_confirmed=45, faculty_confirmed=5, overflow_rejected=3`);

    // ==================================================================
    // TEST 5 — SAME STUDENT MULTIPLE SIMULTANEOUS REQUESTS
    // ==================================================================
    const d5 = '2027-01-15';
    const raceTargets = [trip40Id, trip50Id, tripAltId, trip40Id, trip50Id, tripAltId, trip40Id, trip50Id];
    const t5Res = await Promise.all(
      raceTargets.map((tid, idx) =>
        apiReq(W1_URL, '/bookings/book', {
          method: 'POST',
          token: students[0].token,
          body: { trip_id: tid, travel_date: d5, journey_direction: 'morning_pickup', pickup_stop_id: 1 },
          headers: { 'X-Idempotency-Key': `t5-${idx}-${Math.random()}` },
        })
      )
    );
    const t5Conf = t5Res.filter((r) => r.status === 201);
    const t5Conflict = t5Res.filter((r) => r.status === 409);
    assert.strictEqual(t5Conf.length, 1, `Same student obtained ${t5Conf.length} active bookings!`);
    assert.strictEqual(t5Conflict.length, 7);
    const [t5DbCount] = await pool.query(
      "SELECT COUNT(*) AS cnt FROM bookings WHERE user_id = ? AND travel_date = ? AND journey_direction = 'morning_pickup' AND status = 'confirmed'",
      [students[0].userId, d5]
    );
    assert.strictEqual(Number(t5DbCount[0].cnt), 1);
    recordPass('TEST 5', 'Same Student Concurrent Multi-Trip Guard', `confirmed=1, rejected_409=7`);

    // ==================================================================
    // TEST 6 — SIMULTANEOUS CANCELLATION & BOOKING RACE
    // ==================================================================
    const d6 = '2027-01-16';
    await pool.query('DELETE FROM bookings WHERE trip_id = ? AND travel_date = ?', [trip40Id, d6]);
    await pool.query('DELETE FROM trip_availability WHERE trip_id = ? AND travel_date = ?', [trip40Id, d6]);
    // Book first 20 females & first 15 males on trip40 (35 booked, 5 males remaining)
    const preBookingsT6 = [];
    for (let i = 0; i < 20; i++) {
      const r = await apiReq(W1_URL, '/bookings/book', {
        method: 'POST',
        token: femaleStudents[i].token,
        body: { trip_id: trip40Id, travel_date: d6, journey_direction: 'morning_pickup', pickup_stop_id: 1 },
      });
      preBookingsT6.push(r.data.booking.id);
    }
    for (let i = 0; i < 15; i++) {
      const r = await apiReq(W1_URL, '/bookings/book', {
        method: 'POST',
        token: maleStudents[i].token,
        body: { trip_id: trip40Id, travel_date: d6, journey_direction: 'morning_pickup', pickup_stop_id: 1 },
      });
      preBookingsT6.push(r.data.booking.id);
    }
    // Race: Cancel 5 female bookings + Book remaining 5 females & remaining 10 males simultaneously!
    const t6Ops = [
      ...preBookingsT6.slice(0, 5).map((bid, i) =>
        apiReq(W1_URL, `/bookings/${bid}/cancel`, { method: 'PUT', token: femaleStudents[i].token })
      ),
      ...femaleStudents.slice(20, 25).map((st) =>
        apiReq(W1_URL, '/bookings/book', {
          method: 'POST',
          token: st.token,
          body: { trip_id: trip40Id, travel_date: d6, journey_direction: 'morning_pickup', pickup_stop_id: 1 },
        })
      ),
      ...maleStudents.slice(15, 25).map((st) =>
        apiReq(W1_URL, '/bookings/book', {
          method: 'POST',
          token: st.token,
          body: { trip_id: trip40Id, travel_date: d6, journey_direction: 'morning_pickup', pickup_stop_id: 1 },
        })
      ),
    ];
    const t6Res = await Promise.all(t6Ops);
    assert(t6Res.every((r) => r.status < 500), 'Unexpected 5xx error during cancel+book race');
    await verifyAvailabilityInvariants(pool, trip40Id, d6, 'TEST 6');
    recordPass('TEST 6', 'Simultaneous Cancellation + Booking Race', 'Zero negative availability, zero overbooking, DB counters exact');

    // ==================================================================
    // TEST 7 — FIFO WAITLIST PROMOTION (Faculty Untouched, Driver Count Synced)
    // ==================================================================
    const d7 = '2027-01-17';
    // Fill all 20 female seats on trip50 (20F, 25M, 5 Faculty)
    const fBookedT7 = [];
    for (let i = 0; i < 20; i++) {
      const r = await apiReq(W1_URL, '/bookings/book', {
        method: 'POST',
        token: femaleStudents[i].token,
        body: { trip_id: trip50Id, travel_date: d7, journey_direction: 'morning_pickup', pickup_stop_id: 6 },
      });
      assert.strictEqual(r.status, 201);
      fBookedT7.push(r.data.booking.id);
    }
    // Waitlist remaining 5 female students in FIFO order (index 20..24)
    for (let i = 20; i < 25; i++) {
      const wRes = await apiReq(W1_URL, '/waitlists/join', {
        method: 'POST',
        token: femaleStudents[i].token,
        body: { trip_id: trip50Id, travel_date: d7, journey_direction: 'morning_pickup', pickup_stop_id: 6 },
      });
      assert.strictEqual(wRes.status, 201, `Waitlist join failed: ${JSON.stringify(wRes.data)}`);
      await sleep(30); // distinct created_at ordering
    }
    // Cancel booking #0 -> Student femaleStudents[20] (#1 in FIFO) must be promoted!
    const cancelPromRes = await apiReq(W1_URL, `/bookings/${fBookedT7[0]}/cancel`, {
      method: 'PUT',
      token: femaleStudents[0].token,
    });
    assert.strictEqual(cancelPromRes.status, 200);
    assert.strictEqual(cancelPromRes.data.promotion?.promoted, true);
    assert.strictEqual(cancelPromRes.data.promotion?.student?.usn, femaleStudents[20].usn, 'FIFO order violated!');
    // Check faculty capacity still 5
    const [avT7] = await pool.query('SELECT * FROM trip_availability WHERE trip_id = ? AND travel_date = ?', [trip50Id, d7]);
    assert.strictEqual(Number(avT7[0].faculty_available), 5, 'Faculty capacity affected by student waitlist promotion!');
    await verifyAvailabilityInvariants(pool, trip50Id, d7, 'TEST 7');
    recordPass('TEST 7', 'FIFO Waitlist Promotion + Faculty Untouched', `promoted=${femaleStudents[20].usn}, faculty_available=5`);

    // ==================================================================
    // TEST 8 — MULTIPLE DRIVERS ISOLATION & BREAKDOWN
    // ==================================================================
    // Assign DRV-01 -> R1, DRV-02 -> R2, DRV-03 -> R3 cleanly
    await apiReq(W1_URL, '/driver/admin/1/assign-route', { method: 'POST', token: admins[0].token, body: { route_id: 1, bus_id: b40.insertId, assign_all_route_trips: false } });
    await apiReq(W1_URL, '/driver/admin/2/assign-route', { method: 'POST', token: admins[0].token, body: { route_id: 2, bus_id: b50.insertId, assign_all_route_trips: false } });
    await pool.query('UPDATE bus_trips SET driver_id = 1 WHERE id = ?', [trip40Id]);
    await pool.query('UPDATE bus_trips SET driver_id = 2 WHERE id = ?', [trip50Id]);
    await pool.query('UPDATE bus_trips SET driver_id = 3 WHERE id = ?', [tripAltId]);

    const [d1TripRes, d2TripRes, d1CountsRes, crossDriverBlock] = await Promise.all([
      apiReq(W1_URL, `/driver/trips?travel_date=${d4}`, { token: driverTokens[0].token }),
      apiReq(W1_URL, `/driver/trips?travel_date=${d4}`, { token: driverTokens[1].token }),
      apiReq(W1_URL, `/driver/trips/${trip50Id}/stop-counts?travel_date=${d4}`, { token: driverTokens[1].token }),
      apiReq(W1_URL, `/driver/trips/${trip50Id}/stop-counts?travel_date=${d4}`, { token: driverTokens[0].token }),
    ]);
    assert.strictEqual(d1TripRes.status, 200);
    assert.strictEqual(d2TripRes.status, 200);
    assert.strictEqual(crossDriverBlock.status, 403, 'Driver 1 accessed Driver 2 trip!');
    assert.strictEqual(d1CountsRes.data.female_passenger_count, 20);
    assert.strictEqual(d1CountsRes.data.male_passenger_count, 25);
    assert.strictEqual(d1CountsRes.data.faculty_passenger_count, 5);
    assert.strictEqual(d1CountsRes.data.total_confirmed_passengers, 50);
    recordPass('TEST 8', 'Multi-Driver Isolation & Category Counts', 'D2 sees 20F+25M+5Fac=50 on Trip50; D1 cross-access blocked 403');

    // ==================================================================
    // TEST 9 & TEST 12 — ADMIN ROUTE CHANGE + SOCKET.IO REAL-TIME SYNC
    // ==================================================================
    const stuSock = ioClient(`http://127.0.0.1:${W1_PORT}`, { auth: { token: students[10].token }, transports: ['websocket'] });
    const drvSock = ioClient(`http://127.0.0.1:${W1_PORT}`, { auth: { token: driverTokens[0].token }, transports: ['websocket'] });
    const admSock = ioClient(`http://127.0.0.1:${W1_PORT}`, { auth: { token: admins[0].token }, transports: ['websocket'] });
    activeSockets.push(stuSock, drvSock, admSock);

    await Promise.all([
      new Promise((res) => stuSock.on('realtime:connected', res)),
      new Promise((res) => drvSock.on('realtime:connected', res)),
      new Promise((res) => admSock.on('realtime:connected', res)),
    ]);

    const gotStuAvail = new Promise((res) => stuSock.once('availability:updated', res));
    const gotDrvPax = new Promise((res) => drvSock.once('driver:passengers-updated', res));
    const gotAdmBook = new Promise((res) => admSock.once('admin:bookings-updated', res));
    const gotDrvRoute = new Promise((res) => drvSock.once('driver:assignment-updated', res));

    // Perform live booking on trip40 (assigned to Driver 1) for fresh date d9
    const d9 = '2027-01-19';
    const rtBook = await apiReq(W1_URL, '/bookings/book', {
      method: 'POST',
      token: students[10].token,
      body: { trip_id: trip40Id, travel_date: d9, journey_direction: 'morning_pickup', pickup_stop_id: 1 },
    });
    assert.strictEqual(rtBook.status, 201);

    const [evStu, evDrvPax, evAdm] = await Promise.all([gotStuAvail, gotDrvPax, gotAdmBook]);
    assert.strictEqual(evStu.trip_id, trip40Id);
    assert.strictEqual(evDrvPax.trip_id, trip40Id);
    assert.strictEqual(evAdm.trip_id, trip40Id);

    // Live cancellation push
    const gotAdmCancel = new Promise((res) => admSock.once('admin:bookings-updated', res));
    await apiReq(W1_URL, `/bookings/${rtBook.data.booking.id}/cancel`, { method: 'PUT', token: students[10].token });
    const evCancel = await gotAdmCancel;
    assert.strictEqual(evCancel.event, 'BOOKING_CANCELLED');

    // Admin changes Driver 1's route from R1 -> R4 while driver dashboard is connected!
    const routeReassign = await apiReq(W1_URL, '/driver/admin/1/assign-route', {
      method: 'POST',
      token: admins[0].token,
      body: { route_id: 4, bus_id: b40.insertId, assign_all_route_trips: false },
    });
    assert.strictEqual(routeReassign.status, 200);
    const evDrvRoute = await gotDrvRoute;
    assert.strictEqual(evDrvRoute.route_code, 'R4');

    // Check historical bookings on trip40 remain preserved & audit log created
    const [auditRows] = await pool.query("SELECT * FROM admin_audit_logs WHERE action_type = 'ASSIGN_DRIVER_ROUTE' AND target_id = 1");
    assert(auditRows.length >= 1, 'Expected audit log for driver route change');
    const [histD6] = await pool.query("SELECT COUNT(*) AS cnt FROM bookings WHERE trip_id = ? AND travel_date = ? AND status = 'confirmed'", [trip40Id, d6]);
    assert(Number(histD6[0].cnt) > 0, 'Historical bookings on trip40 altered by route change!');

    // Verify reconnect sync cleanly
    drvSock.disconnect();
    drvSock.connect();
    await new Promise((res) => drvSock.once('realtime:connected', res));

    recordPass('TEST 9', 'Live Admin Route Change + Audit Log', 'Route updated to R4, WebSocket pushed to DRV-01, audit logged, history preserved');
    recordPass('TEST 12', 'Socket.IO Real-Time Sync Across Portals', 'Student, Driver, Admin received live events + clean reconnect');

    // ==================================================================
    // TEST 10 — MIXED CONCURRENT LOAD (50 Students + 10 Drivers + 3 Admins)
    // ==================================================================
    const d10 = '2027-01-20';
    const mixedOps = [
      ...students.map((st, idx) =>
        apiReq(W1_URL, idx % 2 === 0 ? '/dsa/search-sort' : '/bookings/book', {
          method: 'POST',
          token: st.token,
          body: idx % 2 === 0
            ? { travel_date: d10, journey_direction: 'morning_pickup' }
            : { trip_id: trip50Id, travel_date: d10, journey_direction: 'morning_pickup', pickup_stop_id: 6 },
        })
      ),
      ...driverTokens.map((dr) => apiReq(W1_URL, `/driver/trips?travel_date=${d4}`, { token: dr.token })),
      ...admins.map((ad) => apiReq(W1_URL, '/driver/admin/all', { token: ad.token })),
    ];
    const t10Res = await Promise.all(mixedOps);
    assert(t10Res.every((r) => r.status < 500), 'Server 5xx occurred under 63-user concurrent load!');
    // Also verify role boundary security checks (student -> admin 403)
    const studentForbidden = await apiReq(W1_URL, '/driver/admin/all', { token: students[0].token });
    assert.strictEqual(studentForbidden.status, 403);
    recordPass('TEST 10', 'Concurrent 50 Students + 10 Drivers + 3 Admins Load', `63 concurrent requests completed with zero 5xx errors`);

    // ==================================================================
    // TEST 11 — MULTI-PROCESS CONCURRENCY (Worker 5051 + Worker 5052)
    // ==================================================================
    const d11 = '2027-01-21';
    const multiWorkerBookings = students.map((st, idx) => {
      const targetUrl = idx % 2 === 0 ? W1_URL : W2_URL;
      return apiReq(targetUrl, '/bookings/book', {
        method: 'POST',
        token: st.token,
        body: { trip_id: trip40Id, travel_date: d11, journey_direction: 'morning_pickup', pickup_stop_id: 1 },
        headers: { 'X-Idempotency-Key': `mw-${idx}-${Date.now()}` },
      });
    });
    // Also race SAME student simultaneously across Worker 1 and Worker 2 on another date!
    const d11Same = '2027-01-22';
    const sameUserMultiProcess = [
      apiReq(W1_URL, '/bookings/book', {
        method: 'POST',
        token: students[0].token,
        body: { trip_id: trip40Id, travel_date: d11Same, journey_direction: 'morning_pickup', pickup_stop_id: 1 },
      }),
      apiReq(W2_URL, '/bookings/book', {
        method: 'POST',
        token: students[0].token,
        body: { trip_id: trip50Id, travel_date: d11Same, journey_direction: 'morning_pickup', pickup_stop_id: 6 },
      }),
    ];

    const [t11Res, sameProcRes] = await Promise.all([
      Promise.all(multiWorkerBookings),
      Promise.all(sameUserMultiProcess),
    ]);
    const t11Conf = t11Res.filter((r) => r.status === 201);
    const sameProcConf = sameProcRes.filter((r) => r.status === 201);
    assert.strictEqual(t11Conf.length, 40, `Multi-process expected 40 confirmed, got ${t11Conf.length}`);
    assert.strictEqual(sameProcConf.length, 1, `Multi-process allowed ${sameProcConf.length} duplicate bookings for same student!`);
    await verifyAvailabilityInvariants(pool, trip40Id, d11, 'TEST 11');
    recordPass('TEST 11', 'Multi-Process Concurrency (Workers 5051 & 5052)', `50 requests across 2 processes -> exact 40 confirmed; same-student cross-process -> exact 1 confirmed`);

    console.log('\n======================================================================');
    console.log(`  ALL ${results.length} / 12 AUDIT SCENARIOS PASSED AGAINST ${TEST_DB}`);
    console.log('======================================================================\n');
  } finally {
    for (const s of activeSockets) {
      try { s.disconnect(); } catch {}
    }
    w1.kill();
    w2.kill();
    await pool.end();
  }
}

runSuite().catch((err) => {
  console.error('\n[AUDIT SUITE FAILED]', err);
  process.exit(1);
});
