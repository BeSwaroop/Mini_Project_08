import http from 'http';
import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';

import db, { testConnection, getDbStatus } from './config/db.js';
import { initSocketServer } from './realtime/socketServer.js';
import authRoutes from './routes/authRoutes.js';
import busRoutes from './routes/busRoutes.js';
import routeRoutes from './routes/routeRoutes.js';
import stopRoutes from './routes/stopRoutes.js';
import tripRoutes from './routes/tripRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import waitlistRoutes from './routes/waitlistRoutes.js';
import graphRoutes from './routes/graphRoutes.js';
import dsaRoutes from './routes/dsaRoutes.js';
import osRoutes from './routes/osRoutes.js';
import driverRoutes from './routes/driverRoutes.js';
import studentRoutes from './routes/studentRoutes.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
dotenv.config({ path: path.join(__dirname, '.env') });

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

// Health Check (actively verifies live XAMPP MySQL connectivity)
app.get('/api/health', async (req, res) => {
  let dbConnected = getDbStatus().connected;
  if (!dbConnected) {
    dbConnected = await testConnection();
  } else {
    try {
      await db.query('SELECT 1');
    } catch {
      dbConnected = false;
    }
  }
  const dbStatus = getDbStatus();
  res.status(dbConnected ? 200 : 503).json({
    status: dbConnected ? 'online' : 'degraded',
    system: 'KLE Tech Campus Bus & Slot Booking System',
    campus: 'Dr. M. S. Sheshgiri Campus, Belagavi',
    database: dbStatus,
    timestamp: new Date().toISOString(),
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/buses', busRoutes);
app.use('/api/routes', routeRoutes);
app.use('/api/stops', stopRoutes);
app.use('/api/trips', tripRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/waitlists', waitlistRoutes);
app.use('/api/graph', graphRoutes);
app.use('/api/dsa', dsaRoutes);
app.use('/api/os', osRoutes);
app.use('/api/driver', driverRoutes);
app.use('/api/students', studentRoutes);

// 404 Handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `API endpoint ${req.method} ${req.originalUrl} not found.`,
  });
});

// Centralized Error Handling Middleware
app.use((err, req, res, next) => {
  console.error('Unhandled server error:', err);
  res.status(err.status || 500).json({
    success: false,
    message: err.message || 'Internal Server Error',
  });
});

function normalizeVercelUrl(req) {
  if (!req?.url) return;
  const qIndex = req.url.indexOf('?');
  if (qIndex === -1) return;
  const params = new URLSearchParams(req.url.slice(qIndex + 1));
  const origPath = params.get('__vercel_orig_path');
  if (!origPath) return;
  params.delete('__vercel_orig_path');
  const rest = params.toString();
  req.url = origPath + (rest ? `?${rest}` : '');
}

const httpServer = http.createServer(app);
initSocketServer(httpServer);
httpServer.prependListener('request', normalizeVercelUrl);
httpServer.prependListener('upgrade', normalizeVercelUrl);

// Start local HTTP server when running directly (Vercel Fluid Compute uses default export)
if (!process.env.VERCEL) {
  httpServer.listen(PORT, async () => {
    console.log(`\n======================================================`);
    console.log(`  KLE Technological University — Bus Booking API Server`);
    console.log(`  Dr. M. S. Sheshgiri Campus, Belagavi`);
    console.log(`======================================================`);
    console.log(`[API] Server + Socket.IO running on http://localhost:${PORT}`);
    await testConnection();
    console.log(`======================================================\n`);
  });
}

export default httpServer;
