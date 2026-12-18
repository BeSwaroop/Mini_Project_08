/**
 * E1 OPERATING SYSTEMS ENGINE — IDEMPOTENCY
 * IdempotencyManager: Request Deduplication & At-Most-Once Execution Guard
 * KLE Technological University Bus Seat & Slot Booking System
 * 
 * OS Concepts Demonstrated:
 * - At-Most-Once Semantic Execution
 * - In-Flight Request Deduplication (Preventing Competing Duplicate Threads)
 * - Safe Retry Transparency
 */

import crypto from 'crypto';
import db from '../../../config/db.js';

export class IdempotencyManager {
  constructor() {
    this.inFlightRequests = new Map(); // key -> Promise
    this.deduplicatedCount = 0;
  }

  /**
   * Generates a deterministic hash from the request payload to verify that
   * repeated idempotency keys match the exact same parameters.
   */
  generateRequestHash(userId, payload) {
    const raw = `${userId}:${JSON.stringify(payload, Object.keys(payload).sort())}`;
    return crypto.createHash('sha256').update(raw).digest('hex');
  }

  /**
   * Checks whether a request has already been processed or is currently executing.
   * 
   * @param {string} idempotencyKey
   * @param {number} userId
   * @param {object} payload
   * @returns {Promise<{ isDuplicate: boolean, cachedResponse?: object, inFlight?: Promise<any> }>}
   */
  async checkIdempotency(idempotencyKey, userId, payload) {
    if (!idempotencyKey) {
      return { isDuplicate: false };
    }

    // 1. Check in-memory in-flight map for simultaneous rapid-fire requests
    if (this.inFlightRequests.has(idempotencyKey)) {
      this.deduplicatedCount++;
      return {
        isDuplicate: true,
        inFlight: this.inFlightRequests.get(idempotencyKey),
      };
    }

    // 2. Query idempotency_keys database table
    try {
      const [rows] = await db.query(
        'SELECT status, response_code, response_body, request_hash FROM idempotency_keys WHERE idempotency_key = ?',
        [idempotencyKey]
      );

      if (rows.length > 0) {
        const record = rows[0];
        this.deduplicatedCount++;

        let responseBody = record.response_body;
        if (typeof responseBody === 'string') {
          try {
            responseBody = JSON.parse(responseBody);
          } catch (e) {}
        }

        return {
          isDuplicate: true,
          cachedResponse: {
            statusCode: record.response_code || 200,
            body: responseBody,
            isIdempotentReplay: true,
          },
        };
      }
    } catch (err) {
      console.warn('[OS IDEMPOTENCY CHECK ERROR]', err.message);
    }

    return { isDuplicate: false };
  }

  /**
   * Registers a pending idempotency entry and attaches an in-flight promise.
   */
  async registerPending(idempotencyKey, userId, payload) {
    if (!idempotencyKey) return;

    const hash = this.generateRequestHash(userId, payload);
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours expiry

    try {
      await db.query(
        `INSERT IGNORE INTO idempotency_keys (idempotency_key, user_id, request_hash, status, expires_at)
         VALUES (?, ?, ?, 'pending', ?)`,
        [idempotencyKey, userId, hash, expiresAt]
      );
    } catch (err) {
      if (err.code !== 'ER_DUP_ENTRY' && err.code !== '23505') {
        console.warn('[OS IDEMPOTENCY INSERT NOTICE]', err.message);
      }
    }
  }

  /**
   * Associates an in-flight promise with an idempotency key so that concurrent requests
   * for the exact same key wait for the active execution to complete.
   */
  setInFlight(idempotencyKey, promise) {
    if (!idempotencyKey) return;
    this.inFlightRequests.set(idempotencyKey, promise);
    promise.finally(() => {
      this.inFlightRequests.delete(idempotencyKey);
    });
  }

  /**
   * Persists the completed result of an idempotent operation.
   */
  async recordSuccess(idempotencyKey, statusCode, responseBody) {
    if (!idempotencyKey) return;

    try {
      await db.query(
        `UPDATE idempotency_keys 
         SET status = 'completed', response_code = ?, response_body = ?
         WHERE idempotency_key = ?`,
        [statusCode, JSON.stringify(responseBody), idempotencyKey]
      );
    } catch (err) {
      console.warn('[OS IDEMPOTENCY RECORD ERROR]', err.message);
    }
  }

  getMetrics() {
    return {
      deduplicatedCount: this.deduplicatedCount,
      activeInFlightKeys: this.inFlightRequests.size,
    };
  }

  reset() {
    this.inFlightRequests.clear();
    this.deduplicatedCount = 0;
  }
}

export const idempotencyManager = new IdempotencyManager();
export default idempotencyManager;
