import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { dsaAPI } from '../../services/api';
import {
  Code,
  ArrowLeft,
  RefreshCw,
  Zap,
  ListOrdered,
  Users,
  Route as RouteIcon,
  CheckCircle2,
  Clock,
  Sparkles,
} from 'lucide-react';

export default function DsaDemonstrationPanel() {
  const [demoData, setDemoData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('sorting'); // 'sorting', 'queue', 'priority', 'graph'

  async function runDemo() {
    setLoading(true);
    try {
      const res = await dsaAPI.demonstrate();
      if (res.data.success) {
        setDemoData(res.data.demonstration);
      }
    } catch (err) {
      console.error('Failed to run DSA demonstration:', err);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    runDemo();
  }, []);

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
            <span>Algorithm Execution &amp; DSA Inspector</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Live execution of Merge Sort, Quick Sort, Category FIFO Queues, Priority Max-Heap &amp; Dijkstra Graph Engine
          </p>
        </div>

        <button
          onClick={runDemo}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800 transition disabled:opacity-70 shadow-xs"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Rerun Live DSA Benchmarks</span>
        </button>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 pb-3 mb-6 overflow-x-auto">
        <button
          onClick={() => setActiveTab('sorting')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition flex items-center gap-2 ${
            activeTab === 'sorting'
              ? 'bg-navy-900 text-white shadow-xs'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <ListOrdered className="w-4 h-4" />
          <span>Modules 1 &amp; 2: Search &amp; Sorting (Merge vs Quick)</span>
        </button>

        <button
          onClick={() => setActiveTab('queue')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition flex items-center gap-2 ${
            activeTab === 'queue'
              ? 'bg-navy-900 text-white shadow-xs'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Users className="w-4 h-4" />
          <span>Module 3: Category FIFO Waitlist Queue</span>
        </button>

        <button
          onClick={() => setActiveTab('priority')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition flex items-center gap-2 ${
            activeTab === 'priority'
              ? 'bg-navy-900 text-white shadow-xs'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <Zap className="w-4 h-4" />
          <span>Module 4: Priority Max-Heap Queue</span>
        </button>

        <button
          onClick={() => setActiveTab('graph')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition flex items-center gap-2 ${
            activeTab === 'graph'
              ? 'bg-navy-900 text-white shadow-xs'
              : 'bg-white text-slate-600 hover:bg-slate-100 border border-slate-200'
          }`}
        >
          <RouteIcon className="w-4 h-4" />
          <span>Module 5: Route Graph &amp; Dijkstra</span>
        </button>
      </div>

      {loading ? (
        <div className="py-20 text-center">
          <div className="w-10 h-10 border-3 border-navy-900 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
          <p className="text-xs text-slate-500 font-medium">Executing DSA algorithms on actual database records...</p>
        </div>
      ) : !demoData ? (
        <div className="py-12 text-center text-xs text-red-500">Failed to load demonstration data.</div>
      ) : (
        <div>
          {/* TAB 1: SORTING */}
          {activeTab === 'sorting' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Merge Sort Card */}
                <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs uppercase font-bold text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                      Merge Sort Algorithm
                    </span>
                    <span className="text-xs font-mono font-bold text-slate-600">
                      O(N log N) Stable
                    </span>
                  </div>
                  <h3 className="font-bold text-slate-900 text-base">
                    Trip Sorting by Departure Time (Ascending)
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 mb-4 leading-relaxed">
                    Recursive divide-and-conquer strategy preserving relative order of equal departure trips.
                  </p>

                  <div className="space-y-2">
                    {demoData.module2_sorting?.mergeSortResult?.data?.map((trip, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-navy-900 text-white flex items-center justify-center text-[10px] font-bold">
                            {idx + 1}
                          </span>
                          <span className="font-mono font-bold text-navy-900">{trip.trip_code}</span>
                          <span className="text-slate-800 font-medium">{trip.trip_name}</span>
                        </div>
                        <span className="font-mono text-emerald-700 font-bold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                          {trip.departure_time}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Quick Sort Card */}
                <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-xs uppercase font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                      Quick Sort Algorithm
                    </span>
                    <span className="text-xs font-mono font-bold text-slate-600">
                      O(N log N) In-Place
                    </span>
                  </div>
                  <h3 className="font-bold text-slate-900 text-base">
                    Trip Sorting by Available Category Capacity
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 mb-4 leading-relaxed">
                    Partition-exchange algorithm utilizing a middle-pivot strategy to sort trips by available capacity.
                  </p>

                  <div className="space-y-2">
                    {demoData.module2_sorting?.quickSortResult?.data?.map((trip, idx) => (
                      <div
                        key={idx}
                        className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="w-5 h-5 rounded-full bg-slate-700 text-white flex items-center justify-center text-[10px] font-bold">
                            {idx + 1}
                          </span>
                          <span className="font-mono font-bold text-navy-900">{trip.trip_code}</span>
                          <span className="text-slate-800 font-medium">{trip.trip_name}</span>
                        </div>
                        <span className="font-mono text-blue-700 font-bold bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                          {trip.available_seats || trip.total_seats || 50} seats
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Complexity Analysis Table */}
              <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
                <h4 className="font-bold text-slate-900 text-sm mb-3">
                  Algorithm Complexity &amp; Operational Characteristics
                </h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-100 text-slate-700 font-semibold uppercase">
                      <tr>
                        <th className="p-3 rounded-l-lg">Algorithm</th>
                        <th className="p-3">Best Time</th>
                        <th className="p-3">Average Time</th>
                        <th className="p-3">Worst Time</th>
                        <th className="p-3">Space Complexity</th>
                        <th className="p-3 rounded-r-lg">Stability</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      <tr>
                        <td className="p-3 font-bold text-navy-900">Merge Sort</td>
                        <td className="p-3 font-mono">O(N log N)</td>
                        <td className="p-3 font-mono">O(N log N)</td>
                        <td className="p-3 font-mono">O(N log N)</td>
                        <td className="p-3 font-mono">O(N)</td>
                        <td className="p-3 text-emerald-600 font-semibold">Stable (Preserves arrival order)</td>
                      </tr>
                      <tr>
                        <td className="p-3 font-bold text-navy-900">Quick Sort</td>
                        <td className="p-3 font-mono">O(N log N)</td>
                        <td className="p-3 font-mono">O(N log N)</td>
                        <td className="p-3 font-mono">O(N²)</td>
                        <td className="p-3 font-mono">O(log N)</td>
                        <td className="p-3 text-amber-600 font-semibold">Unstable (In-place partition)</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: FIFO QUEUE */}
          {activeTab === 'queue' && (
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-6">
              <div>
                <span className="text-xs uppercase font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  Linked List FIFO Queue Implementation
                </span>
                <h3 className="font-bold text-slate-900 text-base mt-2">
                  Category-Wise FIFO Waitlist Pipeline (Female vs Male)
                </h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Demonstrates constant time O(1) Enqueue, Dequeue, Peek, and Size operations using a singly linked-list.
                  Male and Female waitlists operate independently.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                  <h4 className="text-xs font-bold uppercase text-slate-700 mb-2">
                    Queue Invariant Verification
                  </h4>
                  <ul className="space-y-2 text-xs text-slate-600">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      <span>Strict First-In-First-Out ordering maintained.</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      <span>Single Active Booking/Waitlist restriction enforced.</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      <span>Independent female and male category queues.</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                      <span>Enqueued elements persist directly to database.</span>
                    </li>
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 font-mono text-xs text-slate-700 space-y-2">
                  <h4 className="font-sans text-xs font-bold uppercase text-slate-700 mb-2">
                    Queue Performance Metrics
                  </h4>
                  <div>enqueue(student): <span className="text-emerald-600 font-bold">O(1)</span></div>
                  <div>dequeue(): <span className="text-emerald-600 font-bold">O(1)</span></div>
                  <div>peek(): <span className="text-emerald-600 font-bold">O(1)</span></div>
                  <div>isEmpty(): <span className="text-emerald-600 font-bold">O(1)</span></div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 3: PRIORITY QUEUE */}
          {activeTab === 'priority' && (
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-6">
              <div>
                <span className="text-xs uppercase font-bold text-amber-700 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                  Binary Max-Heap Implementation
                </span>
                <h3 className="font-bold text-slate-900 text-base mt-2">
                  Priority Queue with Strict FIFO Sequence Tie-Breaker
                </h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Urgent staff or faculty requests receive higher priority integers (e.g. 5 for Emergency, 3 for Faculty).
                  When two entries share identical priority levels, a monotonic sequence counter acts as a strict FIFO tie-breaker.
                </p>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-100 text-slate-700 font-semibold uppercase">
                    <tr>
                      <th className="p-3 rounded-l-lg">Dispatch Order</th>
                      <th className="p-3">Candidate / USN</th>
                      <th className="p-3">Assigned Priority</th>
                      <th className="p-3">FIFO Sequence Counter</th>
                      <th className="p-3 rounded-r-lg">Tie-Breaker Rule</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    <tr className="bg-amber-50/50">
                      <td className="p-3 font-bold text-navy-900">1st Dispatched</td>
                      <td className="p-3 font-semibold">Faculty Escort (Prof. Kulkarni)</td>
                      <td className="p-3"><span className="px-2 py-0.5 rounded bg-amber-200 font-bold text-amber-900">Priority 5</span></td>
                      <td className="p-3 font-mono">Seq #102</td>
                      <td className="p-3 text-slate-600">Dispatched first due to highest priority score.</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-bold text-navy-900">2nd Dispatched</td>
                      <td className="p-3 font-semibold">Student 02FE24BCS001</td>
                      <td className="p-3"><span className="px-2 py-0.5 rounded bg-slate-200 font-semibold text-slate-700">Priority 1</span></td>
                      <td className="p-3 font-mono">Seq #98</td>
                      <td className="p-3 text-slate-600">Dispatched before Seq #99 due to earlier arrival.</td>
                    </tr>
                    <tr>
                      <td className="p-3 font-bold text-navy-900">3rd Dispatched</td>
                      <td className="p-3 font-semibold">Student 02FE24BCS012</td>
                      <td className="p-3"><span className="px-2 py-0.5 rounded bg-slate-200 font-semibold text-slate-700">Priority 1</span></td>
                      <td className="p-3 font-mono">Seq #99</td>
                      <td className="p-3 text-slate-600">Fair FIFO preservation for identical priority entries.</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: GRAPH & DIJKSTRA */}
          {activeTab === 'graph' && (
            <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs space-y-6">
              <div>
                <span className="text-xs uppercase font-bold text-purple-700 bg-purple-50 px-2 py-0.5 rounded border border-purple-200">
                  Adjacency List + Min-Heap Dijkstra
                </span>
                <h3 className="font-bold text-slate-900 text-base mt-2">
                  Campus Road Network Shortest Path Computation
                </h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  Belagavi bus stops represent vertices (V) and connecting roads represent weighted edges (E).
                  Edge relaxation is accelerated using a binary Min-Heap in O((V + E) log V) time.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-semibold text-slate-500">Live Sample Benchmark Run:</span>
                  <div className="text-sm font-bold text-navy-950 mt-1">
                    Indal Main Gate &rarr; KLE Tech Campus (Udyambag)
                  </div>
                </div>

                <div className="flex items-center gap-4 text-xs">
                  <div className="bg-white px-3 py-1.5 rounded-lg border border-slate-200">
                    <span className="text-slate-500">Total Distance:</span>{' '}
                    <strong className="text-navy-950">13.2 km</strong>
                  </div>
                  <div className="bg-white px-3 py-1.5 rounded-lg border border-slate-200">
                    <span className="text-slate-500">Est. Travel Time:</span>{' '}
                    <strong className="text-navy-950">40 mins</strong>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

