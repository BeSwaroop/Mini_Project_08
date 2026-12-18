/**
 * E1 — OPERATING SYSTEMS ENGINE
 * Central Module Facade
 * KLE Technological University Bus Seat & Slot Booking System
 * Dr. M. S. Sheshgiri Campus, Belagavi
 * 
 * Engine: Concurrent Slot Allocation Engine
 */

import { concurrentSlotAllocator, ConcurrentSlotAllocationEngine } from './allocation/concurrentSlotAllocator.js';
import { mutexManager, MutexManager } from './synchronization/mutexManager.js';
import { transactionManager, TransactionManager } from './transactions/transactionManager.js';
import { lockManager, LockManager, LOCK_HIERARCHY } from './locking/lockManager.js';
import { cancellationEngine, CancellationEngine } from './cancellation/cancellationEngine.js';
import { waitlistPromoter, WaitlistPromoter } from './promotion/waitlistPromoter.js';
import { idempotencyManager, IdempotencyManager } from './idempotency/idempotencyManager.js';
import { allocationMonitor, AllocationMonitor } from './monitoring/allocationMonitor.js';
import { runConcurrencyTests } from './tests/concurrencyTests.js';

export {
  concurrentSlotAllocator,
  ConcurrentSlotAllocationEngine,
  mutexManager,
  MutexManager,
  transactionManager,
  TransactionManager,
  lockManager,
  LockManager,
  LOCK_HIERARCHY,
  cancellationEngine,
  CancellationEngine,
  waitlistPromoter,
  WaitlistPromoter,
  idempotencyManager,
  IdempotencyManager,
  allocationMonitor,
  AllocationMonitor,
  runConcurrencyTests,
};

export default {
  concurrentSlotAllocator,
  mutexManager,
  transactionManager,
  lockManager,
  cancellationEngine,
  waitlistPromoter,
  idempotencyManager,
  allocationMonitor,
  runConcurrencyTests,
};

