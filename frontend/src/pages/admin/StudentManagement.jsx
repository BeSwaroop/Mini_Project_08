import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { studentAPI, stopAPI } from '../../services/api';
import {
  Users,
  Search,
  MapPin,
  ArrowLeft,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Edit2,
  KeyRound,
  X,
  Check,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';

export default function StudentManagement() {
  const [students, setStudents] = useState([]);
  const [summary, setSummary] = useState({
    total_students: 0,
    female_count: 0,
    male_count: 0,
    pending_setup_count: 0,
    active_count: 0,
    review_count: 0,
    missing_stop_count: 0,
    stop_distribution: [],
  });
  const [conflicts, setConflicts] = useState([]);
  const [importLogs, setImportLogs] = useState([]);
  const [stops, setStops] = useState([]);
  const [loading, setLoading] = useState(true);

  // Filters
  const [search, setSearch] = useState('');
  const [genderFilter, setGenderFilter] = useState('all');
  const [stopFilter, setStopFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');

  // Stop Edit Modal
  const [editingStudent, setEditingStudent] = useState(null);
  const [selectedStopId, setSelectedStopId] = useState('');
  const [savingStop, setSavingStop] = useState(false);

  // Token Modal
  const [issuedTokenInfo, setIssuedTokenInfo] = useState(null);
  const [notice, setNotice] = useState(null);

  const loadStudents = useCallback(async () => {
    setLoading(true);
    try {
      const [stuRes, stopRes] = await Promise.all([
        studentAPI.getAllStudents({
          search: search.trim() || undefined,
          gender: genderFilter !== 'all' ? genderFilter : undefined,
          stop_id: stopFilter || undefined,
          record_status: statusFilter !== 'all' ? statusFilter : undefined,
        }),
        stopAPI.getAll(),
      ]);

      if (stuRes.data?.success) {
        setStudents(stuRes.data.data || []);
        setSummary(stuRes.data.summary || {});
        setConflicts(stuRes.data.conflicts || []);
        setImportLogs(stuRes.data.import_logs || []);
      }
      if (stopRes.data?.success) {
        const pickupOnly = (stopRes.data.data || []).filter((s) => !s.stop_name?.includes('Campus'));
        setStops(pickupOnly);
      }
    } catch (err) {
      console.error('Failed to load students:', err);
      setNotice({ type: 'error', text: 'Failed to retrieve student records.' });
    } finally {
      setLoading(false);
    }
  }, [search, genderFilter, stopFilter, statusFilter]);

  useEffect(() => {
    loadStudents();
  }, [loadStudents]);

  const handleOpenEditStop = (student) => {
    setEditingStudent(student);
    setSelectedStopId(student.default_pickup_stop_id || (stops[0]?.id ?? ''));
  };

  const handleSavePickupStop = async (e) => {
    e.preventDefault();
    if (!editingStudent || !selectedStopId) return;
    setSavingStop(true);
    try {
      const res = await studentAPI.updatePickupStop(editingStudent.student_id, Number(selectedStopId));
      if (res.data?.success) {
        setNotice({ type: 'success', text: res.data.message });
        setEditingStudent(null);
        loadStudents();
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.response?.data?.message || 'Failed to update pickup stop.' });
    } finally {
      setSavingStop(false);
    }
  };

  const handleResolveConflict = async (conflictId, resolution) => {
    try {
      const res = await studentAPI.resolveConflict(conflictId, resolution);
      if (res.data?.success) {
        setNotice({ type: 'success', text: res.data.message });
        loadStudents();
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.response?.data?.message || 'Failed to resolve conflict.' });
    }
  };

  const handleGenerateToken = async (student) => {
    try {
      const res = await studentAPI.generateSetupToken(student.student_id);
      if (res.data?.success) {
        setIssuedTokenInfo({
          name: student.full_name,
          srn: student.usn,
          token: res.data.setup_token,
          expiresAt: res.data.expires_at,
        });
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.response?.data?.message || 'Failed to issue setup token.' });
    }
  };

  const pendingConflicts = conflicts.filter((c) => c.resolution_status === 'pending');
  const resolvedConflicts = conflicts.filter((c) => c.resolution_status !== 'pending');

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
          <h1 className="text-2xl sm:text-3xl font-bold text-navy-950 tracking-tight">
            Student Records &amp; Pickup Stop Management
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Official imported student directory, verified gender categories, pickup stop assignments, and duplicate reconciliation
          </p>
        </div>

        <button
          onClick={loadStudents}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold shadow-xs transition disabled:opacity-60"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Records</span>
        </button>
      </div>

      {/* Notice Banner */}
      {notice && (
        <div
          className={`mb-6 p-4 rounded-xl border text-xs flex items-center justify-between ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-700'
          }`}
        >
          <span className="font-semibold">{notice.text}</span>
          <button onClick={() => setNotice(null)} className="text-slate-400 hover:text-slate-700">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Overview Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-bold uppercase text-slate-400 block">Total Registered Students</span>
          <div className="text-2xl font-black text-navy-950 font-mono mt-1">{summary.total_students}</div>
          <span className="text-xs text-slate-500 mt-0.5 block">
            {summary.female_count} Female • {summary.male_count} Male
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-bold uppercase text-slate-400 block">Account Activation</span>
          <div className="text-2xl font-black text-emerald-600 font-mono mt-1">{summary.active_count}</div>
          <span className="text-xs text-slate-500 mt-0.5 block">
            {summary.pending_setup_count} Pending First-Login Setup
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-bold uppercase text-slate-400 block">Pickup Stop Coverage</span>
          <div className="text-2xl font-black text-navy-900 font-mono mt-1">
            {summary.total_students - summary.missing_stop_count} / {summary.total_students}
          </div>
          <span className="text-xs text-slate-500 mt-0.5 block">
            {summary.missing_stop_count} missing pickup stop
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-bold uppercase text-slate-400 block">Duplicate / Review Flags</span>
          <div className={`text-2xl font-black font-mono mt-1 ${pendingConflicts.length === 0 ? 'text-emerald-600' : 'text-amber-600'}`}>
            {pendingConflicts.length}
          </div>
          <span className="text-xs text-slate-500 mt-0.5 block">
            {pendingConflicts.length === 0
              ? resolvedConflicts.length > 0
                ? `${resolvedConflicts.length} Reconciled • Review Complete`
                : 'No pending conflicts'
              : 'Requires Admin Reconciliation'}
          </span>
        </div>
      </div>

      {/* Duplicate Reconciliation Queue */}
      {pendingConflicts.length > 0 && (
        <div className="bg-amber-50/70 rounded-2xl border border-amber-200 p-6 mb-8 shadow-2xs">
          <div className="flex items-center gap-2 mb-2">
            <AlertTriangle className="w-5 h-5 text-amber-600" />
            <h3 className="text-sm font-bold uppercase tracking-wider text-amber-950">
              Existing Duplicate / Conflicting Student Records ({pendingConflicts.length})
            </h3>
          </div>
          <p className="text-xs text-amber-800 mb-4">
            Existing student records were preserved without overwriting. Review each conflict against the official library PDF and choose whether to update with the PDF record or keep the existing entry.
          </p>

          <div className="space-y-3">
            {pendingConflicts.map((c) => (
              <div
                key={c.id}
                className="bg-white rounded-xl border border-amber-200 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold px-2 py-0.5 rounded bg-navy-900 text-white">
                      {c.pdf_srn}
                    </span>
                    <span className="font-bold text-amber-800">{c.conflict_reason}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-[11px]">
                    <div className="p-2 rounded bg-slate-50 border border-slate-200">
                      <span className="uppercase font-bold text-slate-400 block">Current Database Record</span>
                      <strong className="text-slate-900">{c.db_full_name}</strong> ({c.db_gender}) • {c.db_email}
                    </div>
                    <div className="p-2 rounded bg-blue-50 border border-blue-200">
                      <span className="uppercase font-bold text-blue-600 block">Official Library PDF Record</span>
                      <strong className="text-slate-900">{c.pdf_full_name}</strong> ({c.pdf_gender}) • {c.pdf_email}
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleResolveConflict(c.id, 'reconciled_with_pdf')}
                    className="px-3 py-1.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white font-semibold flex items-center gap-1 transition"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Accept PDF Record</span>
                  </button>
                  <button
                    onClick={() => handleResolveConflict(c.id, 'kept_existing')}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition"
                  >
                    Keep Existing
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 mb-6 shadow-2xs">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by Student Name or SRN..."
              className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-navy-900"
            />
          </div>

          <select
            value={genderFilter}
            onChange={(e) => setGenderFilter(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:outline-none focus:ring-1 focus:ring-navy-900"
          >
            <option value="all">All Genders ({summary.total_students})</option>
            <option value="female">Female ({summary.female_count})</option>
            <option value="male">Male ({summary.male_count})</option>
          </select>

          <select
            value={stopFilter}
            onChange={(e) => setStopFilter(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:outline-none focus:ring-1 focus:ring-navy-900"
          >
            <option value="">All Pickup Stops</option>
            {stops.map((s) => (
              <option key={s.id} value={s.id}>
                {s.stop_name}
              </option>
            ))}
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 border border-slate-300 rounded-lg bg-slate-50 focus:outline-none focus:ring-1 focus:ring-navy-900"
          >
            <option value="all">All Record Statuses</option>
            <option value="verified">Verified Records</option>
            <option value="duplicate_conflict">Duplicate Conflicts</option>
            <option value="needs_review">Needs Review</option>
          </select>
        </div>
      </div>

      {/* Students Table */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs mb-8">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
            <Users className="w-4 h-4 text-navy-900" />
            <span>Imported University Students</span>
          </h3>
          <span className="text-xs font-mono font-bold bg-slate-100 text-slate-700 px-3 py-1 rounded-full">
            Showing {students.length} / {summary.total_students} Students
          </span>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading student records from MySQL...</div>
        ) : students.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">
            No student records match your current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                <tr>
                  <th className="py-3 px-4">Student &amp; SRN</th>
                  <th className="py-3 px-4">Branch</th>
                  <th className="py-3 px-4">Gender</th>
                  <th className="py-3 px-4">Assigned Pickup Stop</th>
                  <th className="py-3 px-4">Booking Status</th>
                  <th className="py-3 px-4">Account</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {students.map((stu) => (
                  <tr key={stu.student_id} className="hover:bg-slate-50/80">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900 flex items-center gap-1.5 flex-wrap">
                        <span>{stu.full_name}</span>
                        {stu.record_status === 'duplicate_conflict' && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-200 font-bold">
                            Conflict
                          </span>
                        )}
                        {stu.record_status === 'verified' && stu.conflict_resolution_status === 'reconciled_with_pdf' && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                            Reconciled (PDF)
                          </span>
                        )}
                        {stu.record_status === 'verified' && stu.conflict_resolution_status === 'kept_existing' && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 font-bold">
                            Kept Existing
                          </span>
                        )}
                      </div>
                      <div className="text-[11px] font-mono text-slate-500 mt-0.5">
                        {stu.usn} • {stu.email}
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono font-semibold text-slate-700">
                      {stu.department}
                    </td>
                    <td className="py-3 px-4">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                          stu.gender === 'female'
                            ? 'bg-pink-50 text-pink-700 border-pink-200'
                            : 'bg-blue-50 text-blue-700 border-blue-200'
                        }`}
                      >
                        {stu.gender}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      {stu.assigned_stop_name ? (
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-kleRed shrink-0" />
                          <div>
                            <div className="font-semibold text-slate-800">{stu.assigned_stop_name}</div>
                            {stu.assigned_stop_landmark && (
                              <div className="text-[10px] text-slate-400">{stu.assigned_stop_landmark}</div>
                            )}
                          </div>
                        </div>
                      ) : (
                        <span className="text-red-500 italic">Unassigned</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {stu.confirmed_booking_count > 0 ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          {stu.latest_trip_code || 'Confirmed'} ({stu.latest_travel_date})
                        </span>
                      ) : (
                        <span className="text-slate-400">No active booking</span>
                      )}
                    </td>
                    <td className="py-3 px-4">
                      {stu.account_status === 'active' ? (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-bold">
                          <UserCheck className="w-3 h-3" /> Active
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 text-[10px] font-semibold">
                          Pending Setup
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        onClick={() => handleOpenEditStop(stu)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-[11px] font-semibold transition"
                      >
                        <Edit2 className="w-3 h-3" />
                        <span>Edit Stop</span>
                      </button>
                      <button
                        onClick={() => handleGenerateToken(stu)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold transition"
                        title="Generate one-time setup/reset token"
                      >
                        <KeyRound className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Latest Import Audit Log Summary */}
      {importLogs.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-600" />
              <span>Import Audit &amp; Reconciliation Summary</span>
            </h3>
            {pendingConflicts.length === 0 && resolvedConflicts.length > 0 && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" />
                Reconciliation Completed ({resolvedConflicts.length} / {resolvedConflicts.length})
              </span>
            )}
          </div>
          <div className="space-y-2">
            {importLogs.map((log) => (
              <div key={log.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-bold text-slate-900">{log.source_name}</div>
                  <div className="text-[11px] text-slate-500">
                    Processed: {log.total_processed} • Inserted: <strong className="text-emerald-700">{log.inserted_count}</strong> • Duplicates Flagged: <strong className="text-amber-700">{log.duplicate_count}</strong> • Pending Review: <strong className={Number(log.review_count) === 0 ? 'text-emerald-700' : 'text-amber-700'}>{log.review_count}</strong>
                  </div>
                </div>
                <span className="font-mono text-[11px] text-slate-400">
                  {new Date(log.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>

          {resolvedConflicts.length > 0 && (
            <div className="mt-4 pt-4 border-t border-slate-100">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 mb-2">
                Completed Reconciliations ({resolvedConflicts.length})
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                {resolvedConflicts.map((c) => (
                  <div key={c.id} className="p-2.5 rounded-xl bg-emerald-50/50 border border-emerald-200/80 flex items-center justify-between gap-2 text-[11px]">
                    <div>
                      <span className="font-mono font-bold text-navy-900">{c.pdf_srn}</span>
                      <span className="text-slate-700 font-semibold ml-2">{c.pdf_full_name}</span>
                      <div className="text-[10px] text-slate-500 mt-0.5">
                        Status: <strong className="text-emerald-700">{c.resolution_status === 'reconciled_with_pdf' ? 'Accepted PDF Record' : 'Kept Existing'}</strong>
                        {c.resolved_at ? ` • ${new Date(c.resolved_at).toLocaleString()}` : ''}
                      </div>
                    </div>
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* Modal: Edit Student Pickup Stop */}
      {editingStudent && (
        <div className="fixed inset-0 z-50 bg-navy-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="p-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900">Assign / Edit Pickup Stop</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {editingStudent.full_name} (<span className="font-mono">{editingStudent.usn}</span>)
                </p>
              </div>
              <button onClick={() => setEditingStudent(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePickupStop} className="p-5 space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1.5">
                  Select Verified Campus Bus Stop
                </label>
                <select
                  required
                  value={selectedStopId}
                  onChange={(e) => setSelectedStopId(e.target.value)}
                  className="w-full p-2.5 border border-slate-300 rounded-xl bg-slate-50 focus:outline-none focus:ring-1 focus:ring-navy-900"
                >
                  {stops.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.stop_name} {s.landmark ? `(${s.landmark})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-3 border-t border-slate-100 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingStop}
                  className="px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white font-semibold shadow-sm disabled:opacity-60"
                >
                  {savingStop ? 'Saving...' : 'Save Pickup Stop'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: One-Time Setup Token */}
      {issuedTokenInfo && (
        <div className="fixed inset-0 z-50 bg-navy-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-2xl p-6 text-xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">One-Time Setup / Reset Token</h3>
              <button onClick={() => setIssuedTokenInfo(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-slate-600">
              Share this single-use token securely with <strong>{issuedTokenInfo.name}</strong> ({issuedTokenInfo.srn}) to set or reset their personal password on the login portal:
            </p>
            <div className="p-3 rounded-xl bg-slate-900 text-amber-300 font-mono text-center text-base font-bold tracking-widest">
              {issuedTokenInfo.token}
            </div>
            <p className="text-[11px] text-slate-400">
              Expires: {new Date(issuedTokenInfo.expiresAt).toLocaleString()}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
