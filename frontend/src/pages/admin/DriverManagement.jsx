import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { driverAPI, routeAPI, busAPI, tripAPI } from '../../services/api';
import { useRealtimeSync } from '../../services/socket';
import {
  Users,
  UserPlus,
  MapPin,
  AlertCircle,
  CheckCircle2,
  AlertTriangle,
  Settings,
  RefreshCw,
  Edit2,
  Check,
  X,
  KeyRound,
  ArrowLeft,
  CalendarClock,
} from 'lucide-react';

export default function DriverManagement() {
  // State
  const [drivers, setDrivers] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [buses, setBuses] = useState([]);
  const [allTrips, setAllTrips] = useState([]);
  const [unassignedTrips, setUnassignedTrips] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [tripTab, setTripTab] = useState('unassigned'); // 'unassigned' | 'assigned' | 'all'
  const [policies, setPolicies] = useState({
    allow_stop_skipping: false,
    booking_cutoff_minutes: 15,
  });

  const [loading, setLoading] = useState(true);
  const [savingPolicy, setSavingPolicy] = useState(false);
  const [notice, setNotice] = useState(null);

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showAssignModal, setShowAssignModal] = useState(false);
  const [showTripAssignModal, setShowTripAssignModal] = useState(false);
  const [selectedDriverForAssign, setSelectedDriverForAssign] = useState(null);
  const [selectedTripForAssign, setSelectedTripForAssign] = useState(null);
  const [issuedTokenInfo, setIssuedTokenInfo] = useState(null);

  // Form State: Add Driver (supports secure first-login setup without shared password)
  const [addForm, setAddForm] = useState({
    full_name: '',
    email: '',
    password: '',
    phone: '',
    license_number: '',
    experience_years: 0,
    assigned_route_id: '',
    assigned_bus_id: '',
    auto_assign_trips: true,
  });

  // Form State: Edit Driver Profile
  const [editForm, setEditForm] = useState({
    driver_id: '',
    driver_code: '',
    full_name: '',
    email: '',
    phone: '',
    license_number: '',
    experience_years: 0,
    is_active: true,
  });

  // Form State: Assign Route & Bus
  const [assignForm, setAssignForm] = useState({
    driver_id: '',
    route_id: '',
    bus_id: '',
    assign_all_route_trips: true,
  });

  // Form State: Assign Specific Trip Driver & Bus
  const [tripAssignForm, setTripAssignForm] = useState({
    driver_id: '',
    bus_id: '',
  });

  // Fetch all driver, route, bus, trip, and audit data
  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      const [driversRes, routesRes, busesRes, unassignedRes, allTripsRes, policiesRes, auditRes] = await Promise.all([
        driverAPI.getAllDrivers().catch(() => ({ data: { success: false, data: [] } })),
        routeAPI.getAll().catch(() => ({ data: { success: false, data: [] } })),
        busAPI.getAll().catch(() => ({ data: { success: false, data: [] } })),
        driverAPI.getUnassignedTrips().catch(() => ({ data: { success: false, data: [] } })),
        tripAPI.getAll().catch(() => ({ data: { success: false, data: [] } })),
        driverAPI.getTransportPolicies().catch(() => ({ data: { success: false, data: [] } })),
        driverAPI.getAuditLogs().catch(() => ({ data: { success: false, data: [] } })),
      ]);

      if (driversRes.data?.success) setDrivers(driversRes.data.data || []);
      if (routesRes.data?.success) setRoutes(routesRes.data.data || []);
      if (busesRes.data?.success) setBuses(busesRes.data.data || []);
      if (unassignedRes.data?.success) setUnassignedTrips(unassignedRes.data.data || []);
      if (allTripsRes.data?.success) setAllTrips(allTripsRes.data.data || []);
      if (auditRes.data?.success) setAuditLogs(auditRes.data.data || []);
      if (policiesRes.data?.success) {
        const raw = policiesRes.data.data;
        if (Array.isArray(raw)) {
          const map = {};
          raw.forEach((p) => { map[p.policy_key] = p.policy_value; });
          setPolicies({
            allow_stop_skipping: map.allow_stop_skipping === 'true',
            booking_cutoff_minutes: parseInt(map.booking_cutoff_minutes || '15', 10),
          });
        } else if (raw) {
          setPolicies({
            allow_stop_skipping: raw.allow_stop_skipping === 'true' || raw.allow_stop_skipping === true,
            booking_cutoff_minutes: parseInt(raw.booking_cutoff_minutes || '15', 10),
          });
        }
      }
    } catch (err) {
      console.error('Failed to load driver management data:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  const { connected: realtimeConnected } = useRealtimeSync(
    ['admin:drivers-updated', 'admin:bookings-updated'],
    () => {
      fetchData();
    }
  );

  const isGenericDriverPlaceholder = (name = '') => !name || /^Driver\s+\d+$/i.test(name.trim());

  // Add Driver
  const handleAddDriver = async (e) => {
    e.preventDefault();
    if (!addForm.full_name.trim() || !addForm.email.trim()) {
      setNotice({ type: 'error', text: 'Driver Name and University Email are required.' });
      return;
    }

    try {
      const payload = {
        ...addForm,
        password: addForm.password.trim() || undefined,
        license_number: addForm.license_number.trim() || undefined,
      };
      const res = await driverAPI.createDriver(payload);
      if (res.data?.success) {
        setNotice({ type: 'success', text: res.data.message });
        if (res.data.setup_token) {
          setIssuedTokenInfo({
            name: addForm.full_name.trim(),
            code: res.data.driver_code,
            email: addForm.email.trim(),
            token: res.data.setup_token,
            expiresAt: res.data.token_expires_at,
          });
        }
        setShowAddModal(false);
        setAddForm({
          full_name: '',
          email: '',
          password: '',
          phone: '',
          license_number: '',
          experience_years: 0,
          assigned_route_id: '',
          assigned_bus_id: '',
          auto_assign_trips: true,
        });
        fetchData();
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.response?.data?.message || 'Failed to create driver.' });
    }
  };

  // Open Edit Profile Modal
  const openEditModal = (driver) => {
    setEditForm({
      driver_id: driver.driver_id || driver.id,
      driver_code: driver.driver_code || '',
      full_name: driver.full_name || '',
      email: driver.email || '',
      phone: driver.phone || driver.contact_number || '',
      license_number: driver.license_number || '',
      experience_years: driver.experience_years ?? 0,
      is_active: Boolean(driver.is_active),
    });
    setShowEditModal(true);
  };

  // Submit Edit Driver Profile
  const handleEditSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await driverAPI.updateDriver(editForm.driver_id, {
        full_name: editForm.full_name.trim(),
        email: editForm.email.trim(),
        phone: editForm.phone.trim(),
        license_number: editForm.license_number.trim(),
        experience_years: Number(editForm.experience_years) || 0,
        is_active: editForm.is_active,
      });
      if (res.data?.success) {
        setNotice({ type: 'success', text: res.data.message || 'Driver profile updated successfully.' });
        setShowEditModal(false);
        fetchData();
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.response?.data?.message || 'Failed to update driver profile.' });
    }
  };

  // Open Assign Route Modal
  const openAssignModal = (driver) => {
    setSelectedDriverForAssign(driver);
    setAssignForm({
      driver_id: driver.driver_id || driver.id,
      route_id: driver.assigned_route_id || '',
      bus_id: driver.assigned_bus_id || '',
      assign_all_route_trips: true,
    });
    setShowAssignModal(true);
  };

  // Submit Assign Route
  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!assignForm.route_id) {
      setNotice({ type: 'error', text: 'Please select a designated route.' });
      return;
    }

    try {
      const res = await driverAPI.assignRoute(assignForm);
      if (res.data?.success) {
        const skippedMsg =
          res.data.skipped_conflicts?.length > 0
            ? ` (${res.data.skipped_conflicts.length} conflicting trip(s) skipped)`
            : '';
        setNotice({
          type: 'success',
          text: `${res.data.message} Allocated ${res.data.assigned_trips_count} trip(s).${skippedMsg}`,
        });
        setShowAssignModal(false);
        fetchData();
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.response?.data?.message || 'Failed to assign route.' });
    }
  };

  // Open Assign Trip Modal
  const openTripAssignModal = (trip) => {
    setSelectedTripForAssign(trip);
    setTripAssignForm({
      driver_id: trip.driver_id ? String(trip.driver_id) : '',
      bus_id: trip.bus_id ? String(trip.bus_id) : '',
    });
    setShowTripAssignModal(true);
  };

  // Submit Trip Assignment
  const handleTripAssignSubmit = async (e) => {
    e.preventDefault();
    if (!selectedTripForAssign) return;

    try {
      const res = await driverAPI.assignTrip(selectedTripForAssign.id, {
        driver_id: tripAssignForm.driver_id ? Number(tripAssignForm.driver_id) : null,
        bus_id: tripAssignForm.bus_id ? Number(tripAssignForm.bus_id) : null,
        allow_reassign: true,
      });
      if (res.data?.success) {
        setNotice({
          type: 'success',
          text: `Updated ${selectedTripForAssign.trip_code} (${selectedTripForAssign.route_code}) assignment.`,
        });
        setShowTripAssignModal(false);
        fetchData();
      }
    } catch (err) {
      setNotice({
        type: 'error',
        text: err.response?.data?.message || 'Failed to assign driver/bus to trip.',
      });
    }
  };

  // Generate One-Time Setup Token
  const handleGenerateToken = async (driver) => {
    try {
      const id = driver.driver_id || driver.id;
      const res = await driverAPI.generateSetupToken(id);
      if (res.data?.success) {
        setIssuedTokenInfo({
          name: driver.full_name,
          code: res.data.driver_code || driver.driver_code,
          email: res.data.email || driver.email,
          token: res.data.setup_token,
          expiresAt: res.data.expires_at,
        });
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.response?.data?.message || 'Failed to generate setup token.' });
    }
  };

  // Toggle Driver Active/Inactive Status
  const handleToggleStatus = async (driver) => {
    const newStatus = driver.is_active ? 0 : 1;
    try {
      const res = await driverAPI.updateDriver(driver.driver_id || driver.id, {
        is_active: newStatus,
      });
      if (res.data?.success) {
        setNotice({
          type: 'success',
          text: `${driver.full_name} is now ${newStatus ? 'Active' : 'Inactive'}.`,
        });
        fetchData();
      }
    } catch (err) {
      setNotice({ type: 'error', text: 'Failed to update driver status.' });
    }
  };

  // Save Policies
  const handleSavePolicies = async () => {
    setSavingPolicy(true);
    try {
      const res = await driverAPI.updateTransportPolicies({
        allow_stop_skipping: policies.allow_stop_skipping,
        booking_cutoff_minutes: policies.booking_cutoff_minutes,
      });
      if (res.data?.success) {
        setNotice({ type: 'success', text: 'Transport stop-skipping policy updated successfully!' });
      }
    } catch (err) {
      setNotice({ type: 'error', text: 'Failed to update policies.' });
    } finally {
      setSavingPolicy(false);
    }
  };

  const assignedTrips = allTrips.filter((t) => Boolean(t.driver_id));
  const displayedTrips =
    tripTab === 'unassigned' ? unassignedTrips : tripTab === 'assigned' ? assignedTrips : allTrips;

  return (
    <div className="flex-1 bg-slate-50 py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      {/* Back Link */}
      <Link
        to="/admin/dashboard"
        className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500 hover:text-navy-900 mb-4 transition-colors"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Back to Admin Console</span>
      </Link>

      {/* Header Banner */}
      <div className="bg-gradient-to-r from-navy-950 via-navy-900 to-slate-900 text-white rounded-2xl p-6 sm:p-8 mb-8 shadow-md border border-navy-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-amber-500 flex items-center justify-center text-white shrink-0 shadow-lg">
              <Users className="w-8 h-8" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs uppercase px-2.5 py-0.5 rounded bg-navy-800 text-amber-300 font-semibold border border-navy-700">
                  Transport Fleet Management
                </span>
                <span className="text-xs text-slate-400">Dr. M. S. Sheshgiri Campus</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold mt-1 text-white tracking-tight">
                Driver &amp; Fixed Route Assignment
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-1">
                Manage 10+ campus driver profiles, complete real staff details, enforce route/bus overlap prevention, and allocate trips.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setShowAddModal(true)}
              className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-navy-950 font-bold text-xs flex items-center gap-2 shadow-sm transition"
            >
              <UserPlus className="w-4 h-4" />
              <span>Add Driver Account</span>
            </button>
            <button
              onClick={fetchData}
              disabled={loading}
              className="p-2.5 bg-navy-800 hover:bg-navy-700 text-slate-200 rounded-xl transition border border-navy-700 flex items-center"
              title="Refresh"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>
      </div>

      {/* Notice Banner */}
      {notice && (
        <div
          className={`mb-6 p-4 rounded-xl text-xs flex items-center justify-between border ${
            notice.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
              : 'bg-red-50 border-red-200 text-red-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {notice.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0" />
            )}
            <span className="font-semibold">{notice.text}</span>
          </div>
          <button onClick={() => setNotice(null)} className="text-slate-400 hover:text-slate-600">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Overview Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-bold uppercase text-slate-400 block">Total Drivers</span>
          <div className="text-2xl font-black text-navy-950 font-mono mt-1">{drivers.length}</div>
          <span className="text-xs text-slate-500 mt-0.5 block">
            {drivers.filter((d) => d.account_status === 'active').length} Activated •{' '}
            {drivers.filter((d) => d.account_status === 'pending_setup').length} Pending Setup
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-bold uppercase text-slate-400 block">Active Duty Status</span>
          <div className="text-2xl font-black text-emerald-600 font-mono mt-1">
            {drivers.filter((d) => d.is_active).length}
          </div>
          <span className="text-xs text-slate-500 mt-0.5 block">
            {drivers.filter((d) => !d.is_active).length} Deactivated
          </span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-bold uppercase text-slate-400 block">Designated Routes</span>
          <div className="text-2xl font-black text-navy-900 font-mono mt-1">
            {new Set(drivers.map((d) => d.assigned_route_id).filter(Boolean)).size} / {routes.length}
          </div>
          <span className="text-xs text-slate-500 mt-0.5 block">Covered City Routes</span>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <span className="text-[10px] font-bold uppercase text-slate-400 block">Unassigned Trips</span>
          <div className={`text-2xl font-black font-mono mt-1 ${unassignedTrips.length === 0 ? 'text-emerald-600' : 'text-amber-600'}`}>
            {unassignedTrips.length}
          </div>
          <span className="text-xs text-slate-500 mt-0.5 block">
            {assignedTrips.length} / {allTrips.length} Trips Covered
          </span>
        </div>
      </div>

      {/* Stop-Skipping Policy Settings Panel */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 mb-8 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
              <Settings className="w-4 h-4 text-navy-900" />
              <span>Campus Stop-Skipping Operational Policy</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Governs whether drivers are authorized to bypass intermediate stops with 0 confirmed bookings
            </p>
          </div>

          <button
            onClick={handleSavePolicies}
            disabled={savingPolicy}
            className="px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold flex items-center gap-1.5 transition disabled:opacity-50"
          >
            <Check className="w-3.5 h-3.5" />
            <span>{savingPolicy ? 'Saving...' : 'Save Policy Changes'}</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mt-4">
          <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-200">
            <div>
              <div className="font-semibold text-xs text-slate-900">Allow Stop Skipping</div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                If enabled, stops with 0 confirmed passengers display "Eligible to skip" after cutoff.
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                checked={policies.allow_stop_skipping}
                onChange={(e) =>
                  setPolicies((prev) => ({ ...prev, allow_stop_skipping: e.target.checked }))
                }
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-slate-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-navy-900"></div>
            </label>
          </div>

          <div className="flex items-center justify-between p-4 bg-slate-50 rounded-xl border border-slate-200">
            <div>
              <div className="font-semibold text-xs text-slate-900">Booking Cutoff Window</div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Minutes before scheduled pickup time when zero-passenger skipping becomes eligible.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="0"
                max="120"
                value={policies.booking_cutoff_minutes}
                onChange={(e) =>
                  setPolicies((prev) => ({
                    ...prev,
                    booking_cutoff_minutes: parseInt(e.target.value || '0', 10),
                  }))
                }
                className="w-20 px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-mono font-bold text-center focus:outline-none focus:ring-1 focus:ring-navy-900"
              />
              <span className="text-xs text-slate-500">mins</span>
            </div>
          </div>
        </div>
      </div>

      {/* Driver Roster Table */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 mb-8 shadow-2xs">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-navy-900" />
              <span>Campus Driver Roster &amp; Designations</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Update pending driver profiles with real staff details, configure routes/buses, and manage activation status
            </p>
          </div>
          <span className="text-xs font-mono font-bold bg-slate-100 text-slate-700 px-3 py-1 rounded-full">
            {drivers.length} Driver{drivers.length === 1 ? '' : 's'}
          </span>
        </div>

        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading driver roster...</div>
        ) : drivers.length === 0 ? (
          <div className="py-12 text-center text-xs text-slate-500">No driver accounts configured.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                <tr>
                  <th className="py-3 px-4">ID &amp; Driver Profile</th>
                  <th className="py-3 px-4">License &amp; Login</th>
                  <th className="py-3 px-4">Designated Route</th>
                  <th className="py-3 px-4">Assigned Bus</th>
                  <th className="py-3 px-4">Assigned Trips</th>
                  <th className="py-3 px-4">Duty Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {drivers.map((d) => {
                  const needsDetails = isGenericDriverPlaceholder(d.full_name);
                  return (
                  <tr key={d.driver_id || d.id} className="hover:bg-slate-50/80">
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-bold px-1.5 py-0.5 rounded bg-navy-900 text-white text-[10px]">
                          {d.driver_code || `#${d.driver_id || d.id}`}
                        </span>
                        {needsDetails ? (
                          <span className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2 py-0.5 rounded">
                            Pending Staff Profile — Complete Details
                          </span>
                        ) : (
                          <span className="font-bold text-slate-900 text-sm">{d.full_name}</span>
                        )}
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {d.email || 'Email pending'} • {d.phone || d.contact_number || 'Phone pending'}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-mono font-semibold text-slate-700">
                        {d.license_number || <span className="text-slate-400 italic font-sans font-normal">Pending entry</span>}
                      </div>
                      <div className="mt-1">
                        {d.account_status === 'active' ? (
                          <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                            Login Active
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200 text-[10px] font-semibold">
                            Pending First-Login Setup
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      {d.assigned_route_id ? (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-navy-50 text-navy-900 font-bold border border-navy-200">
                          <MapPin className="w-3 h-3 text-kleRed" />
                          <span>{d.assigned_route_code} — {d.assigned_route_name}</span>
                        </span>
                      ) : (
                        <span className="text-slate-400 italic">Unassigned</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-slate-700">
                      {d.assigned_bus_number ? (
                        <span className="font-semibold">{d.assigned_bus_number}</span>
                      ) : (
                        <span className="text-slate-400 italic font-sans">Unassigned</span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-bold text-slate-800">
                      {(d.assigned_trips_count ?? d.assigned_trip_count ?? 0)} Trips
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        onClick={() => handleToggleStatus(d)}
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold border transition ${
                          d.is_active
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-200 hover:bg-emerald-200'
                            : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                        }`}
                      >
                        {d.is_active ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-1.5 whitespace-nowrap">
                      <button
                        onClick={() => openEditModal(d)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg font-semibold text-xs transition ${
                          needsDetails
                            ? 'bg-amber-100 hover:bg-amber-200 text-amber-900'
                            : 'bg-slate-100 hover:bg-slate-200 text-slate-800'
                        }`}
                        title="Edit driver profile details"
                      >
                        <Edit2 className="w-3 h-3" />
                        <span>{needsDetails ? 'Complete Profile' : 'Edit'}</span>
                      </button>
                      <button
                        onClick={() => openAssignModal(d)}
                        className="px-2.5 py-1 rounded-lg bg-navy-900 hover:bg-navy-800 text-white font-semibold text-xs transition"
                      >
                        Assign Route
                      </button>
                      <button
                        onClick={() => handleGenerateToken(d)}
                        className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-semibold text-xs transition"
                        title="Issue one-time setup/reset token"
                      >
                        <KeyRound className="w-3 h-3" />
                      </button>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Scheduled Trips Allocation (Assigned & Unassigned) */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
          <div>
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
              <CalendarClock className="w-4 h-4 text-navy-900" />
              <span>Scheduled Trip Allocation</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Assign or reassign drivers and buses per trip with automatic overlapping-schedule protection
            </p>
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 text-xs font-semibold">
            <button
              onClick={() => setTripTab('unassigned')}
              className={`px-3 py-1.5 rounded-lg transition ${
                tripTab === 'unassigned' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Unassigned ({unassignedTrips.length})
            </button>
            <button
              onClick={() => setTripTab('assigned')}
              className={`px-3 py-1.5 rounded-lg transition ${
                tripTab === 'assigned' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Assigned ({assignedTrips.length})
            </button>
            <button
              onClick={() => setTripTab('all')}
              className={`px-3 py-1.5 rounded-lg transition ${
                tripTab === 'all' ? 'bg-navy-900 text-white' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Trips ({allTrips.length})
            </button>
          </div>
        </div>

        {displayedTrips.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200">
            {tripTab === 'unassigned'
              ? 'All scheduled trips currently have an assigned driver and bus.'
              : 'No trips found under this filter.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {displayedTrips.map((t) => (
              <div
                key={t.id}
                className={`p-4 rounded-xl border shadow-2xs text-xs flex flex-col justify-between gap-3 ${
                  t.driver_id ? 'bg-white border-slate-200' : 'bg-amber-50/40 border-amber-200'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between pb-2 border-b border-slate-100 mb-2">
                    <span className="font-mono font-bold px-2 py-0.5 rounded bg-navy-900 text-white text-[11px]">
                      {t.trip_code}
                    </span>
                    <span className="font-mono font-bold text-slate-700">
                      {t.departure_time} &rarr; {t.arrival_time}
                    </span>
                  </div>
                  <div className="font-semibold text-slate-900">{t.trip_name}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    Route: <strong>{t.route_code} — {t.route_name}</strong> ({t.operating_days})
                  </div>
                  <div className="text-[11px] text-slate-600 mt-1.5 space-y-0.5">
                    <div>
                      Driver:{' '}
                      {t.driver_name ? (
                        <strong className="text-emerald-700">{t.driver_name}</strong>
                      ) : (
                        <span className="text-amber-700 font-semibold">Unassigned</span>
                      )}
                    </div>
                    <div>
                      Bus:{' '}
                      <strong className="font-mono text-slate-800">{t.bus_number || 'Unassigned'}</strong>
                    </div>
                  </div>
                </div>

                <button
                  onClick={() => openTripAssignModal(t)}
                  className="w-full py-1.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white font-semibold text-xs transition"
                >
                  {t.driver_id ? 'Change Driver / Bus' : 'Assign Driver & Bus'}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Administrative Change Audit History */}
      {auditLogs.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 mt-8 shadow-2xs text-xs">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900">
              Administrative Change Audit Log
            </h3>
            <span className="text-[11px] font-semibold text-slate-500">
              Live Sync: {realtimeConnected ? 'Connected' : 'Reconnecting'}
            </span>
          </div>
          <div className="space-y-2 max-h-64 overflow-y-auto">
            {auditLogs.slice(0, 12).map((log) => (
              <div key={log.id} className="p-3 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono font-bold text-[10px] px-1.5 py-0.5 rounded bg-navy-900 text-white mr-2">
                    {log.action_type}
                  </span>
                  <span className="font-semibold text-slate-900">{log.summary}</span>
                  <span className="text-slate-500 ml-2">by {log.admin_name || 'Admin'}</span>
                </div>
                <span className="font-mono text-[11px] text-slate-400">
                  {new Date(log.created_at).toLocaleString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODAL 1: Add Driver Account */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-navy-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <UserPlus className="w-5 h-5 text-navy-900" />
                <span>Add Driver Account</span>
              </h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAddDriver} className="p-6 space-y-4 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Full Name or Driver Slot Label *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Driver 11 or actual staff name"
                  value={addForm.full_name}
                  onChange={(e) => setAddForm({ ...addForm, full_name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-navy-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">University Email *</label>
                  <input
                    type="email"
                    required
                    placeholder="driver11@kletech.ac.in"
                    value={addForm.email}
                    onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-navy-900"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">
                    Password <span className="text-slate-400 font-normal">(optional)</span>
                  </label>
                  <input
                    type="password"
                    minLength={8}
                    placeholder="Leave blank for token setup"
                    value={addForm.password}
                    onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-navy-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Commercial License (optional)</label>
                  <input
                    type="text"
                    placeholder="Enter actual license number"
                    value={addForm.license_number}
                    onChange={(e) => setAddForm({ ...addForm, license_number: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono focus:outline-none focus:ring-1 focus:ring-navy-900"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Phone Number (optional)</label>
                  <input
                    type="text"
                    placeholder="Actual contact number"
                    value={addForm.phone}
                    onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-navy-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Designated Route</label>
                  <select
                    value={addForm.assigned_route_id}
                    onChange={(e) => setAddForm({ ...addForm, assigned_route_id: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-50 focus:outline-none focus:ring-1 focus:ring-navy-900"
                  >
                    <option value="">-- Unassigned --</option>
                    {routes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.route_code} — {r.route_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Assigned Bus</label>
                  <select
                    value={addForm.assigned_bus_id}
                    onChange={(e) => setAddForm({ ...addForm, assigned_bus_id: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-50 focus:outline-none focus:ring-1 focus:ring-navy-900 font-mono"
                  >
                    <option value="">-- Unassigned --</option>
                    {buses.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.bus_number} ({b.total_seats || b.capacity || 50} Seats)
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="auto_assign"
                  checked={addForm.auto_assign_trips}
                  onChange={(e) => setAddForm({ ...addForm, auto_assign_trips: e.target.checked })}
                  className="rounded text-navy-900"
                />
                <label htmlFor="auto_assign" className="text-slate-600">
                  Automatically allocate non-conflicting trips on designated route
                </label>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white font-semibold shadow-sm"
                >
                  Create Driver Profile
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Edit Driver Profile */}
      {showEditModal && (
        <div className="fixed inset-0 z-50 bg-navy-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-lg shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Edit Driver Profile</h3>
                <p className="text-xs text-slate-500 mt-0.5 font-mono">{editForm.driver_code}</p>
              </div>
              <button onClick={() => setShowEditModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleEditSubmit} className="p-6 space-y-4 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Driver Full Name *</label>
                <input
                  type="text"
                  required
                  value={editForm.full_name}
                  onChange={(e) => setEditForm({ ...editForm, full_name: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-navy-900"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">University Email *</label>
                <input
                  type="email"
                  required
                  value={editForm.email}
                  onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-navy-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Commercial License No.</label>
                  <input
                    type="text"
                    value={editForm.license_number}
                    onChange={(e) => setEditForm({ ...editForm, license_number: e.target.value })}
                    placeholder="Pending entry"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono focus:outline-none focus:ring-1 focus:ring-navy-900"
                  />
                </div>
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Contact Phone</label>
                  <input
                    type="text"
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    placeholder="Pending entry"
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:outline-none focus:ring-1 focus:ring-navy-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 items-center">
                <div>
                  <label className="font-semibold text-slate-700 block mb-1">Experience (Years)</label>
                  <input
                    type="number"
                    min="0"
                    max="50"
                    value={editForm.experience_years}
                    onChange={(e) => setEditForm({ ...editForm, experience_years: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono focus:outline-none focus:ring-1 focus:ring-navy-900"
                  />
                </div>
                <div className="flex items-center gap-2 pt-5">
                  <input
                    type="checkbox"
                    id="edit_is_active"
                    checked={editForm.is_active}
                    onChange={(e) => setEditForm({ ...editForm, is_active: e.target.checked })}
                    className="rounded text-navy-900"
                  />
                  <label htmlFor="edit_is_active" className="font-semibold text-slate-700">
                    Active for Duty &amp; Login
                  </label>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white font-semibold shadow-sm"
                >
                  Save Profile Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 3: Assign Designated Route & Bus */}
      {showAssignModal && selectedDriverForAssign && (
        <div className="fixed inset-0 z-50 bg-navy-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Assign Designated Route</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Driver: <strong className="text-slate-800">{selectedDriverForAssign.full_name}</strong> ({selectedDriverForAssign.driver_code})
                </p>
              </div>
              <button onClick={() => setShowAssignModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleAssignSubmit} className="p-6 space-y-4 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Designated Route *</label>
                <select
                  required
                  value={assignForm.route_id}
                  onChange={(e) => setAssignForm({ ...assignForm, route_id: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-50 focus:outline-none focus:ring-1 focus:ring-navy-900"
                >
                  <option value="">-- Select Route --</option>
                  {routes.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.route_code} — {r.route_name} ({r.start_point})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Assigned Bus</label>
                <select
                  value={assignForm.bus_id}
                  onChange={(e) => setAssignForm({ ...assignForm, bus_id: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-50 font-mono focus:outline-none focus:ring-1 focus:ring-navy-900"
                >
                  <option value="">-- Keep Current / Unassigned --</option>
                  {buses.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.bus_number} ({b.total_seats || b.capacity || 50} Seats)
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2 pt-2">
                <input
                  type="checkbox"
                  id="assign_trips"
                  checked={assignForm.assign_all_route_trips}
                  onChange={(e) =>
                    setAssignForm({ ...assignForm, assign_all_route_trips: e.target.checked })
                  }
                  className="rounded text-navy-900"
                />
                <label htmlFor="assign_trips" className="text-slate-600">
                  Assign non-conflicting scheduled trips on this route to this driver
                </label>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAssignModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white font-semibold shadow-sm"
                >
                  Confirm Designation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 4: Assign Driver & Bus to Individual Scheduled Trip */}
      {showTripAssignModal && selectedTripForAssign && (
        <div className="fixed inset-0 z-50 bg-navy-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Assign Trip Driver &amp; Bus</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {selectedTripForAssign.trip_code} • {selectedTripForAssign.route_code} ({selectedTripForAssign.departure_time} &rarr; {selectedTripForAssign.arrival_time})
                </p>
              </div>
              <button onClick={() => setShowTripAssignModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleTripAssignSubmit} className="p-6 space-y-4 text-xs">
              <div>
                <label className="font-semibold text-slate-700 block mb-1">Authorized Driver</label>
                <select
                  value={tripAssignForm.driver_id}
                  onChange={(e) => setTripAssignForm({ ...tripAssignForm, driver_id: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-50 focus:outline-none focus:ring-1 focus:ring-navy-900"
                >
                  <option value="">-- Unassigned --</option>
                  {drivers
                    .filter((d) => d.is_active)
                    .map((d) => (
                      <option key={d.driver_id || d.id} value={d.driver_id || d.id}>
                        {d.driver_code} — {d.full_name} {d.assigned_route_code ? `(${d.assigned_route_code})` : '(No Fixed Route)'}
                      </option>
                    ))}
                </select>
              </div>

              <div>
                <label className="font-semibold text-slate-700 block mb-1">Assigned Bus</label>
                <select
                  value={tripAssignForm.bus_id}
                  onChange={(e) => setTripAssignForm({ ...tripAssignForm, bus_id: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-slate-50 font-mono focus:outline-none focus:ring-1 focus:ring-navy-900"
                >
                  <option value="">-- Unassigned --</option>
                  {buses.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.bus_number} ({b.total_seats || b.capacity || 50} Seats)
                    </option>
                  ))}
                </select>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowTripAssignModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white font-semibold shadow-sm"
                >
                  Save Trip Assignment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 5: One-Time Driver Setup Token */}
      {issuedTokenInfo && (
        <div className="fixed inset-0 z-50 bg-navy-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-2xl p-6 text-xs space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">One-Time Driver Setup Token</h3>
              <button onClick={() => setIssuedTokenInfo(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-slate-600">
              Share this single-use setup token with <strong>{issuedTokenInfo.name}</strong> ({issuedTokenInfo.code} • {issuedTokenInfo.email}) so they can set their own password on the login portal:
            </p>
            <div className="p-3 rounded-xl bg-slate-900 text-amber-300 font-mono text-center text-base font-bold tracking-widest">
              {issuedTokenInfo.token}
            </div>
            {issuedTokenInfo.expiresAt && (
              <p className="text-[11px] text-slate-400">
                Expires: {new Date(issuedTokenInfo.expiresAt).toLocaleString()}
              </p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
