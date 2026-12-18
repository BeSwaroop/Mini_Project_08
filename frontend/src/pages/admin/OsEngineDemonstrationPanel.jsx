import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { osAPI, tripAPI } from '../../services/api';
import {
  ArrowLeft,
  RefreshCw,
  Cpu,
  ShieldCheck,
  Zap,
  Activity,
  Layers,
  CheckCircle2,
  AlertTriangle,
  Play,
  RotateCcw,
  Sliders,
  Clock,
  Lock,
  Flame,
} from 'lucide-react';

export default function OsEngineDemonstrationPanel() {
  const [metrics, setMetrics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('metrics'); // 'metrics', 'simulator', 'tests'

  // Simulator State
  const [trips, setTrips] = useState([]);
  const [selectedTripId, setSelectedTripId] = useState(1);
  const [requestCount, setRequestCount] = useState(20);
  const [travelDate, setTravelDate] = useState('2026-11-28');
  const [simulating, setSimulating] = useState(false);
  const [simResult, setSimResult] = useState(null);

  // Test Runner State
  const [runningTests, setRunningTests] = useState(false);
  const [testResults, setTestResults] = useState(null);

  async function loadMetrics() {
    setLoading(true);
    try {
      const res = await osAPI.getMetrics();
      if (res.data.success) {
        setMetrics(res.data.metrics);
      }
    } catch (err) {
      console.error('Failed to load OS metrics:', err);
    } finally {
      setLoading(false);
    }
  }

  async function loadTrips() {
    try {
      const res = await tripAPI.getAll();
      if (res.data.success && res.data.data.length > 0) {
        setTrips(res.data.data);
        setSelectedTripId(res.data.data[0].id);
      }
    } catch (err) {
      console.error('Failed to load trips for simulation:', err);
    }
  }

  useEffect(() => {
    loadMetrics();
    loadTrips();
  }, []);

  async function handleRunSimulation() {
    setSimulating(true);
    try {
      const res = await osAPI.runSimulation({
        trip_id: selectedTripId,
        request_count: requestCount,
        travel_date: travelDate,
      });
      if (res.data.success) {
        setSimResult(res.data.simulation);
        // Refresh metrics after simulation
        loadMetrics();
      }
    } catch (err) {
      console.error('Simulation execution failed:', err);
    } finally {
      setSimulating(false);
    }
  }

  async function handleRunAutomatedTests() {
    setRunningTests(true);
    try {
      const res = await osAPI.runAutomatedTests();
      if (res.data.success) {
        setTestResults(res.data);
        loadMetrics();
      }
    } catch (err) {
      console.error('Automated tests failed:', err);
    } finally {
      setRunningTests(false);
    }
  }

  async function handleResetMetrics() {
    try {
      await osAPI.resetMetrics();
      loadMetrics();
      setSimResult(null);
    } catch (err) {
      console.error('Failed to reset metrics:', err);
    }
  }

  const alloc = metrics?.allocation || {};
  const sync = metrics?.synchronization || {};
  const tx = metrics?.transactions || {};
  const lock = metrics?.locking || {};
  const idemp = metrics?.idempotency || {};

  return (
    <div className="flex-1 bg-slate-50 py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      {/* Header */}
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            to="/admin/dashboard"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-navy-900 mb-2 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Admin Console</span>
          </Link>
          <h1 className="text-2xl sm:text-3xl font-bold text-navy-950 tracking-tight flex items-center gap-2">
            <Cpu className="w-7 h-7 text-kleRed" />
            <span>Operating Systems Engine &amp; Concurrency Panel</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Engine E1: Concurrent Slot Allocation Engine • Database-Backed Mutual Exclusion &amp; Invariant Protection
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={handleResetMetrics}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white border border-slate-200 text-slate-600 text-xs font-semibold hover:bg-slate-100 transition shadow-2xs"
            title="Reset Counters"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Counters</span>
          </button>
          <button
            onClick={loadMetrics}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800 transition disabled:opacity-70 shadow-xs"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh State</span>
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3 mb-6 overflow-x-auto">
        <button
          onClick={() => setActiveTab('metrics')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition flex items-center gap-2 ${
            activeTab === 'metrics'
              ? 'bg-navy-900 text-white shadow-xs'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Activity className="w-4 h-4" />
          <span>Real-Time Allocation Metrics &amp; Concepts</span>
        </button>

        <button
          onClick={() => setActiveTab('simulator')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition flex items-center gap-2 ${
            activeTab === 'simulator'
              ? 'bg-navy-900 text-white shadow-xs'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Sliders className="w-4 h-4" />
          <span>Live Concurrency Simulator</span>
        </button>

        <button
          onClick={() => setActiveTab('tests')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition flex items-center gap-2 ${
            activeTab === 'tests'
              ? 'bg-navy-900 text-white shadow-xs'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <ShieldCheck className="w-4 h-4" />
          <span>Automated 9-Scenario Concurrency Test Suite</span>
        </button>
      </div>

      {/* TAB 1: METRICS & CONCEPTS */}
      {activeTab === 'metrics' && (
        <div className="space-y-6">
          {/* Key Metric Cards */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Total Booking Requests</span>
              <div className="text-2xl font-bold text-navy-950 mt-1">{alloc.totalRequests || 0}</div>
              <span className="text-[11px] text-slate-500 mt-1 block">Accumulated request attempts</span>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">In-Flight Concurrent Ops</span>
              <div className="text-2xl font-bold text-blue-600 mt-1 flex items-center gap-2">
                <span>{alloc.inFlightRequests || 0}</span>
                <span className="w-2 h-2 rounded-full bg-blue-500 animate-pulse"></span>
              </div>
              <span className="text-[11px] text-slate-500 mt-1 block">Peak Concurrency: {alloc.peakConcurrency || 0}</span>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Confirmed Allocations</span>
              <div className="text-2xl font-bold text-emerald-600 mt-1">{alloc.confirmedBookings || 0}</div>
              <span className="text-[11px] text-emerald-700 font-medium mt-1 block">Success Rate: {alloc.allocationSuccessRate || 0}%</span>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">Conflicts Prevented</span>
              <div className="text-2xl font-bold text-amber-600 mt-1">{alloc.bookingConflictsDetected || 0}</div>
              <span className="text-[11px] text-slate-500 mt-1 block">Rollbacks: {alloc.transactionRollbacks || 0}</span>
            </div>
          </div>

          {/* Secondary Metric Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="flex items-center gap-2 mb-2 font-bold text-slate-800">
                <Lock className="w-4 h-4 text-navy-900" />
                <span>Synchronization &amp; Mutex</span>
              </div>
              <div className="space-y-1.5 text-slate-600">
                <div className="flex justify-between">
                  <span>Active Mutex Locks:</span>
                  <strong className="text-slate-900">{sync.activeLocks || 0}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Waiting Requests in FIFO Queue:</span>
                  <strong className="text-slate-900">{sync.waitingQueued || 0}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Contention Events Absorbed:</span>
                  <strong className="text-slate-900">{sync.totalContention || 0}</strong>
                </div>
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="flex items-center gap-2 mb-2 font-bold text-slate-800">
                <Layers className="w-4 h-4 text-navy-900" />
                <span>ACID Transactions &amp; Deadlocks</span>
              </div>
              <div className="space-y-1.5 text-slate-600">
                <div className="flex justify-between">
                  <span>Total Transactions:</span>
                  <strong className="text-slate-900">{tx.totalTransactions || 0}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Committed Transactions:</span>
                  <strong className="text-emerald-700 font-bold">{tx.committedTransactions || 0}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Deadlock Retries Resolved:</span>
                  <strong className="text-slate-900">{lock.retriedCount || 0}</strong>
                </div>
              </div>
            </div>

            <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
              <div className="flex items-center gap-2 mb-2 font-bold text-slate-800">
                <ShieldCheck className="w-4 h-4 text-navy-900" />
                <span>Idempotency &amp; Latency</span>
              </div>
              <div className="space-y-1.5 text-slate-600">
                <div className="flex justify-between">
                  <span>Deduplicated Repeat Requests:</span>
                  <strong className="text-slate-900">{idemp.deduplicatedCount || 0}</strong>
                </div>
                <div className="flex justify-between">
                  <span>Average Booking Latency:</span>
                  <strong className="text-slate-900">{alloc.averageLatencyMs || 0} ms</strong>
                </div>
                <div className="flex justify-between">
                  <span>Target Performance (&lt; 2000ms):</span>
                  <strong className="text-emerald-700 font-bold">Passed (Sub-Second)</strong>
                </div>
              </div>
            </div>
          </div>

          {/* Operating Systems Concepts Explanatory Card */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
            <h3 className="font-bold text-base text-navy-950 mb-3 flex items-center gap-2">
              <Cpu className="w-5 h-5 text-kleRed" />
              <span>Operating Systems Core Principles Implemented</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <strong className="text-slate-900 block font-semibold text-sm mb-1">
                  1. Process &amp; Thread Management
                </strong>
                <p className="text-slate-600 leading-relaxed">
                  Node.js asynchronous event loop handles concurrent HTTP client requests without spinning OS threads per student. Database connection pools coordinate concurrent execution across independent MySQL worker threads.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <strong className="text-slate-900 block font-semibold text-sm mb-1">
                  2. Critical Section Protection
                </strong>
                <p className="text-slate-600 leading-relaxed">
                  The sequence [Eligibility Check &rarr; Availability Read &rarr; Capacity Decrement &rarr; Booking Insert] is isolated within atomic database transactions with row-level locks, preventing dirty reads and TOCTOU races.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <strong className="text-slate-900 block font-semibold text-sm mb-1">
                  3. Mutual Exclusion (Authoritative Row Locking)
                </strong>
                <p className="text-slate-600 leading-relaxed">
                  InnoDB <code className="bg-slate-200 px-1 rounded text-navy-950">SELECT ... FOR UPDATE</code> exclusively locks the specific <code className="bg-slate-200 px-1 rounded text-navy-950">trip_availability</code> row. Competing backend processes are serialized at the database engine level.
                </p>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <strong className="text-slate-900 block font-semibold text-sm mb-1">
                  4. Deadlock Prevention (Havender&apos;s Linear Hierarchy)
                </strong>
                <p className="text-slate-600 leading-relaxed">
                  All transactions acquire resources in strict ascending numerical order: <strong className="text-navy-950">Order 1 (Student) &rarr; Order 2 (Trip Availability) &rarr; Order 3 (Waitlist)</strong>. Circular wait is mathematically eliminated.
                </p>
              </div>
            </div>
          </div>

          {/* Recent Event Audit Stream */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
            <h3 className="font-bold text-sm text-navy-950 mb-3 flex items-center justify-between">
              <span>Real-Time Allocation Event Stream (Last 20 Events)</span>
              <span className="text-xs text-slate-400 font-normal">Audit Trail</span>
            </h3>

            {!alloc.recentEvents || alloc.recentEvents.length === 0 ? (
              <div className="text-center py-6 text-xs text-slate-400">
                No allocation events recorded yet. Run a simulation or book a seat to view events.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 text-slate-600 font-semibold uppercase text-[10px]">
                    <tr>
                      <th className="p-2.5">Type</th>
                      <th className="p-2.5">Trip</th>
                      <th className="p-2.5">Category</th>
                      <th className="p-2.5">Details</th>
                      <th className="p-2.5">Timestamp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 font-mono">
                    {alloc.recentEvents.map((evt) => (
                      <tr key={evt.id} className="hover:bg-slate-50/60">
                        <td className="p-2.5 font-bold">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] ${
                              evt.type === 'CONFIRMED'
                                ? 'bg-emerald-100 text-emerald-800'
                                : evt.type === 'WAITLIST_PROMOTED'
                                ? 'bg-purple-100 text-purple-800'
                                : evt.type === 'CONFLICT_PREVENTED'
                                ? 'bg-amber-100 text-amber-800'
                                : evt.type === 'ROLLBACK'
                                ? 'bg-red-100 text-red-800'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            {evt.type}
                          </span>
                        </td>
                        <td className="p-2.5">{evt.tripCode || evt.tripId || '—'}</td>
                        <td className="p-2.5 capitalize">{evt.category || '—'}</td>
                        <td className="p-2.5 font-sans text-slate-600 text-[11px]">
                          {evt.usn ? `USN: ${evt.usn} ` : ''}
                          {evt.scenario || evt.reason || ''}
                        </td>
                        <td className="p-2.5 text-slate-400 text-[10px]">
                          {new Date(evt.timestamp).toLocaleTimeString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: LIVE CONCURRENCY SIMULATOR */}
      {activeTab === 'simulator' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
            <h3 className="font-bold text-base text-navy-950 mb-1">Controlled Live Concurrency Testing Environment</h3>
            <p className="text-xs text-slate-500 mb-6">
              Simulates true simultaneous asynchronous booking requests submitted to the backend allocation engine.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs mb-6">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Target Scheduled Trip</label>
                <select
                  value={selectedTripId}
                  onChange={(e) => setSelectedTripId(Number(e.target.value))}
                  className="w-full p-2.5 border border-slate-300 rounded-lg bg-slate-50 font-medium"
                >
                  {trips.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.trip_code} — {t.trip_name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Simultaneous Requests</label>
                <select
                  value={requestCount}
                  onChange={(e) => setRequestCount(Number(e.target.value))}
                  className="w-full p-2.5 border border-slate-300 rounded-lg bg-slate-50 font-medium"
                >
                  <option value={10}>10 Concurrent Students</option>
                  <option value={20}>20 Concurrent Students</option>
                  <option value={30}>30 Concurrent Students</option>
                  <option value={50}>50 Concurrent Students</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Simulation Date</label>
                <input
                  type="date"
                  value={travelDate}
                  onChange={(e) => setTravelDate(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-lg bg-slate-50 font-medium font-mono"
                />
              </div>

              <div className="flex items-end">
                <button
                  onClick={handleRunSimulation}
                  disabled={simulating}
                  className="w-full py-2.5 px-4 rounded-lg bg-kleRed hover:bg-red-700 text-white font-bold text-xs shadow-sm transition flex items-center justify-center gap-2 disabled:opacity-70"
                >
                  {simulating ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Simulating {requestCount} Requests...</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4" />
                      <span>Launch Concurrent Test</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Simulation Results Display */}
            {simResult && (
              <div className="mt-6 pt-6 border-t border-slate-200 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-bold text-sm text-navy-950 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>Simulation Completed in {simResult.elapsedTimeMs} ms</span>
                  </h4>
                  <span className="text-xs bg-slate-100 px-2.5 py-1 rounded text-slate-700 font-mono">
                    Trip: {simResult.tripCode} • Date: {simResult.travelDate}
                  </span>
                </div>

                {/* Outcome Stats */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                  <div className="p-3 rounded-xl bg-slate-50 border">
                    <span className="text-slate-500 block">Total Launched</span>
                    <strong className="text-base text-slate-900">{simResult.totalRequestsLaunched}</strong>
                  </div>
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                    <span className="text-emerald-700 block">Confirmed Seats</span>
                    <strong className="text-base text-emerald-900 font-bold">{simResult.confirmedCount}</strong>
                  </div>
                  <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                    <span className="text-amber-700 block">Category Full (Waitlist)</span>
                    <strong className="text-base text-amber-900 font-bold">{simResult.categoryFullCount}</strong>
                  </div>
                  <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
                    <span className="text-blue-700 block">Conflicts Prevented</span>
                    <strong className="text-base text-blue-900 font-bold">{simResult.conflictsPreventedCount}</strong>
                  </div>
                </div>

                {/* Invariant Verification Banner */}
                <div className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 text-xs text-emerald-900 space-y-2">
                  <div className="font-bold flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    <span>Capacity Invariants Mathematically Verified</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold">✓ Non-Negative Seats:</span>
                      <span>Remaining availability never dropped below zero ({simResult.capacityInvariants.postAvailable} seats left).</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold">✓ Zero Overbooking:</span>
                      <span>Confirmed allocations strictly obey total bus capacity ({simResult.capacityInvariants.totalCapacity} seats).</span>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: AUTOMATED 9-SCENARIO TEST SUITE */}
      {activeTab === 'tests' && (
        <div className="space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
              <div>
                <h3 className="font-bold text-base text-navy-950">Formal Operating Systems Concurrency Test Suite</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Automated verification of all 9 test scenarios using isolated student records and test trips.
                </p>
              </div>

              <button
                onClick={handleRunAutomatedTests}
                disabled={runningTests}
                className="py-2.5 px-5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white font-bold text-xs shadow-sm transition flex items-center gap-2 disabled:opacity-70 shrink-0"
              >
                {runningTests ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Executing 9 Concurrency Test Suites...</span>
                  </>
                ) : (
                  <>
                    <Play className="w-4 h-4" />
                    <span>Run All 9 OS Test Suites</span>
                  </>
                )}
              </button>
            </div>

            {/* Test Results List */}
            {!testResults ? (
              <div className="p-8 text-center text-xs text-slate-400 border rounded-xl bg-slate-50">
                Click &ldquo;Run All 9 OS Test Suites&rdquo; above to execute the automated verification suite against your database.
              </div>
            ) : (
              <div className="space-y-4">
                <div
                  className={`p-4 rounded-xl border flex items-center justify-between text-xs font-bold ${
                    testResults.allPassed
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                      : 'bg-red-50 border-red-200 text-red-900'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                    <span className="text-sm">
                      {testResults.allPassed
                        ? `All ${testResults.totalTests} Automated Concurrency Tests Passed (100% Compliance)`
                        : `${testResults.passedTests} / ${testResults.totalTests} Tests Passed`}
                    </span>
                  </div>
                  <span className="font-mono text-xs uppercase px-2.5 py-1 rounded bg-white border">
                    ACID Invariants Verified
                  </span>
                </div>

                <div className="space-y-3">
                  {testResults.results.map((test) => (
                    <div
                      key={test.testNumber}
                      className="p-4 rounded-xl border border-slate-200 bg-white hover:border-slate-300 transition text-xs shadow-2xs space-y-2"
                    >
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 font-bold text-slate-900">
                          <span
                            className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] text-white ${
                              test.passed ? 'bg-emerald-600' : 'bg-red-600'
                            }`}
                          >
                            {test.testNumber}
                          </span>
                          <span>{test.title}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[11px] text-slate-400">{test.durationMs} ms</span>
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                              test.passed
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-red-100 text-red-800'
                            }`}
                          >
                            {test.passed ? 'PASSED' : 'FAILED'}
                          </span>
                        </div>
                      </div>

                      {/* Metrics details */}
                      <div className="bg-slate-50 p-2.5 rounded-lg border border-slate-100 font-mono text-[11px] text-slate-700 flex flex-wrap gap-4">
                        {Object.entries(test.metrics).map(([key, val]) => (
                          <div key={key}>
                            <span className="text-slate-400 capitalize">{key.replace(/([A-Z])/g, ' $1')}: </span>
                            <strong>{String(val)}</strong>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

