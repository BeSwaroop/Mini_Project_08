/**
 * E1 OPERATING SYSTEMS ENGINE — SYNCHRONIZATION
 * MutexManager: Keyed Asynchronous Mutual Exclusion Primitive
 * KLE Technological University Bus Seat & Slot Booking System
 * 
 * OS Concepts Demonstrated:
 * - Mutual Exclusion (Mutex)
 * - Critical Section Protection
 * - FIFO Lock Acquisition Queue (Starvation Prevention)
 * - Lock Timeout Protection (Deadlock Avoidance)
 */

class Mutex {
  constructor(key) {
    this.key = key;
    this.locked = false;
    this.waitQueue = [];
    this.lockHolder = null;
    this.acquiredAt = null;
    this.contentionCount = 0;
  }

  /**
   * Acquires the mutex lock. If currently held by another asynchronous operation,
   * enqueues a resolver in a FIFO queue and suspends until released or timed out.
   * 
   * @param {number} timeoutMs
   * @returns {Promise<() => void>} Release function
   */
  async acquire(timeoutMs = 8000) {
    if (!this.locked) {
      this.locked = true;
      this.acquiredAt = Date.now();
      return this._createReleaseFunction();
    }

    this.contentionCount++;

    return new Promise((resolve, reject) => {
      let timer = null;

      const waiter = () => {
        if (timer) clearTimeout(timer);
        this.locked = true;
        this.acquiredAt = Date.now();
        resolve(this._createReleaseFunction());
      };

      if (timeoutMs > 0) {
        timer = setTimeout(() => {
          const index = this.waitQueue.indexOf(waiter);
          if (index !== -1) {
            this.waitQueue.splice(index, 1);
            reject(new Error(`[OS MUTEX TIMEOUT] Lock acquisition timed out after ${timeoutMs}ms on key: ${this.key}`));
          }
        }, timeoutMs);
      }

      this.waitQueue.push(waiter);
    });
  }

  _createReleaseFunction() {
    let released = false;
    return () => {
      if (released) return;
      released = true;
      this._release();
    };
  }

  _release() {
    if (this.waitQueue.length > 0) {
      // Hand off lock directly to next waiting request in FIFO sequence
      const nextWaiter = this.waitQueue.shift();
      nextWaiter();
    } else {
      this.locked = false;
      this.acquiredAt = null;
    }
  }

  isLocked() {
    return this.locked;
  }

  getQueueLength() {
    return this.waitQueue.length;
  }
}

export class MutexManager {
  constructor() {
    this.mutexes = new Map();
    this.totalLocksAcquired = 0;
    this.totalContentionEvents = 0;
  }

  /**
   * Retrieves or initializes a mutex for a specific resource key.
   * e.g., 'TRIP_1_2026-11-25_female', 'STUDENT_5_2026-11-25_morning_pickup'
   */
  getMutex(key) {
    if (!this.mutexes.has(key)) {
      this.mutexes.set(key, new Mutex(key));
    }
    return this.mutexes.get(key);
  }

  /**
   * Executes an asynchronous task inside a mutually exclusive critical section.
   * Automatically acquires the lock before execution and guarantees release in a finally block.
   */
  async withLock(key, asyncTask, timeoutMs = 8000) {
    const mutex = this.getMutex(key);
    this.totalLocksAcquired++;
    const release = await mutex.acquire(timeoutMs);
    try {
      return await asyncTask();
    } finally {
      release();
      // Clean up idle mutexes to prevent memory leaks
      if (!mutex.isLocked() && mutex.getQueueLength() === 0) {
        this.mutexes.delete(key);
      }
    }
  }

  getActiveLocksCount() {
    let active = 0;
    for (const m of this.mutexes.values()) {
      if (m.isLocked()) active++;
    }
    return active;
  }

  getMetrics() {
    let activeLocks = 0;
    let waitingQueued = 0;
    let totalContention = this.totalContentionEvents;

    for (const m of this.mutexes.values()) {
      if (m.isLocked()) activeLocks++;
      waitingQueued += m.getQueueLength();
      totalContention += m.contentionCount;
    }

    return {
      activeLocks,
      waitingQueued,
      totalLocksAcquired: this.totalLocksAcquired,
      totalContention,
    };
  }

  reset() {
    this.mutexes.clear();
    this.totalLocksAcquired = 0;
    this.totalContentionEvents = 0;
  }
}

export const mutexManager = new MutexManager();
export default mutexManager;
