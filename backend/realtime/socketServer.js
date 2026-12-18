import { Server } from 'socket.io';
import jwt from 'jsonwebtoken';
import pool from '../config/db.js';

let ioInstance = null;

/**
 * Initializes Socket.IO on top of the HTTP server with JWT authentication
 * and strict role/driver room isolation.
 */
export function initSocketServer(httpServer) {
  const secret = process.env.JWT_SECRET || 'kle_tech_bus_booking_secret_key_sprint_1_2026';

  ioInstance = new Server(httpServer, {
    cors: {
      origin: '*',
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
    },
    transports: ['websocket', 'polling'],
  });

  ioInstance.use(async (socket, next) => {
    try {
      const token =
        socket.handshake.auth?.token ||
        (socket.handshake.headers?.authorization || '').replace(/^Bearer\s+/i, '') ||
        socket.handshake.query?.token;

      if (!token) {
        // Allow public anonymous spectators only on public availability channel
        socket.user = { id: null, role: 'guest' };
        socket.join('public:availability');
        return next();
      }

      const decoded = jwt.verify(token, secret);
      socket.user = decoded;
      socket.join(`user:${decoded.id}`);
      socket.join(`role:${decoded.role}`);
      socket.join('public:availability');

      if (decoded.role === 'driver') {
        const [rows] = await pool.query(
          'SELECT id, is_active FROM drivers WHERE user_id = ?',
          [decoded.id]
        );
        if (rows.length > 0 && rows[0].is_active) {
          socket.driverId = rows[0].id;
          socket.join(`driver:${rows[0].id}`);
        }
      }

      return next();
    } catch (err) {
      return next(new Error('Unauthorized WebSocket connection.'));
    }
  });

  ioInstance.on('connection', (socket) => {
    socket.emit('realtime:connected', {
      status: 'connected',
      role: socket.user?.role || 'guest',
      driverId: socket.driverId || null,
      timestamp: new Date().toISOString(),
    });
  });

  return ioInstance;
}

export function getIO() {
  return ioInstance;
}

/**
 * Emits availability & booking events ONLY after DB transactions commit.
 */
export async function emitBookingStateCommitted(eventType, payload = {}) {
  if (!ioInstance) return;

  const enriched = {
    event: eventType,
    timestamp: new Date().toISOString(),
    ...payload,
  };

  // Resolve assigned driver_id from bus_trips if not provided
  let driverId = payload.driver_id || payload.driverId || null;
  if (!driverId && payload.trip_id) {
    try {
      const [rows] = await pool.query('SELECT driver_id FROM bus_trips WHERE id = ?', [payload.trip_id]);
      driverId = rows[0]?.driver_id || null;
    } catch {}
  }

  ioInstance.to('public:availability').emit('availability:updated', enriched);
  ioInstance.to('role:student').emit('booking:updated', enriched);
  ioInstance.to('role:faculty').emit('booking:updated', enriched);
  ioInstance.to('role:admin').emit('admin:bookings-updated', enriched);

  if (payload.user_id) {
    ioInstance.to(`user:${payload.user_id}`).emit('user:booking-changed', enriched);
  }

  if (driverId) {
    ioInstance.to(`driver:${driverId}`).emit('driver:passengers-updated', enriched);
  }
}

export function emitWaitlistCommitted(eventType, payload = {}) {
  if (!ioInstance) return;
  const enriched = {
    event: eventType,
    timestamp: new Date().toISOString(),
    ...payload,
  };
  ioInstance.to('role:admin').emit('admin:waitlist-updated', enriched);
  if (payload.user_id) {
    ioInstance.to(`user:${payload.user_id}`).emit('user:waitlist-updated', enriched);
  }
}

export function emitDriverAssignmentCommitted(payload = {}) {
  if (!ioInstance) return;
  const enriched = {
    timestamp: new Date().toISOString(),
    ...payload,
  };
  ioInstance.to('role:admin').emit('admin:drivers-updated', enriched);
  if (payload.driver_id) {
    ioInstance.to(`driver:${payload.driver_id}`).emit('driver:assignment-updated', enriched);
  }
  if (Array.isArray(payload.affected_driver_ids)) {
    for (const did of payload.affected_driver_ids) {
      if (did) {
        ioInstance.to(`driver:${did}`).emit('driver:assignment-updated', enriched);
      }
    }
  }
}
