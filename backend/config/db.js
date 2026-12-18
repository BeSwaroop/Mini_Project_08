import mysql from 'mysql2/promise';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { executeMockQuery, createMockConnection } from './mockDb.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

const poolConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: parseInt(process.env.DB_PORT || '3306', 10),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'kle_bus_booking',
  waitForConnections: true,
  connectionLimit: 25,
  queueLimit: 0,
  connectTimeout: 5000, // 5s timeout for reliable XAMPP / Cloud MySQL handshake
  enableKeepAlive: true,
  keepAliveInitialDelay: 0,
  ...(process.env.DB_SSL === 'true'
    ? {
        ssl: {
          rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true',
        },
      }
    : {}),
};

const pool = mysql.createPool(poolConfig);
const isProduction = process.env.NODE_ENV === 'production';
const isLocalDbHost =
  !process.env.DB_HOST ||
  ['127.0.0.1', 'localhost', '::1'].includes(process.env.DB_HOST.trim().toLowerCase());
const skipLocalProbeOnVercel = Boolean(process.env.VERCEL && isLocalDbHost);
const shouldFailClosedOnDbDown =
  isProduction && !isLocalDbHost && process.env.ALLOW_MOCK_DB !== 'true';
let isMySQLConnected = false;
let lastCheckTime = 0;
let initPromise = null;

// Test connectivity on initial load
export async function testConnection() {
  if (skipLocalProbeOnVercel) {
    isMySQLConnected = false;
    return false;
  }
  try {
    const connection = await pool.getConnection();
    console.log(`[DB SUCCESS] Connected to XAMPP MySQL (${poolConfig.host}:${poolConfig.port}/${poolConfig.database})`);
    isMySQLConnected = true;
    connection.release();
    return true;
  } catch (err) {
    console.warn(`[DB NOTICE] MySQL not running at ${poolConfig.host}:${poolConfig.port} (${err.code || err.message}).`);
    console.warn(`[DB NOTICE] In-memory database active. All portal operations and logins function seamlessly.`);
    isMySQLConnected = false;
    return false;
  }
}

// Auto-trigger test connection on module load
initPromise = testConnection().catch(() => {});

// Check if MySQL came online in the background (at most once every 30s)
async function probeMySQLIfOffline() {
  if (skipLocalProbeOnVercel) return;
  const now = Date.now();
  if (now - lastCheckTime < 3000) return;
  lastCheckTime = now;
  try {
    const conn = await pool.getConnection();
    isMySQLConnected = true;
    conn.release();
    console.log(`[DB SUCCESS] XAMPP MySQL is now connected!`);
  } catch (e) {
    isMySQLConnected = false;
  }
}

export function getDbStatus() {
  return {
    connected: isMySQLConnected,
    mode: isMySQLConnected ? 'xampp_mysql' : 'mock_fallback',
    host: poolConfig.host,
    port: poolConfig.port,
    database: poolConfig.database,
  };
}

// Hybrid DB object: Instant responses, no 10-second connection timeouts!
const db = {
  query: async (sql, params) => {
    if (initPromise) {
      await initPromise;
      initPromise = null;
    }
    if (isMySQLConnected) {
      try {
        return await pool.query(sql, params);
      } catch (err) {
        if (
          err.code === 'ECONNREFUSED' ||
          err.code === 'PROTOCOL_CONNECTION_LOST' ||
          err.code === 'ETIMEDOUT' ||
          err.code === 'ENOTFOUND'
        ) {
          isMySQLConnected = false;
          if (shouldFailClosedOnDbDown) {
            const dbErr = new Error('MySQL database service is temporarily unavailable.');
            dbErr.status = 503;
            throw dbErr;
          }
          console.warn(`[DB NOTICE] MySQL connection lost (${err.code}), falling back to in-memory.`);
          return executeMockQuery(sql, params);
        }
        throw err;
      }
    } else {
      await probeMySQLIfOffline();
      if (isMySQLConnected) {
        return await pool.query(sql, params);
      }
      if (shouldFailClosedOnDbDown) {
        const dbErr = new Error('MySQL database service is unavailable.');
        dbErr.status = 503;
        throw dbErr;
      }
      // Immediately serve from in-memory records when MySQL is unavailable or unconfigured
      return executeMockQuery(sql, params);
    }
  },
  getConnection: async () => {
    if (initPromise) {
      await initPromise;
      initPromise = null;
    }
    if (isMySQLConnected) {
      try {
        return await pool.getConnection();
      } catch (err) {
        isMySQLConnected = false;
        if (shouldFailClosedOnDbDown) {
          const dbErr = new Error('MySQL database service is unavailable.');
          dbErr.status = 503;
          throw dbErr;
        }
        console.warn(`[DB ERROR] Failed to acquire live MySQL connection, falling back to mock:`, err.message);
      }
    } else {
      await probeMySQLIfOffline();
      if (isMySQLConnected) {
        return await pool.getConnection();
      }
      if (shouldFailClosedOnDbDown) {
        const dbErr = new Error('MySQL database service is unavailable.');
        dbErr.status = 503;
        throw dbErr;
      }
    }
    return createMockConnection();
  },
  isLive: () => isMySQLConnected,
};

export default db;
