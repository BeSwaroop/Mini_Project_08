import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { waitlistAPI, tripAPI } from '../../services/api';
import { Users, Clock, ShieldCheck, ArrowLeft, AlertCircle, CheckCircle2, Star, Sparkles, Filter } from 'lucide-react';

export default function WaitlistManagement() {
  const [waitlists, setWaitlists] = useState([]);
  const [trips, setTrips] = useState([]);
  const [selectedTrip, setSelectedTrip] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState({ type: '', text: '' });
  const [priorityModal, setPriorityModal] = useState({ open: false, item: null, priority: 3, reason: '' });

  async function loadData() {
    setLoading(true);
    try {
      const [waitlistRes, tripRes] = await Promise.all([
        waitlistAPI.getAllWaitlists({ trip_id: selectedTrip, category: selectedCategory }),
        tripAPI.getAll(),
      ]);

      if (waitlistRes.data.success) {
        setWaitlists(waitlistRes.data.data);
      }
      if (tripRes.data.success) {
        setTrips(tripRes.data.data);
      }
    } catch (err) {
      console.error('Failed to load waitlists:', err);
      setMessage({ type: 'error', text: 'Failed to load waitlist queue entries.' });
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadData();
  }, [selectedTrip, selectedCategory]);

  const handleAssignPriority = async (e) => {
    e.preventDefault();
    if (!priorityModal.item) return;

    try {
      const res = await waitlistAPI.assignPriority(priorityModal.item.id, {
        priority: Number(priorityModal.priority),
        reason: priorityModal.reason,
      });

      if (res.data.success) {
        setMessage({ type: 'success', text: `Priority updated for USN ${priorityModal.item.usn || 'student'}.` });
        setPriorityModal({ open: false, item: null, priority: 3, reason: '' });
        loadData();
      }
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Failed to update priority.' });
    }
  };

  const handleCancelWaitlist = async (id, usn) => {
    if (!window.confirm(`Are you sure you want to remove ${usn} from the waitlist?`)) return;

    try {
      const res = await waitlistAPI.cancelWaitlist(id);
      if (res.data.success) {
        setMessage({ type: 'success', text: 'Waitlist entry successfully cancelled.' });
        loadData();
      }
    } catch (err) {
      setMessage({ type: 'error', text: err.response?.data?.message || 'Failed to remove entry.' });
    }
  };

  const femaleCount = waitlists.filter((w) => (w.category || '').toLowerCase() === 'female').length;
  const maleCount = waitlists.filter((w) => (w.category || '').toLowerCase() === 'male').length;
  const priorityCount = waitlists.filter((w) => (w.priority || 1) > 1).length;

  return (
    <div className="flex-1 bg-slate-50 py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      {/* Back button and page title */}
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
            <span>Waitlist Queue Management</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Category-wise FIFO Queues (Female / Male) with Max-Heap Priority Management
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Link
            to="/admin/dsa-panel"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800 transition shadow-xs"
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-400" />
            <span>DSA Demonstration Panel</span>
          </Link>
        </div>
      </div>

      {/* Alert Banner */}
      {message.text && (
        <div
          className={`mb-6 p-4 rounded-xl border flex items-center justify-between text-xs ${
            message.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {message.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{message.text}</span>
          </div>
          <button
            onClick={() => setMessage({ type: '', text: '' })}
            className="font-bold text-slate-400 hover:text-slate-700 ml-4"
          >
            &times;
          </button>
        </div>
      )}

      {/* Overview Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-medium">Total Waiting</span>
          <div className="text-2xl font-bold text-navy-950 mt-1">{waitlists.length}</div>
          <span className="text-[11px] text-slate-400">Across all trips</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs text-pink-600 font-medium">Female Queue</span>
          <div className="text-2xl font-bold text-pink-700 mt-1">{femaleCount}</div>
          <span className="text-[11px] text-slate-400">Reserved Female FIFO</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs text-blue-600 font-medium">Male Queue</span>
          <div className="text-2xl font-bold text-blue-700 mt-1">{maleCount}</div>
          <span className="text-[11px] text-slate-400">Reserved Male FIFO</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs text-amber-600 font-medium">Priority Entries</span>
          <div className="text-2xl font-bold text-amber-600 mt-1">{priorityCount}</div>
          <span className="text-[11px] text-slate-400">Staff / Urgent status</span>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs mb-6 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600">
            <Filter className="w-3.5 h-3.5" />
            <span>Filter Queue:</span>
          </div>

          <select
            value={selectedTrip}
            onChange={(e) => setSelectedTrip(e.target.value)}
            className="text-xs py-1.5 px-3 border border-slate-300 rounded-lg bg-slate-50 text-slate-800 focus:outline-none focus:ring-1 focus:ring-navy-900"
          >
            <option value="">All Scheduled Trips</option>
            {trips.map((t) => (
              <option key={t.id} value={t.id}>
                {t.trip_code} — {t.trip_name}
              </option>
            ))}
          </select>

          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="text-xs py-1.5 px-3 border border-slate-300 rounded-lg bg-slate-50 text-slate-800 focus:outline-none focus:ring-1 focus:ring-navy-900"
          >
            <option value="">All Categories</option>
            <option value="female">Female Category</option>
            <option value="male">Male Category</option>
          </select>
        </div>

        <div className="text-xs text-slate-500">
          Showing <span className="font-semibold text-slate-800">{waitlists.length}</span> students in queue
        </div>
      </div>

      {/* Waitlist Queue Table */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading waitlist entries...</div>
        ) : waitlists.length === 0 ? (
          <div className="py-12 text-center">
            <div className="w-12 h-12 rounded-full bg-slate-100 flex items-center justify-center mx-auto mb-3 text-slate-400">
              <Users className="w-6 h-6" />
            </div>
            <h4 className="text-sm font-semibold text-slate-800">No Waitlist Entries Found</h4>
            <p className="text-xs text-slate-500 mt-1">There are currently no students in this queue.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100/90 text-slate-700 uppercase font-semibold border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">Queue Position</th>
                  <th className="px-4 py-3">Student USN &amp; Name</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Trip &amp; Route</th>
                  <th className="px-4 py-3">Travel Date</th>
                  <th className="px-4 py-3">Priority Level</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {waitlists.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/80 transition">
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-navy-900 text-white font-bold text-xs">
                        #{entry.queue_position || entry.id}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-900">{entry.full_name || 'Student'}</div>
                      <div className="font-mono text-slate-500 text-[11px]">{entry.usn || 'N/A'}</div>
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[11px] font-semibold ${
                          (entry.category || '').toLowerCase() === 'female'
                            ? 'bg-pink-100 text-pink-800 border border-pink-200'
                            : 'bg-blue-100 text-blue-800 border border-blue-200'
                        }`}
                      >
                        {(entry.category || 'male').toUpperCase()}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-800">
                        {entry.trip_code} — {entry.trip_name || 'Trip'}
                      </div>
                      <div className="text-slate-500 text-[11px]">
                        {entry.route_code} ({entry.route_name})
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-800">{entry.travel_date}</div>
                      <div className="text-slate-500 text-[11px] capitalize">{entry.journey_direction?.replace('_', ' ')}</div>
                    </td>
                    <td className="px-4 py-3">
                      {(entry.priority || 1) > 1 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-amber-100 text-amber-800 font-bold border border-amber-300">
                          <Star className="w-3 h-3 fill-amber-500 text-amber-600" />
                          <span>Priority {entry.priority} ({entry.priority >= 5 ? 'Urgent' : 'Faculty'})</span>
                        </span>
                      ) : (
                        <span className="inline-block px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">
                          Standard FIFO (1)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right space-x-2">
                      <button
                        onClick={() =>
                          setPriorityModal({
                            open: true,
                            item: entry,
                            priority: entry.priority || 3,
                            reason: '',
                          })
                        }
                        className="px-2.5 py-1 rounded bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold border border-slate-300 transition"
                      >
                        Set Priority
                      </button>
                      <button
                        onClick={() => handleCancelWaitlist(entry.id, entry.usn)}
                        className="px-2.5 py-1 rounded bg-red-50 hover:bg-red-100 text-red-700 font-semibold border border-red-200 transition"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Priority Modal */}
      {priorityModal.open && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-xl border border-slate-200">
            <h3 className="text-base font-bold text-slate-900 mb-1 flex items-center gap-2">
              <Star className="w-5 h-5 text-amber-500" />
              <span>Assign Priority Status</span>
            </h3>
            <p className="text-xs text-slate-500 mb-4">
              Update priority for student {priorityModal.item?.full_name} ({priorityModal.item?.usn}).
              Higher priority positions them ahead in the waitlist dispatch order.
            </p>

            <form onSubmit={handleAssignPriority} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Priority Level
                </label>
                <select
                  value={priorityModal.priority}
                  onChange={(e) => setPriorityModal({ ...priorityModal, priority: e.target.value })}
                  className="w-full text-xs py-2 px-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-navy-900"
                >
                  <option value={1}>Level 1 — Standard Student FIFO</option>
                  <option value={3}>Level 3 — Faculty / Official Duty Priority</option>
                  <option value={5}>Level 5 — Emergency / Staff Urgent Dispatch</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Reason / Administrative Justification
                </label>
                <textarea
                  rows={3}
                  value={priorityModal.reason}
                  onChange={(e) => setPriorityModal({ ...priorityModal, reason: e.target.value })}
                  placeholder="e.g., Campus academic delegation escort, medical appointment, transport cell duty."
                  className="w-full text-xs p-3 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-navy-900"
                ></textarea>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPriorityModal({ open: false, item: null, priority: 3, reason: '' })}
                  className="px-3.5 py-1.5 rounded-lg border border-slate-300 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800 transition"
                >
                  Update Priority
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

