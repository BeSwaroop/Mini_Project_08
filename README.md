# KLE Technological University — Bus Seat and Slot Booking System
## Dr. M. S. Sheshgiri Campus, Belagavi
### **Sprint 1: Web Technology & DBMS Foundation**

---

## 1. Project Overview
This repository contains **Sprint 1** of the 4-sprint academic project for KLE Technological University, Dr. M. S. Sheshgiri Campus, Belagavi.

This sprint satisfies the curriculum requirements for:
- **E4:** Web Technology and Networks (React.js, Node.js, Express REST API, JWT Authentication).
- **E3:** Database Management Systems (Normalized 3NF MySQL relational database hosted on XAMPP).

> **Academic Boundary:** This sprint establishes the foundational web technology and DBMS layer. DSA algorithms (sorting, waitlist priority queues, Dijkstra route finding) and Operating System concurrency mechanisms (mutex/semaphore sync) belong strictly to Sprints 2–4.

---

## 2. Technology Stack
- **Frontend:** React.js 18, Vite, Tailwind CSS, Lucide Icons, React Router DOM v6, Axios
- **Backend:** Node.js, Express.js, CORS, Morgan, dotenv
- **Database:** MySQL on XAMPP (InnoDB, UTF-8 Unicode)
- **Authentication & Security:** JWT (JSON Web Tokens), bcryptjs password hashing, Role-Based Access Control (RBAC)

---

## 3. The 9 Sprint 1 Pages
1. **Public University Landing Page (`/`):** Hero section with campus transport overview, fleet snapshot, quick route directory (R1–R8), and role login gateways.
2. **Login Page (`/login`):** Role-selector tabs (Student / Driver / Admin) with one-click demo credentials pills for instant evaluation.
3. **Student Dashboard (`/student/dashboard`):** Student profile, USN, department, semester, preferred pickup stop, and live trip status.
4. **Driver Dashboard (`/driver/dashboard`):** Driver credentials, commercial license number, active duty indicator, assigned buses, and trip stop checklist.
5. **Admin / Faculty Dashboard (`/admin/dashboard`):** Fleet metrics (buses, routes, stops, trips), XAMPP database health status, and quick management links.
6. **College Bus Timetable Page (`/timetable`):** Matrix layout of Trips 01–05 across R1–R8 with special highlight for **Trip 05 Saturday-only return trip**, filterable by route and day type.
7. **Route & Pickup-Stop Details Page (`/routes`):** Step-by-step visual vertical timeline displaying ordered stops and published morning timings.
8. **Admin Bus Fleet Management (`/admin/buses`):** Full CRUD interface for university buses (add, edit, status filter, delete).
9. **Admin Route & Stop Management (`/admin/routes`):** Full CRUD for routes and stops master directory, plus Route-Stop Sequencer for ordering and schedule assignment.

---

## 4. Official KLE Tech Routes (R1 – R8)
- **R1:** Indal
- **R2:** Hanuman Nagar
- **R3:** Mahantesh Nagar
- **R4:** Kanabargi
- **R5:** Shahpur
- **R6:** Sahyadri Nagar
- **R7:** Samra
- **R8:** Khanapur

*All routes terminate at KLE Technological University, Dr. M. S. Sheshgiri Campus, Udyambag, Belagavi.*

---

## 5. XAMPP Database Setup & Installation

### Prerequisites
1. **XAMPP** installed on your computer.
2. Open **XAMPP Control Panel** and click **Start** next to **MySQL** (default port: `3306`).
3. Node.js (v18+) and npm installed.

### Step 1: Initialize Database & Seed KLE Tech Data
Open a terminal in `backend/`:
```bash
cd backend
npm run setup-db
```
This script will:
- Connect to your XAMPP MySQL server (`localhost:3306`, user: `root`, blank password).
- Create the database `kle_bus_booking`.
- Execute `schema.sql` to build all 8 normalized tables.
- Execute `seed.sql` with dynamically bcrypt-hashed passwords for test accounts, routes R1–R8, stops, fleet buses, and Trips 01–05.

### Step 2: Start the Backend API Server
In the `backend/` directory:
```bash
npm start
# Server runs on http://localhost:5000
```

### Step 3: Start the Frontend Application
Open a second terminal in `frontend/`:
```bash
cd frontend
npm run dev
# Vite dev server runs on http://localhost:5173
```

---

## 6. Default Evaluation Credentials

| Role | Username / USN / Email | Password | Access Level |
|---|---|---|---|
| **Student** | `02FE24BCS001` or `02fe24bcs001@kletech.ac.in` | `password123` | View Timetable, View Routes, Personal Profile |
| **Driver** | `driver.ramesh@kletech.ac.in` | `password123` | View Assigned Trips & Stop Sequences |
| **Admin** | `admin@kletech.ac.in` | `password123` | Full CRUD on Buses, Routes, Stops, Trips |

*(Clicking the role tabs on the `/login` page automatically fills these credentials for quick evaluation).*

---

## 7. Database Entity Relationship (3NF Schema)
- `users`: Core authentication, full name, phone, role (`student`, `driver`, `admin`).
- `student_profiles`: 1-to-1 extension with `users` (`usn`, `department`, `semester`, `default_pickup_stop_id`).
- `drivers`: 1-to-1 extension with `users` (`license_number`, `contact_number`, `experience_years`, `status`).
- `buses`: Fleet records (`bus_number`, `registration_number`, `total_seats`, `status`).
- `routes`: University routes R1–R8 (`route_code`, `route_name`, `start_point`, `destination`, `is_active`).
- `stops`: Master directory of pickup stops (`stop_name`, `landmark`, `latitude`, `longitude`).
- `route_stops`: Many-to-many junction (`route_id`, `stop_id`, `stop_order`, `scheduled_pickup_time`).
- `bus_trips`: Daily schedules (`trip_code`, `trip_name`, `trip_type`, `departure_time`, `arrival_time`, `operating_days`, `route_id`, `bus_id`, `driver_id`).

