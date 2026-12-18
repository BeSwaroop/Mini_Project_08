import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, '../.env') });

const host = process.env.DB_HOST || 'localhost';
const port = parseInt(process.env.DB_PORT || '3306', 10);
const user = process.env.DB_USER || 'root';
const password = process.env.DB_PASSWORD || '';
const database = process.env.DB_NAME || 'kle_bus_booking';

async function setupDatabase() {
  console.log(`\n======================================================`);
  console.log(`  KLE Tech Bus Booking System — Database Setup (XAMPP)`);
  console.log(`======================================================`);
  console.log(`Connecting to MySQL at ${host}:${port} as ${user}...`);

  let connection;
  try {
    // 1. Initial connection without database to create it if needed
    connection = await mysql.createConnection({
      host,
      port,
      user,
      password,
      multipleStatements: true,
    });
    console.log(`[OK] Connected to XAMPP MySQL server successfully.`);

    // 2. Create database
    console.log(`[DB] Creating database '${database}' if not exists...`);
    await connection.query(`CREATE DATABASE IF NOT EXISTS \`${database}\` DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;`);
    await connection.query(`USE \`${database}\`;`);
    console.log(`[OK] Using database '${database}'.`);

    // 3. Run schema.sql
    const schemaPath = path.join(__dirname, 'schema.sql');
    if (fs.existsSync(schemaPath)) {
      console.log(`[SCHEMA] Executing schema.sql...`);
      const schemaSql = fs.readFileSync(schemaPath, 'utf8');
      await connection.query(schemaSql);
      console.log(`[OK] All tables (users, students, drivers, buses, routes, stops, route_stops, bus_trips) created.`);
    }

    // 4. Generate dynamic bcrypt hash for test users
    const salt = await bcrypt.genSalt(10);
    const passwordHash = await bcrypt.hash('password123', salt);

    // 5. Run seed.sql with fresh bcrypt hash
    const seedPath = path.join(__dirname, 'seed.sql');
    if (fs.existsSync(seedPath)) {
      console.log(`[SEED] Populating KLE Tech routes (R1-R8), stops, fleet, trips & users...`);
      let seedSql = fs.readFileSync(seedPath, 'utf8');
      // Replace hardcoded hash placeholder with valid generated bcrypt hash
      seedSql = seedSql.replaceAll('$2a$10$wS2aB8E6wKq5g.yQv5n31ex8YwB1p9Y5d5a.0PjC7V3j7hR8XQ4jO', passwordHash);
      await connection.query(seedSql);
      console.log(`[OK] KLE Tech initial seed data successfully loaded into MySQL.`);
    }

    console.log(`\n======================================================`);
    console.log(`  [SUCCESS] XAMPP MySQL Database is fully initialized!`);
    console.log(`======================================================\n`);
  } catch (err) {
    console.error(`\n[ERROR] Failed to set up database:`, err.message);
    if (err.code === 'ECONNREFUSED') {
      console.error(`\n--> [ATTENTION] MySQL connection refused on ${host}:${port}.`);
      console.error(`--> Please ensure XAMPP Control Panel is open and the 'MySQL' service is STARTED.`);
    }
    process.exit(1);
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

setupDatabase();

