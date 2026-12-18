/**
 * E1 OPERATING SYSTEMS ENGINE — LOCKING & DEADLOCK MANAGEMENT
 * LockManager: Lock Ordering Hierarchy & Bounded Deadlock Recovery
 * KLE Technological University Bus Seat & Slot Booking System
 * 
 * OS Concepts Demonstrated:
 * - Havender's Principle (Strict Partial Ordering of Resource Acquisition)
 * - Deadlock Prevention (Breaking Circular Wait Condition)
 * - Deadlock Recovery (Bounded Exponential Backoff with Jitter)
 */

import { mutexManager } from '../synchronization/mutexManager.js';

export const LOCK_HIERARCHY = {
  ORDER_1_STUDENT: 1,
  ORDER_2_TRIP_AVAILABILITY: 2,
  ORDER_3_WAITLIST: 3,
};

export class LockManager {
  constructor() {
    this.deadlockCount = 0;
    this.retriedCount = 0;
  }

  /**
   * Generates resource keys conforming to Havender's lock acquisition order.
   * By acquiring locks in strictly ascending numerical order (Student -> Trip -> Waitlist),
   * circular wait is mathematically impossible, eliminating Coffman's fourth deadlock condition.
   */
  getStudentLockKey(studentId, travelDate, journeyDirection) {
    return `ORDER1_STUDENT_${studentId}_${travelDate}_${journeyDirection}`;
  }

  getTripLockKey(tripId, travelDate) {
    return `ORDER2_TRIP_${tripId}_${travelDate}`;
  }

  getWaitlistLockKey(tripId, travelDate, category) {
    return `ORDER3_WAITLIST_${tripId}_${travelDate}_${category}`;
  }

  /**
   * Determines if a database error is a transient lock conflict or deadlock.
   */
  isDeadlockError(error) {
    if (!error) return false;
    const msg = (error.message || '').toLowerCase();
    const code = error.code || '';
    const errno = error.errno || 0;

    return (
      code === 'ER_LOCK_DEADLOCK' ||
      code === 'ER_LOCK_WAIT_TIMEOUT' ||
      errno === 1213 ||
      errno === 1205 ||
      msg.includes('deadlock') ||
      msg.includes('lock wait timeout')
    );
  }

  /**
   * Executes an operation with bounded retry when transient database deadlocks
   * or lock wait timeouts are encountered.
   * 
   * @param {() => Promise<T>} operation
   * @param {number} maxRetries (Default 3)
   * @param {number} baseDelayMs (Default 50ms)
   * @returns {Promise<T>}
   */
  async executeWithDeadlockRetry(operation, maxRetries = 3, baseDelayMs = 50) {
    let attempt = 0;

    while (attempt <= maxRetries) {
      try {
        return await operation();
      } catch (err) {
        if (this.isDeadlockError(err) && attempt < maxRetries) {
          attempt++;
          this.deadlockCount++;
          this.retriedCount++;

          // Exponential backoff with random jitter: delay = base * 2^attempt + random(0, 30ms)
          const delay = Math.round(baseDelayMs * Math.pow(2, attempt) + Math.random() * 30);
          console.warn(`[OS DEADLOCK DETECTED] Attempt ${attempt}/${maxRetries}. Backing off for ${delay}ms before retry...`);
          await new Promise((resolve) => setTimeout(resolve, delay));
        } else {
          throw err;
        }
      }
    }
  }

  getMetrics() {
    return {
      deadlockCount: this.deadlockCount,
      retriedCount: this.retriedCount,
    };
  }

  reset() {
    this.deadlockCount = 0;
    this.retriedCount = 0;
  }
}

export const lockManager = new LockManager();
export default lockManager;

