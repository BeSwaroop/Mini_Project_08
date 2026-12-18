/**
 * E1 OPERATING SYSTEMS ENGINE — MONITORING
 * AllocationMonitor: Real-Time Concurrency Metrics & Event Logger
 * KLE Technological University Bus Seat & Slot Booking System
 * 
 * OS Concepts Demonstrated:
 * - Real-Time Process State Tracking
 * - Throughput & Contention Measurement
 * - Conflict & Race Condition Auditing
 */

export class AllocationMonitor {
  constructor() {
    this.totalRequests = 0;
    this.inFlightRequests = 0;
    this.peakConcurrency = 0;
    this.confirmedBookings = 0;
    this.waitlistedRequests = 0;
    this.rejectedRequests = 0;
    this.bookingConflictsDetected = 0;
    this.transactionRollbacks = 0;
    this.latencies = [];
    this.recentEvents = [];
    this.maxEvents = 100;
  }

  requestStarted() {
    this.totalRequests++;
    this.inFlightRequests++;
    if (this.inFlightRequests > this.peakConcurrency) {
      this.peakConcurrency = this.inFlightRequests;
    }
  }

  requestFinished(latencyMs = 0) {
    this.inFlightRequests = Math.max(0, this.inFlightRequests - 1);
    if (latencyMs > 0) {
      this.latencies.push(latencyMs);
      if (this.latencies.length > 500) {
        this.latencies.shift();
      }
    }
  }

  recordConfirmation(details = {}) {
    this.confirmedBookings++;
    this.logEvent({
      type: 'CONFIRMED',
      ...details,
      timestamp: new Date().toISOString(),
    });
  }

  recordWaitlisted(details = {}) {
    this.waitlistedRequests++;
    this.logEvent({
      type: 'WAITLISTED',
      ...details,
      timestamp: new Date().toISOString(),
    });
  }

  recordRejection(reason, details = {}) {
    this.rejectedRequests++;
    this.logEvent({
      type: 'REJECTED',
      reason,
      ...details,
      timestamp: new Date().toISOString(),
    });
  }

  recordConflict(scenario, details = {}) {
    this.bookingConflictsDetected++;
    this.logEvent({
      type: 'CONFLICT_PREVENTED',
      scenario,
      ...details,
      timestamp: new Date().toISOString(),
    });
  }

  recordRollback(reason, details = {}) {
    this.transactionRollbacks++;
    this.logEvent({
      type: 'ROLLBACK',
      reason,
      ...details,
      timestamp: new Date().toISOString(),
    });
  }

  logEvent(event) {
    this.recentEvents.unshift({
      id: Date.now() + Math.random().toString(36).substring(2, 6),
      ...event,
    });
    if (this.recentEvents.length > this.maxEvents) {
      this.recentEvents.pop();
    }
  }

  getMetrics() {
    const avgLatency = this.latencies.length > 0
      ? Number((this.latencies.reduce((a, b) => a + b, 0) / this.latencies.length).toFixed(2))
      : 0;

    const successRate = this.totalRequests > 0
      ? Number(((this.confirmedBookings / this.totalRequests) * 100).toFixed(1))
      : 0;

    return {
      totalRequests: this.totalRequests,
      inFlightRequests: this.inFlightRequests,
      peakConcurrency: this.peakConcurrency,
      confirmedBookings: this.confirmedBookings,
      waitlistedRequests: this.waitlistedRequests,
      rejectedRequests: this.rejectedRequests,
      bookingConflictsDetected: this.bookingConflictsDetected,
      transactionRollbacks: this.transactionRollbacks,
      allocationSuccessRate: successRate,
      averageLatencyMs: avgLatency,
      recentEvents: this.recentEvents.slice(0, 20),
    };
  }

  reset() {
    this.totalRequests = 0;
    this.inFlightRequests = 0;
    this.peakConcurrency = 0;
    this.confirmedBookings = 0;
    this.waitlistedRequests = 0;
    this.rejectedRequests = 0;
    this.bookingConflictsDetected = 0;
    this.transactionRollbacks = 0;
    this.latencies = [];
    this.recentEvents = [];
  }
}

export const allocationMonitor = new AllocationMonitor();
export default allocationMonitor;

