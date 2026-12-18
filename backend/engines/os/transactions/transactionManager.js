/**
 * E1 OPERATING SYSTEMS ENGINE — TRANSACTIONS
 * TransactionManager: ACID Transaction Lifecycle & Rollback Orchestrator
 * KLE Technological University Bus Seat & Slot Booking System
 * 
 * OS Concepts Demonstrated:
 * - Atomic Operations (All-or-Nothing Execution)
 * - Critical Section Boundary Management
 * - Rollback Consistency (Restoring Pre-Transaction Invariants on Failure)
 */

import db from '../../../config/db.js';
import { lockManager } from '../locking/lockManager.js';

export class TransactionManager {
  constructor() {
    this.totalTransactions = 0;
    this.committedTransactions = 0;
    this.rolledBackTransactions = 0;
  }

  /**
   * Executes a database operation within an isolated transaction.
   * Guarantees atomic commit or full rollback upon error, with connection release in finally.
   * 
   * @param {(connection: any) => Promise<T>} transactionBody
   * @param {boolean} withDeadlockRetry
   * @returns {Promise<T>}
   */
  async runInTransaction(transactionBody, withDeadlockRetry = true) {
    const execute = async () => {
      this.totalTransactions++;
      const connection = await db.getConnection();

      try {
        await connection.beginTransaction();

        const result = await transactionBody(connection);

        await connection.commit();
        this.committedTransactions++;
        return result;
      } catch (error) {
        this.rolledBackTransactions++;
        try {
          await connection.rollback();
        } catch (rollbackErr) {
          console.error('[OS TRANSACTION ROLLBACK ERROR]', rollbackErr);
        }
        throw error;
      } finally {
        if (connection && typeof connection.release === 'function') {
          connection.release();
        }
      }
    };

    if (withDeadlockRetry) {
      return await lockManager.executeWithDeadlockRetry(execute);
    }
    return await execute();
  }

  getMetrics() {
    return {
      totalTransactions: this.totalTransactions,
      committedTransactions: this.committedTransactions,
      rolledBackTransactions: this.rolledBackTransactions,
      rollbackRate: this.totalTransactions > 0
        ? Number(((this.rolledBackTransactions / this.totalTransactions) * 100).toFixed(2))
        : 0,
    };
  }

  reset() {
    this.totalTransactions = 0;
    this.committedTransactions = 0;
    this.rolledBackTransactions = 0;
  }
}

export const transactionManager = new TransactionManager();
export default transactionManager;

