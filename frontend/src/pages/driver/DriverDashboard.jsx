import React, { useEffect, useState, useCallback } from 'react';
import { useAuth } from '../../context/AuthContext';
import { driverAPI } from '../../services/api';
import { useRealtimeSync } from '../../services/socket';
import {
  Bus,
  MapPin,
  Clock,
  AlertCircle,
  ShieldCheck,
  CheckCircle2,
  User,
  Users,
  Navigation,
  RefreshCw,
  Eye,
  Check,
  Calendar,
  AlertTriangle,
  ArrowRight,
  Sparkles,
} from 'lucide-react';

export default function DriverDashboard() {
  const { user } = useAuth();

  // State
  const [profile, setProfile] = useState(null);
  const [trips, setTrips] = useState([]);
  const [selectedTripId, setSelectedTripId] = useState(null);
  const [travelDate, setTravelDate] = useState(() => new Date().toISOString().split('T')[0]);
  const [stopCountsData, setStopCountsData] = useState(null);
  const [passengers, setPassengers] = useState([]);
  const [selectedStopFilter, setSelectedStopFilter] = useState('ALL');
  const [showManifestModal, setShowManifestModal] = useState(false);
  const [loading, setLoading] = useState(true);
  const [tripLoading, setTripLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [notice, setNotice] = useState(null);

  // Load Driver Profile & Assigned Trips
  const loadDriverOverview = useCallback(async () => {
    try {
      setLoading(true);
      const [profileRes, tripsRes] = await Promise.all([
        driverAPI.getProfile().catch(() => ({ data: { success: false } })),
        driverAPI.getAssignedTrips().catch(() => ({ data: { success: false, data: [] } })),
      ]);

      if (profileRes.data?.success) {
        setProfile(profileRes.data.data);
      }
      if (tripsRes.data?.success && tripsRes.data.data) {
        setTrips(tripsRes.data.data);
        if (tripsRes.data.data.length > 0 && !selectedTripId) {
          setSelectedTripId(tripsRes.data.data[0].id);
        }
      }
    } catch (err) {
      console.error('Failed to load driver overview:', err);
    } finally {
      setLoading(false);
    }
  }, [selectedTripId]);

  useEffect(() => {
    loadDriverOverview();
  }, [loadDriverOverview]);

  // Load Stop-Wise Counts & Passengers for Selected Trip
  const loadTripDetails = useCallback(async () => {
    if (!selectedTripId) return;
    setTripLoading(true);
    try {
      const [stopsRes, paxRes] = await Promise.all([
        driverAPI.getTripStopCounts(selectedTripId, travelDate).catch(() => ({ data: { success: false } })),
        driverAPI.getTripPassengers(selectedTripId, travelDate).catch(() => ({ data: { success: false } })),
      ]);

      if (stopsRes.data?.success) {
        setStopCountsData(stopsRes.data);
      }
      if (paxRes.data?.success) {
        setPassengers(paxRes.data.data || []);
      }
    } catch (err) {
      console.error('Failed to load trip stops or passengers:', err);
    } finally {
      setTripLoading(false);
    }
  }, [selectedTripId, travelDate]);

  useEffect(() => {
    loadTripDetails();
  }, [loadTripDetails]);

  const { connected: realtimeConnected } = useRealtimeSync(
    ['driver:passengers-updated', 'driver:assignment-updated', 'availability:updated'],
    (eventName) => {
      loadDriverOverview();
      loadTripDetails();
      if (eventName === 'driver:assignment-updated') {
        setNotice({ type: 'success', text: 'Your route or trip assignment was updated by Administration.' });
      }
    }
  );

  const isPlaceholderName = !profile?.full_name || /^Driver\s+\d+$/i.test(profile.full_name.trim());
  const displayDriverName = isPlaceholderName
    ? `Pending Driver Profile (${profile?.driver_code || 'Unassigned'})`
    : profile.full_name;

  // Handle Mark Boarding Complete
  const handleMarkBoarding = async (stopId, expectedCount) => {
    setActionLoading(true);
    try {
      const res = await driverAPI.recordBoarding(selectedTripId, stopId, {
        actual_count: expectedCount,
        travel_date: travelDate,
      });
      if (res.data?.success) {
        setNotice({ type: 'success', text: `Boarding recorded successfully for Stop #${stopId}.` });
        loadTripDetails();
      }
    } catch (err) {
      setNotice({ type: 'error', text: err.response?.data?.message || 'Failed to record boarding.' });
    } finally {
      setActionLoading(false);
      setTimeout(() => setNotice(null), 4000);
    }
  };

  const selectedTrip = trips.find((t) => t.id === selectedTripId);

  // Derived counts and stop list for dynamic synchronization
  const currentStops = stopCountsData?.stops || stopCountsData?.data || [];
  const totalConfirmedPax =
    stopCountsData?.total_confirmed_passengers ??
    stopCountsData?.totalConfirmed ??
    passengers.length;
  const tripTotalSeats = Number(selectedTrip?.total_seats || selectedTrip?.capacity) || 50;
  const tripAvailableSeats = Math.max(0, tripTotalSeats - totalConfirmedPax);

  // Filter passengers if stop filter is applied
  const filteredPassengers = selectedStopFilter === 'ALL'
    ? passengers
    : passengers.filter((p) => p.stop_id === Number(selectedStopFilter) || p.pickup_stop_id === Number(selectedStopFilter));

  return (
    <div className="flex-1 bg-slate-50 py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      {/* Driver Header Banner */}
      <div className="bg-gradient-to-r from-navy-950 via-navy-900 to-slate-900 text-white rounded-2xl p-6 sm:p-8 mb-8 shadow-md border border-navy-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-amber-500 flex items-center justify-center text-white shrink-0 shadow-lg">
              <Bus className="w-8 h-8" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs uppercase px-2.5 py-0.5 rounded bg-navy-800 text-amber-300 font-semibold border border-navy-700">
                  Campus Driver Operations
                </span>
                <span className="text-xs text-slate-400">Dr. M. S. Sheshgiri Campus</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-extrabold mt-1 text-white tracking-tight">
                {displayDriverName}
                {profile?.driver_code && (
                  <span className="ml-2.5 text-sm font-mono font-bold px-2.5 py-0.5 rounded-lg bg-navy-800 text-amber-300 border border-navy-700 align-middle">
                    {profile.driver_code}
                  </span>
                )}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-1">
                Designated Route:{' '}
                <span className="font-bold text-amber-300">
                  {profile?.assigned_route_code ? `${profile.assigned_route_code} — ${profile.assigned_route_name}` : 'Unassigned Route'}
                </span>{' '}
                • Bus:{' '}
                <span className="font-mono text-white font-semibold">
                  {profile?.assigned_bus_number || 'Unassigned'}
                </span>{' '}
                • License:{' '}
                <span className="font-mono text-white">{profile?.license_number || 'Pending Entry'}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row gap-3">
            <div className="bg-navy-950/80 p-3.5 rounded-xl border border-navy-800 text-xs text-slate-300 min-w-[200px]">
              <span className="text-slate-400 block mb-1">Authorization Status:</span>
              {profile?.is_active === 0 || profile?.is_active === false ? (
                <div className="flex items-center gap-2 text-red-400 font-bold text-sm">
                  <span className="w-2.5 h-2.5 rounded-full bg-red-400"></span>
                  <span>Inactive / Suspended</span>
                </div>
              ) : (
                <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span>
                  <span>Active &amp; Authorized</span>
                </div>
              )}
              <span className="text-[11px] text-slate-400 mt-1 block">
                {trips.length} Trip{trips.length === 1 ? '' : 's'} Assigned •{' '}
                <span className={realtimeConnected ? 'text-emerald-400' : 'text-amber-300'}>
                  {realtimeConnected ? 'Live Sync On' : 'Reconnecting...'}
                </span>
              </span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="date"
                value={travelDate}
                onChange={(e) => setTravelDate(e.target.value)}
                className="bg-navy-950 border border-navy-700 text-white text-xs px-3 py-2 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 font-mono"
              />
              <button
                onClick={() => {
                  loadDriverOverview();
                  loadTripDetails();
                }}
                disabled={loading || tripLoading}
                className="p-2.5 bg-navy-800 hover:bg-navy-700 text-slate-200 rounded-xl transition border border-navy-700 flex items-center gap-1.5 text-xs font-semibold"
                title="Refresh Trip Data"
              >
                <RefreshCw className={`w-4 h-4 ${tripLoading ? 'animate-spin' : ''}`} />
              </button>
            </div>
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
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            ) : (
              <AlertCircle className="w-4 h-4 text-red-600" />
            )}
            <span className="font-semibold">{notice.text}</span>
          </div>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Assigned Trips Selector & Route Policy */}
        <div className="lg:col-span-4 space-y-6">
          {/* Trip Selector Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 flex items-center gap-1.5">
                <Clock className="w-4 h-4 text-navy-900" />
                <span>My Authorized Trips ({trips.length})</span>
              </h3>
            </div>

            {loading ? (
              <div className="py-8 text-center text-xs text-slate-400">Loading trips...</div>
            ) : trips.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-500 bg-slate-50 rounded-xl border border-dashed border-slate-200 p-4">
                <Bus className="w-6 h-6 text-slate-300 mx-auto mb-2" />
                <p className="font-semibold">No trips assigned to your account.</p>
                <p className="text-[11px] text-slate-400 mt-1">
                  Contact Campus Transport Office for schedule allocation.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {trips.map((trip) => {
                  const isSelected = trip.id === selectedTripId;
                  return (
                    <button
                      key={trip.id}
                      onClick={() => setSelectedTripId(trip.id)}
                      className={`w-full text-left p-3.5 rounded-xl border transition flex items-center justify-between ${
                        isSelected
                          ? 'bg-navy-900 text-white border-navy-900 shadow-sm'
                          : 'bg-white text-slate-800 border-slate-200 hover:border-slate-300 hover:bg-slate-50/80'
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span
                          className={`font-mono font-bold text-xs px-2 py-1 rounded ${
                            isSelected ? 'bg-amber-500 text-navy-950 font-black' : 'bg-slate-100 text-navy-900'
                          }`}
                        >
                          {trip.trip_code}
                        </span>
                        <div>
                          <div className="font-semibold text-xs leading-tight">
                            {trip.trip_name || `${trip.route_code} Scheduled Service`}
                          </div>
                          <div
                            className={`text-[11px] mt-0.5 ${
                              isSelected ? 'text-slate-300' : 'text-slate-500'
                            }`}
                          >
                            {trip.departure_time} &rarr; {trip.arrival_time}
                          </div>
                          <div className="flex items-center gap-1.5 mt-1.5">
                            <span
                              className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${
                                isSelected
                                  ? 'bg-amber-400/20 text-amber-300 border border-amber-400/30'
                                  : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              }`}
                            >
                              {trip.confirmed_passengers || 0} Booked
                            </span>
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded ${
                                isSelected
                                  ? 'bg-white/10 text-slate-300'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {Math.max(0, (Number(trip.total_seats) || 50) - Number(trip.confirmed_passengers || 0))} Available
                            </span>
                          </div>
                        </div>
                      </div>
                      <ArrowRight className={`w-4 h-4 ${isSelected ? 'text-amber-400' : 'text-slate-300'}`} />
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Operational Policy Card */}
          <div className="bg-slate-100/80 rounded-2xl border border-slate-200 p-5 text-xs text-slate-700">
            <h4 className="font-bold text-slate-900 uppercase tracking-wider text-[11px] mb-2 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-navy-900" />
              <span>Campus Transport Policy</span>
            </h4>
            <div className="space-y-2 text-[11px] leading-relaxed">
              <p>
                • <strong>Stop-Skipping Rules:</strong> Drivers may only bypass stops if zero confirmed passengers are booked AND cutoff time (
                {stopCountsData?.policies?.booking_cutoff_minutes || 15} mins prior) has passed.
              </p>
              <p>
                • <strong>Strict Route Assignment:</strong> You are authorized strictly for{' '}
                <strong>{profile?.assigned_route_code || 'assigned'}</strong> trips. Non-assigned routes will not appear.
              </p>
              <p>
                • <strong>Boarding Verification:</strong> Click "Mark Boarding Completed" after picking up students at each stop.
              </p>
            </div>
          </div>
        </div>

        {/* Right Column: Stop-Wise Passenger Count & Manifest */}
        <div className="lg:col-span-8 space-y-6">
          {tripLoading ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-xs text-slate-400">
              Loading stop-wise passenger data...
            </div>
          ) : !selectedTrip ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-xs text-slate-400">
              Select an authorized trip from the left panel to inspect stop-wise passenger counts.
            </div>
          ) : (
            <>
              {/* Trip Summary Header Card */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-xs px-2.5 py-1 rounded bg-navy-900 text-white">
                        #{selectedTrip.id} • {selectedTrip.trip_code}
                      </span>
                      <h2 className="text-lg font-bold text-slate-900">
                        {selectedTrip.trip_name}
                      </h2>
                      {selectedTrip.operating_days === 'Saturday Only' && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-red-100 text-red-800">
                          Saturday Service
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      Route: <strong className="text-slate-800">{selectedTrip.route_code} — {selectedTrip.route_name}</strong>{' '}
                      ({selectedTrip.start_point} &rarr; {selectedTrip.destination}) • Date:{' '}
                      <strong className="font-mono text-slate-800">{travelDate}</strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-4">
                    <div className="text-right">
                      <div className="text-2xl font-black text-navy-950 font-mono">
                        {totalConfirmedPax}
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Total Confirmed
                      </span>
                    </div>

                    <div className="text-right pl-3 border-l border-slate-200">
                      <div className="text-2xl font-black text-emerald-600 font-mono">
                        {tripAvailableSeats}
                      </div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
                        Available Seats
                      </span>
                    </div>

                    <button
                      onClick={() => setShowManifestModal(true)}
                      className="px-3.5 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition"
                    >
                      <Users className="w-3.5 h-3.5" />
                      <span>Passenger List</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-4 text-xs">
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">Departure / Arrival</span>
                    <strong className="text-slate-900 font-mono">{selectedTrip.departure_time} &rarr; {selectedTrip.arrival_time}</strong>
                  </div>
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">Assigned Bus</span>
                    <strong className="text-slate-900 font-mono">{selectedTrip.bus_number || 'Unassigned'}</strong>
                  </div>
                  <div className="p-2.5 bg-slate-50 rounded-xl border border-slate-100">
                    <span className="text-[10px] font-bold uppercase text-slate-400 block">Bus Capacity</span>
                    <strong className="text-slate-900 font-mono">{tripTotalSeats} ({tripAvailableSeats} Free)</strong>
                  </div>
                  <div className="p-2.5 bg-pink-50/70 rounded-xl border border-pink-100">
                    <span className="text-[10px] font-bold uppercase text-pink-600 block">Female Students</span>
                    <strong className="text-pink-900 font-mono">
                      {stopCountsData?.female_passenger_count ?? selectedTrip.female_passenger_count ?? 0}
                    </strong>
                  </div>
                  <div className="p-2.5 bg-blue-50/70 rounded-xl border border-blue-100">
                    <span className="text-[10px] font-bold uppercase text-blue-600 block">Male Students</span>
                    <strong className="text-blue-900 font-mono">
                      {stopCountsData?.male_passenger_count ?? selectedTrip.male_passenger_count ?? 0}
                    </strong>
                  </div>
                  <div className="p-2.5 bg-amber-50/70 rounded-xl border border-amber-100">
                    <span className="text-[10px] font-bold uppercase text-amber-700 block">Faculty Reserved</span>
                    <strong className="text-amber-900 font-mono">
                      {stopCountsData?.faculty_passenger_count ?? selectedTrip.faculty_passenger_count ?? 0} / 5
                    </strong>
                  </div>
                </div>
              </div>

              {/* Stop-Wise Sequential Passenger Table */}
              <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
                  <div>
                    <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
                      <MapPin className="w-4 h-4 text-kleRed" />
                      <span>Sequential Pickup Stops &amp; Passenger Manifest</span>
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Actual database aggregate counts ({travelDate}) for each route stop in travel order
                    </p>
                  </div>

                  {stopCountsData?.policies?.allow_stop_skipping && (
                    <span className="text-[11px] px-2.5 py-1 rounded-full bg-blue-50 text-blue-700 font-semibold border border-blue-200">
                      Stop-Skipping Active (Cutoff: {stopCountsData.policies.booking_cutoff_minutes}m)
                    </span>
                  )}
                </div>

                {currentStops.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    No stops sequenced for this route.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {currentStops.map((stop, index) => {
                      const count = stop.confirmed_passengers ?? stop.confirmed_count ?? 0;
                      const hasPassengers = count > 0;
                      const isCompleted = stop.is_boarding_completed || stop.boarding_status === 'completed';
                      const isLastStop = index === currentStops.length - 1;
                      const isEligibleToSkip = stop.can_skip || stop.eligible_to_skip;

                      // Status styles
                      let badgeStyle = 'bg-slate-100 text-slate-600 border-slate-200';
                      if (isCompleted) {
                        badgeStyle = 'bg-emerald-100 text-emerald-800 border-emerald-200 font-bold';
                      } else if (hasPassengers) {
                        badgeStyle = 'bg-blue-100 text-blue-800 border-blue-200 font-bold';
                      } else if (isEligibleToSkip) {
                        badgeStyle = 'bg-amber-100 text-amber-800 border-amber-200 font-bold';
                      }

                      return (
                        <div
                          key={stop.stop_id}
                          className={`p-4 rounded-xl border transition ${
                            !hasPassengers && !isCompleted
                              ? 'bg-slate-50/60 border-slate-200/70 opacity-90'
                              : isCompleted
                              ? 'bg-emerald-50/30 border-emerald-200'
                              : 'bg-white border-slate-200 shadow-2xs'
                          }`}
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                            {/* Stop Info */}
                            <div className="flex items-start gap-3">
                              <span
                                className={`w-7 h-7 rounded-full flex items-center justify-center font-mono text-xs font-bold shrink-0 mt-0.5 ${
                                  isLastStop
                                    ? 'bg-kleRed text-white'
                                    : hasPassengers
                                    ? 'bg-navy-900 text-white'
                                    : 'bg-slate-200 text-slate-600'
                                }`}
                              >
                                {stop.stop_order}
                              </span>
                              <div>
                                <div className="font-bold text-sm text-slate-900 flex items-center gap-2">
                                  <span>{stop.stop_name}</span>
                                  {isLastStop && (
                                    <span className="text-[10px] font-semibold bg-red-100 text-red-800 px-1.5 py-0.5 rounded">
                                      Campus Destination
                                    </span>
                                  )}
                                </div>
                                {stop.landmark && (
                                  <p className="text-xs text-slate-400 mt-0.5">
                                    Landmark: {stop.landmark}
                                  </p>
                                )}
                                <span className="text-[11px] font-mono text-slate-500 mt-1 inline-block">
                                  Scheduled Time: <strong>{stop.scheduled_pickup_time || '—'}</strong>
                                </span>
                              </div>
                            </div>

                            {/* Passenger Count & Action */}
                            <div className="flex items-center justify-between sm:justify-end gap-4">
                              {/* Count Badge */}
                              <div className="text-right">
                                <div className="flex items-center gap-2">
                                  <span
                                    className={`font-mono text-xl font-black ${
                                      hasPassengers ? 'text-navy-950' : 'text-slate-400'
                                    }`}
                                  >
                                    {count}
                                  </span>
                                  <span className="text-xs text-slate-500">
                                    Student{count === 1 ? '' : 's'}
                                  </span>
                                </div>
                                <span className={`text-[10px] px-2 py-0.5 rounded border inline-block mt-0.5 ${badgeStyle}`}>
                                  {stop.status_label}
                                </span>
                              </div>

                              {/* Action: Mark Boarding */}
                              {!isLastStop && (
                                <div>
                                  {isCompleted ? (
                                    <span className="inline-flex items-center gap-1 text-emerald-600 text-xs font-bold px-3 py-1.5 rounded-lg bg-emerald-50 border border-emerald-200">
                                      <Check className="w-3.5 h-3.5" />
                                      Boarded ({stop.actual_boarding_count || count})
                                    </span>
                                  ) : (
                                    <button
                                      disabled={actionLoading}
                                      onClick={() => handleMarkBoarding(stop.stop_id, count)}
                                      className="px-3 py-1.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold transition disabled:opacity-50"
                                    >
                                      Mark Boarded
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>

      {/* Passenger Manifest Modal */}
      {showManifestModal && (
        <div className="fixed inset-0 z-50 bg-navy-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-3xl max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
            {/* Modal Header */}
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                  <Users className="w-5 h-5 text-navy-900" />
                  <span>Passenger Manifest — {selectedTrip?.trip_code}</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Travel Date: {travelDate} • Total Confirmed: {passengers.length}
                </p>
              </div>

              {/* Stop Filter Dropdown */}
              <div className="flex items-center gap-2">
                <select
                  value={selectedStopFilter}
                  onChange={(e) => setSelectedStopFilter(e.target.value)}
                  className="text-xs border border-slate-300 rounded-lg px-2.5 py-1.5 bg-slate-50 focus:outline-none focus:ring-1 focus:ring-navy-900"
                >
                  <option value="ALL">All Stops ({passengers.length})</option>
                  {currentStops.map((s) => {
                    const stopPax = s.confirmed_passengers ?? s.confirmed_count ?? 0;
                    return (
                      <option key={s.stop_id} value={s.stop_id}>
                        #{s.stop_order} {s.stop_name} ({stopPax})
                      </option>
                    );
                  })}
                </select>
                <button
                  onClick={() => setShowManifestModal(false)}
                  className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition"
                >
                  Close
                </button>
              </div>
            </div>

            {/* Modal Table Body */}
            <div className="p-6 overflow-y-auto flex-1">
              {filteredPassengers.length === 0 ? (
                <div className="py-12 text-center text-xs text-slate-400">
                  No confirmed passengers booked for this filter.
                </div>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase text-[10px]">
                    <tr>
                      <th className="py-2.5 px-3">#</th>
                      <th className="py-2.5 px-3">Student Name</th>
                      <th className="py-2.5 px-3">USN</th>
                      <th className="py-2.5 px-3">Gender / Category</th>
                      <th className="py-2.5 px-3">Pickup Stop</th>
                      <th className="py-2.5 px-3">Booking ID</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredPassengers.map((p, idx) => (
                      <tr key={p.booking_id || idx} className="hover:bg-slate-50/80">
                        <td className="py-2.5 px-3 font-mono text-slate-400">{idx + 1}</td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900">{p.student_name}</td>
                        <td className="py-2.5 px-3 font-mono text-slate-700">{p.usn}</td>
                        <td className="py-2.5 px-3">
                          <span
                            className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                              p.gender === 'female'
                                ? 'bg-pink-100 text-pink-800'
                                : 'bg-blue-100 text-blue-800'
                            }`}
                          >
                            {p.gender}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          <span className="font-medium text-slate-900">
                            #{p.stop_order} {p.stop_name}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 font-mono text-slate-500">#{p.booking_id}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
