import mysql from 'mysql2/promise';
import pg from 'pg';
import { attachDatabasePool } from '@vercel/functions';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import { executeMockQuery, createMockConnection } from './mockDb.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '../.env') });

// Keep PostgreSQL DATE columns (OID 1082) as 'YYYY-MM-DD' strings without timezone drift
pg.types.setTypeParser(1082, (val) => val);

function resolvePostgresConnectionString() {
  const direct =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.SUPABASE_DB_URL ||
    process.env.POSTGRES_PRISMA_URL ||
    '';
  if (direct.trim()) return direct.trim();

  if (
    process.env.DB_CLIENT === 'postgres' ||
    (process.env.DB_HOST && process.env.DB_HOST.includes('supabase'))
  ) {
    const user = encodeURIComponent(process.env.DB_USER || 'postgres');
    const pass = encodeURIComponent(process.env.DB_PASSWORD || '');
    const host = process.env.DB_HOST;
    const port = process.env.DB_PORT || '5432';
    const dbName = process.env.DB_NAME || 'postgres';
    return `postgresql://${user}:${pass}@${host}:${port}/${dbName}`;
  }

  return '';
}

const pgConnectionString = resolvePostgresConnectionString();
const usePostgres = Boolean(pgConnectionString);

const poolConfig = {
  host: process.env.DB_HOST || '127.0.0.1',
  port: parseInt(process.env.DB_PORT || '3306', 10),
  user: process.env.DB_USER || 'root',
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME || 'kle_bus_booking',
  waitForConnections: true,
  connectionLimit: 25,
  queueLimit: 0,
  connectTimeout: 5000,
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

let mysqlPool = null;
let pgPool = null;

if (usePostgres) {
  pgPool = new pg.Pool({
    connectionString: pgConnectionString,
    max: 10,
    connectionTimeoutMillis: 8000,
    idleTimeoutMillis: 20000,
    ssl:
      process.env.DB_SSL === 'false'
        ? false
        : {
            rejectUnauthorized: process.env.DB_SSL_REJECT_UNAUTHORIZED === 'true',
          },
  });
  if (process.env.VERCEL) {
    attachDatabasePool(pgPool);
  }
} else {
  mysqlPool = mysql.createPool(poolConfig);
}

const isProduction = process.env.NODE_ENV === 'production';
const isLocalDbHost =
  !usePostgres &&
  (!process.env.DB_HOST ||
    ['127.0.0.1', 'localhost', '::1'].includes(process.env.DB_HOST.trim().toLowerCase()));
const skipLocalProbeOnVercel = Boolean(process.env.VERCEL && isLocalDbHost);
const shouldFailClosedOnDbDown =
  isProduction && (!isLocalDbHost || usePostgres) && process.env.ALLOW_MOCK_DB !== 'true';

let isDbConnected = false;
let lastCheckTime = 0;
let initPromise = null;

function convertPlaceholdersAndArrays(sql, params = []) {
  const expandedParams = [];
  let paramIdx = 0;
  let out = '';
  let inSingleQuote = false;

  for (let i = 0; i < sql.length; i++) {
    const ch = sql[i];
    if (ch === "'" && sql[i - 1] !== '\\') {
      inSingleQuote = !inSingleQuote;
      out += ch;
      continue;
    }
    if (!inSingleQuote && ch === '?') {
      const val = params[paramIdx++];
      if (Array.isArray(val)) {
        if (val.length === 0) {
          out += 'NULL';
        } else {
          const placeholders = val.map((item) => {
            expandedParams.push(item);
            return `$${expandedParams.length}`;
          });
          out += placeholders.join(', ');
        }
      } else {
        expandedParams.push(val);
        out += `$${expandedParams.length}`;
      }
      continue;
    }
    out += ch;
  }

  return { text: out, values: expandedParams };
}

function translateMySqlToPostgres(sql, params = []) {
  let q = sql.trim();

  // Fix parameter type inference on `(? IS NOT NULL AND ...)`
  q = q.replace(/\?\s+IS\s+NOT\s+NULL/gi, 'CAST(? AS INTEGER) IS NOT NULL');

  // Case-insensitive LIKE matching (consistent with MySQL utf8mb4_unicode_ci)
  q = q.replace(/\bNOT\s+LIKE\b/gi, 'NOT ILIKE').replace(/(?<!NOT\s)\bLIKE\b/gi, 'ILIKE');

  // DATE_FORMAT(col, '%Y-%m-%d') -> TO_CHAR(col, 'YYYY-MM-DD')
  q = q.replace(/DATE_FORMAT\s*\(\s*([^,]+?)\s*,\s*'%Y-%m-%d'\s*\)/gi, "TO_CHAR($1, 'YYYY-MM-DD')");

  // GROUP_CONCAT(... SEPARATOR ', ') -> STRING_AGG(..., ', ')
  q = q.replace(
    /GROUP_CONCAT\s*\(\s*([\s\S]*?)\s+SEPARATOR\s+('[^']*')\s*\)/gi,
    'STRING_AGG($1, $2)'
  );

  // INSERT IGNORE INTO -> INSERT INTO ... ON CONFLICT DO NOTHING
  let appendConflictNothing = false;
  if (/^\s*INSERT\s+IGNORE\s+INTO\b/i.test(q)) {
    q = q.replace(/^\s*INSERT\s+IGNORE\s+INTO\b/i, 'INSERT INTO');
    appendConflictNothing = true;
  }

  // ON DUPLICATE KEY UPDATE for specific tables
  if (/ON\s+DUPLICATE\s+KEY\s+UPDATE/i.test(q)) {
    if (/INSERT\s+INTO\s+route_stops\b/i.test(q)) {
      q = q.replace(
        /ON\s+DUPLICATE\s+KEY\s+UPDATE[\s\S]*$/i,
        'ON CONFLICT (route_id, stop_id) DO UPDATE SET stop_order = EXCLUDED.stop_order, scheduled_pickup_time = EXCLUDED.scheduled_pickup_time'
      );
    } else if (/INSERT\s+INTO\s+stop_boarding_logs\b/i.test(q)) {
      q = q.replace(
        /ON\s+DUPLICATE\s+KEY\s+UPDATE[\s\S]*$/i,
        "ON CONFLICT (trip_id, travel_date, stop_id) DO UPDATE SET boarding_status = 'completed', actual_boarding_count = EXCLUDED.actual_boarding_count, completed_at = CURRENT_TIMESTAMP"
      );
    } else if (/INSERT\s+INTO\s+transport_policies\b/i.test(q)) {
      q = q.replace(
        /ON\s+DUPLICATE\s+KEY\s+UPDATE[\s\S]*$/i,
        'ON CONFLICT (policy_key) DO UPDATE SET description = EXCLUDED.description'
      );
    }
  }

  // PostgreSQL forbids FOR UPDATE on the nullable side of a LEFT JOIN
  if (/\bLEFT\s+JOIN\b/i.test(q) && /\bFOR\s+UPDATE\b/i.test(q)) {
    const mainAliasMatch = q.match(/\bFROM\s+\w+\s+(?:AS\s+)?(\w+)\b/i);
    if (mainAliasMatch && !/\bFOR\s+UPDATE\s+OF\b/i.test(q)) {
      q = q.replace(/\bFOR\s+UPDATE\b/i, `FOR UPDATE OF ${mainAliasMatch[1]}`);
    }
  }

  const isInsert = /^\s*INSERT\s+INTO\b/i.test(q);
  const isWrite = /^\s*(INSERT|UPDATE|DELETE)\b/i.test(q);

  if (appendConflictNothing && !/\bON\s+CONFLICT\b/i.test(q)) {
    q = `${q} ON CONFLICT DO NOTHING`;
  }

  if (isInsert && !/\bRETURNING\b/i.test(q)) {
    q = `${q} RETURNING id`;
  }

  const { text, values } = convertPlaceholdersAndArrays(q, params);
  return { text, values, isWrite };
}

async function runPgQuery(runner, sql, params = []) {
  const { text, values, isWrite } = translateMySqlToPostgres(sql, params);
  const res = await runner.query(text, values);
  if (isWrite) {
    return [
      {
        insertId: res.rows?.[0]?.id ?? null,
        affectedRows: res.rowCount ?? 0,
        rows: res.rows || [],
      },
      res.fields,
    ];
  }
  return [res.rows, res.fields];
}

// Test connectivity on initial load
export async function testConnection() {
  if (skipLocalProbeOnVercel) {
    isDbConnected = false;
    return false;
  }
  try {
    if (usePostgres) {
      await pgPool.query('SELECT 1');
      console.log('[DB SUCCESS] Connected to Supabase PostgreSQL');
    } else {
      const connection = await mysqlPool.getConnection();
      console.log(`[DB SUCCESS] Connected to MySQL (${poolConfig.host}:${poolConfig.port}/${poolConfig.database})`);
      connection.release();
    }
    isDbConnected = true;
    return true;
  } catch (err) {
    console.warn(`[DB NOTICE] Database not reachable (${err.code || err.message}).`);
    if (!shouldFailClosedOnDbDown) {
      console.warn('[DB NOTICE] In-memory database active. All portal operations and logins function seamlessly.');
    }
    isDbConnected = false;
    return false;
  }
}

initPromise = testConnection().catch(() => {});

async function probeDbIfOffline() {
  if (skipLocalProbeOnVercel) return;
  const now = Date.now();
  if (now - lastCheckTime < 3000) return;
  lastCheckTime = now;
  try {
    if (usePostgres) {
      await pgPool.query('SELECT 1');
    } else {
      const conn = await mysqlPool.getConnection();
      conn.release();
    }
    isDbConnected = true;
    console.log(`[DB SUCCESS] ${usePostgres ? 'Supabase PostgreSQL' : 'MySQL'} is now connected!`);
  } catch {
    isDbConnected = false;
  }
}

export function getDbStatus() {
  let host = poolConfig.host;
  let port = poolConfig.port;
  let database = poolConfig.database;

  if (usePostgres) {
    try {
      const parsed = new URL(pgConnectionString);
      host = parsed.hostname;
      port = Number(parsed.port || 5432);
      database = parsed.pathname.replace(/^\//, '') || 'postgres';
    } catch {}
  }

  return {
    connected: isDbConnected,
    mode: isDbConnected ? (usePostgres ? 'supabase_postgres' : 'xampp_mysql') : 'mock_fallback',
    host,
    port,
    database,
  };
}

async function executeLiveQuery(sql, params) {
  if (usePostgres) {
    return runPgQuery(pgPool, sql, params);
  }
  return mysqlPool.query(sql, params);
}

async function acquireLiveConnection() {
  if (usePostgres) {
    const client = await pgPool.connect();
    return {
      beginTransaction: async () => client.query('BEGIN'),
      commit: async () => client.query('COMMIT'),
      rollback: async () => client.query('ROLLBACK'),
      query: async (sql, params) => runPgQuery(client, sql, params),
      release: () => client.release(),
    };
  }
  return mysqlPool.getConnection();
}

const TRANSIENT_CONN_CODES = new Set([
  'ECONNREFUSED',
  'PROTOCOL_CONNECTION_LOST',
  'ETIMEDOUT',
  'ENOTFOUND',
  'ECONNRESET',
  '57P01',
]);

const db = {
  query: async (sql, params) => {
    if (initPromise) {
      await initPromise;
      initPromise = null;
    }
    if (isDbConnected) {
      try {
        return await executeLiveQuery(sql, params);
      } catch (err) {
        if (TRANSIENT_CONN_CODES.has(err.code)) {
          isDbConnected = false;
          if (shouldFailClosedOnDbDown) {
            const dbErr = new Error('Database service is temporarily unavailable.');
            dbErr.status = 503;
            throw dbErr;
          }
          console.warn(`[DB NOTICE] Database connection lost (${err.code}), falling back to in-memory.`);
          return executeMockQuery(sql, params);
        }
        throw err;
      }
    } else {
      await probeDbIfOffline();
      if (isDbConnected) {
        return await executeLiveQuery(sql, params);
      }
      if (shouldFailClosedOnDbDown) {
        const dbErr = new Error('Database service is unavailable.');
        dbErr.status = 503;
        throw dbErr;
      }
      return executeMockQuery(sql, params);
    }
  },
  getConnection: async () => {
    if (initPromise) {
      await initPromise;
      initPromise = null;
    }
    if (isDbConnected) {
      try {
        return await acquireLiveConnection();
      } catch (err) {
        isDbConnected = false;
        if (shouldFailClosedOnDbDown) {
          const dbErr = new Error('Database service is unavailable.');
          dbErr.status = 503;
          throw dbErr;
        }
        console.warn('[DB ERROR] Failed to acquire live connection, falling back to mock:', err.message);
      }
    } else {
      await probeDbIfOffline();
      if (isDbConnected) {
        return await acquireLiveConnection();
      }
      if (shouldFailClosedOnDbDown) {
        const dbErr = new Error('Database service is unavailable.');
        dbErr.status = 503;
        throw dbErr;
      }
    }
    return createMockConnection();
  },
  isLive: () => isDbConnected,
};

export default db;
