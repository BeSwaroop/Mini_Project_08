import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { tripAPI, routeAPI, stopAPI, dsaAPI, bookingAPI, waitlistAPI, graphAPI } from '../../services/api';
import { useRealtimeSync } from '../../services/socket';
import {
  Bus,
  User,
  MapPin,
  Calendar,
  Clock,
  GraduationCap,
  ArrowRight,
  ArrowLeft,
  ArrowUpDown,
  Search,
  Filter,
  CheckCircle2,
  AlertCircle,
  Users,
  Route as RouteIcon,
  XCircle,
  Zap,
  X,
} from 'lucide-react';

export default function StudentDashboard() {
  const { user } = useAuth();
  const [routes, setRoutes] = useState([]);
  const [stops, setStops] = useState([]);
  const [loading, setLoading] = useState(true);

  // Search & Sorting Form State
  const [searchParams, setSearchParams] = useState({
    route_id: '',
    source_stop_id: '',
    destination_stop_id: '',
    travel_date: new Date().toISOString().split('T')[0],
    journey_direction: 'all', // 'all', 'morning_pickup', 'regular_return', 'saturday_return'
    sort_algorithm: 'merge_sort', // 'merge_sort' or 'quick_sort'
    sort_by: 'departure_time',     // 'departure_time', 'available_seats', 'route_code'
    sort_order: 'asc',
  });

  const [trips, setTrips] = useState([]);
  const [sortMetrics, setSortMetrics] = useState(null);
  const [searching, setSearching] = useState(false);

  // Student Active Records
  const [myBookings, setMyBookings] = useState([]);
  const [myWaitlists, setMyWaitlists] = useState([]);
  const [notification, setNotification] = useState({ type: '', message: '' });

  // Pickup Stop Booking Modal State
  const [bookingModal, setBookingModal] = useState({
    isOpen: false,
    trip: null,
    tripType: '',
    stops: [],
    selectedStopId: '',
    loadingStops: false,
    submitting: false,
  });

  // Shortest Path Widget
  const [pathFinder, setPathFinder] = useState({
    from: '',
    to: '',
    result: null,
    loading: false,
  });

  const studentProfile = user?.profile || {};
  const isFaculty = user?.role === 'faculty';
  const studentGender = (studentProfile.gender || 'male').toLowerCase();
  const studentCategory = isFaculty ? 'faculty' : (studentGender === 'female' ? 'female' : 'male');

  async function loadInitialData() {
    setLoading(true);
    try {
      const [routesRes, stopsRes, bookingsRes, waitlistsRes] = await Promise.allSettled([
        routeAPI.getAll(),
        stopAPI.getAll(),
        bookingAPI.getMyBookings(),
        waitlistAPI.getMyWaitlists(),
      ]);

      if (routesRes.status === 'fulfilled' && routesRes.value.data.success) {
        setRoutes(routesRes.value.data.data);
      }
      if (stopsRes.status === 'fulfilled' && stopsRes.value.data.success) {
        const stopList = stopsRes.value.data.data;
        setStops(stopList);
        if (stopList.length >= 2) {
          // Default: From Indal Main Gate (or stop 1) to KLE Tech Sheshgiri Campus (Stop 28)
          const campusStop = stopList.find((s) => s.stop_name?.includes('Campus') || s.stop_name?.includes('Sheshgiri')) || stopList[stopList.length - 1];
          const defaultOrigin = stopList.find((s) => s.id === 1) || stopList[0];
          const fromId = defaultOrigin.id;
          const toId = campusStop.id;
          setPathFinder((prev) => ({
            ...prev,
            from: fromId,
            to: toId,
            loading: true,
          }));
          // Trigger initial shortest path computation
          graphAPI.calculateShortestPath({
            source_stop_id: fromId,
            destination_stop_id: toId,
            metric: 'distance_km',
          }).then((res) => {
            if (res.data.success) {
              setPathFinder({ from: fromId, to: toId, result: res.data, loading: false });
            }
          }).catch((err) => {
            console.error('Initial shortest path failed:', err);
            setPathFinder((prev) => ({ ...prev, loading: false }));
          });
        }
      }
      if (bookingsRes.status === 'fulfilled' && bookingsRes.value.data.success) {
        setMyBookings(bookingsRes.value.data.data);
      }
      if (waitlistsRes.status === 'fulfilled' && waitlistsRes.value.data.success) {
        setMyWaitlists(waitlistsRes.value.data.data);
      }

      // Initial trip search
      executeSearch(searchParams);
    } catch (err) {
      console.error('Failed to load student dashboard:', err);
    } finally {
      setLoading(false);
    }
  }

  async function executeSearch(paramsToUse) {
    setSearching(true);
    try {
      const res = await dsaAPI.searchAndSort(paramsToUse || searchParams);
      if (res.data.success) {
        setTrips(res.data.data);
        setSortMetrics(res.data.dsa?.metrics || null);
      }
    } catch (err) {
      console.error('Trip search error:', err);
    } finally {
      setSearching(false);
    }
  }

  useEffect(() => {
    loadInitialData();
  }, []);

  const { connected: realtimeConnected } = useRealtimeSync(
    ['availability:updated', 'booking:updated', 'user:booking-changed', 'user:waitlist-updated'],
    () => {
      executeSearch(searchParams);
      bookingAPI.getMyBookings().then((r) => {
        if (r.data?.success) setMyBookings(r.data.data);
      }).catch(() => {});
      waitlistAPI.getMyWaitlists().then((r) => {
        if (r.data?.success) setMyWaitlists(r.data.data);
      }).catch(() => {});
    }
  );

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    executeSearch(searchParams);
  };

  const handleInitiateBooking = async (trip, tripType) => {
    const direction = searchParams.journey_direction === 'all' ? (tripType || 'morning_pickup') : searchParams.journey_direction;
    setBookingModal({
      isOpen: true,
      trip,
      tripType: direction,
      stops: [],
      selectedStopId: '',
      loadingStops: true,
      submitting: false,
    });

    try {
      const res = await routeAPI.getById(trip.route_id);
      if (res.data?.success && res.data.data?.stops) {
        const routeStops = res.data.data.stops;
        const preferred = routeStops.find(
          (s) => Number(s.stop_id) === Number(studentProfile.default_pickup_stop_id)
        );
        const defaultStop = preferred?.stop_id || routeStops[0]?.stop_id || '';
        setBookingModal((prev) => ({
          ...prev,
          stops: routeStops,
          selectedStopId: defaultStop,
          loadingStops: false,
        }));
      } else {
        setBookingModal((prev) => ({ ...prev, loadingStops: false }));
      }
    } catch (e) {
      console.error('Failed to load route stops:', e);
      setBookingModal((prev) => ({ ...prev, loadingStops: false }));
    }
  };

  const handleConfirmBooking = async () => {
    if (!bookingModal.trip) return;
    setBookingModal((prev) => ({ ...prev, submitting: true }));
    setNotification({ type: '', message: '' });

    try {
      const res = await bookingAPI.bookSeat({
        trip_id: bookingModal.trip.id,
        travel_date: searchParams.travel_date,
        journey_direction: bookingModal.tripType,
        pickup_stop_id: bookingModal.selectedStopId ? Number(bookingModal.selectedStopId) : null,
      });

      if (res.data.success) {
        const stopName = bookingModal.stops.find((s) => s.stop_id === Number(bookingModal.selectedStopId))?.stop_name || 'Designated Stop';
        setNotification({
          type: 'success',
          message: `Seat confirmed for ${searchParams.travel_date}! Pickup stop: ${stopName}. Category: ${studentCategory.toUpperCase()}`,
        });
        setBookingModal({ isOpen: false, trip: null, tripType: '', stops: [], selectedStopId: '', loadingStops: false, submitting: false });
        const bookingsRes = await bookingAPI.getMyBookings();
        if (bookingsRes.data.success) setMyBookings(bookingsRes.data.data);
        executeSearch(searchParams);
      }
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to complete seat reservation.',
      });
      setBookingModal((prev) => ({ ...prev, submitting: false }));
    }
  };

  const handleJoinWaitlist = async (tripId, tripType) => {
    setNotification({ type: '', message: '' });
    const direction = searchParams.journey_direction === 'all' ? (tripType || 'morning_pickup') : searchParams.journey_direction;
    try {
      const res = await waitlistAPI.joinWaitlist({
        trip_id: tripId,
        travel_date: searchParams.travel_date,
        journey_direction: direction,
      });

      if (res.data.success) {
        setNotification({
          type: 'success',
          message: `Enrolled in ${studentCategory.toUpperCase()} waitlist! Queue Position: #${res.data.waitlist?.position || res.data.waitlist?.queue_position || 1}`,
        });
        // Refresh waitlists and search
        const waitlistsRes = await waitlistAPI.getMyWaitlists();
        if (waitlistsRes.data.success) setMyWaitlists(waitlistsRes.data.data);
        executeSearch(searchParams);
      }
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to join waitlist.',
      });
    }
  };

  const handleCancelBooking = async (bookingId) => {
    if (!window.confirm('Are you sure you want to cancel this booking? This will restore your travel eligibility.')) return;
    try {
      const res = await bookingAPI.cancelBooking(bookingId);
      if (res.data.success) {
        setNotification({
          type: 'success',
          message: 'Booking cancelled. Your travel eligibility has been restored.',
        });
        const bookingsRes = await bookingAPI.getMyBookings();
        if (bookingsRes.data.success) setMyBookings(bookingsRes.data.data);
        executeSearch(searchParams);
      }
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to cancel booking.',
      });
    }
  };

  const handleCancelWaitlist = async (waitlistId) => {
    if (!window.confirm('Are you sure you want to leave the waitlist queue?')) return;
    try {
      const res = await waitlistAPI.cancelWaitlist(waitlistId);
      if (res.data.success) {
        setNotification({
          type: 'success',
          message: 'Removed from waitlist queue.',
        });
        const waitlistsRes = await waitlistAPI.getMyWaitlists();
        if (waitlistsRes.data.success) setMyWaitlists(waitlistsRes.data.data);
        executeSearch(searchParams);
      }
    } catch (err) {
      setNotification({
        type: 'error',
        message: err.response?.data?.message || 'Failed to remove waitlist.',
      });
    }
  };

  const computeShortestRoute = async (fromVal, toVal) => {
    const fId = Number(fromVal);
    const tId = Number(toVal);
    if (!fId || !tId) return;

    setPathFinder((p) => ({ ...p, from: fId, to: tId, loading: true }));
    try {
      const res = await graphAPI.calculateShortestPath({
        source_stop_id: fId,
        destination_stop_id: tId,
        metric: 'distance_km',
      });
      if (res.data.success) {
        setPathFinder({ from: fId, to: tId, result: res.data, loading: false });
      } else {
        setPathFinder((p) => ({ ...p, loading: false }));
      }
    } catch (err) {
      console.error('Shortest route error:', err);
      setPathFinder((p) => ({ ...p, loading: false }));
    }
  };

  const handleCalculateShortestRoute = () => {
    computeShortestRoute(pathFinder.from, pathFinder.to);
  };

  const handleSwapStops = () => {
    if (!pathFinder.from || !pathFinder.to) return;
    computeShortestRoute(pathFinder.to, pathFinder.from);
  };

  return (
    <div className="flex-1 bg-slate-50 py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      {/* Student Banner */}
      <div className="bg-navy-900 text-white rounded-2xl p-6 sm:p-8 mb-8 shadow-md border border-navy-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-kleRed flex items-center justify-center text-white shrink-0 shadow-md">
              <GraduationCap className="w-8 h-8" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs uppercase px-2.5 py-0.5 rounded bg-navy-800 text-red-300 font-semibold border border-navy-700">
                  Student Portal
                </span>
                <span className="text-xs text-slate-400">Dr. M. S. Sheshgiri Campus</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold mt-1 text-white">
                Welcome back, {user?.full_name || 'Student'}
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-1">
                SRN: <span className="font-mono text-white font-semibold">{studentProfile.usn || '—'}</span> • Branch:{' '}
                <span className="font-semibold text-white">{studentProfile.department || '—'}</span>
                {studentProfile.semester ? ` • Semester ${studentProfile.semester}` : ''}
              </p>
              <p className="text-xs text-slate-300 mt-1 flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-red-400 shrink-0" />
                <span>
                  Assigned Pickup Stop:{' '}
                  <strong className="text-white">
                    {studentProfile.default_pickup_stop || 'Not Assigned'}
                  </strong>
                  {studentProfile.default_pickup_landmark ? ` (${studentProfile.default_pickup_landmark})` : ''}
                </span>
              </p>
            </div>
          </div>

          <div className="bg-navy-950/70 p-4 rounded-xl border border-navy-800/80 text-xs text-slate-300 min-w-[240px]">
            <span className="text-slate-400 block mb-1">Reservation Category:</span>
            <div className="flex items-center gap-2 text-white font-bold text-sm">
              <span
                className={`px-2 py-0.5 rounded text-xs uppercase ${
                  studentCategory === 'female'
                    ? 'bg-pink-900/80 text-pink-300 border border-pink-700'
                    : 'bg-blue-900/80 text-blue-300 border border-blue-700'
                }`}
              >
                {studentCategory} Seating
              </span>
            </div>
            <span className="text-[11px] text-slate-400 mt-1 block">
              One active reservation per travel date &amp; direction
            </span>
          </div>
        </div>
      </div>

      {/* Notification Banner */}
      {notification.message && (
        <div
          className={`mb-6 p-4 rounded-xl border flex items-center justify-between text-xs ${
            notification.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-700'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          <div className="flex items-center gap-2">
            {notification.type === 'error' ? (
              <AlertCircle className="w-4 h-4 shrink-0" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            )}
            <span>{notification.message}</span>
          </div>
          <button
            onClick={() => setNotification({ type: '', message: '' })}
            className="font-bold text-slate-400 hover:text-slate-700"
          >
            &times;
          </button>
        </div>
      )}

      {/* Active Bookings & Waitlists Section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        {/* Confirmed Bookings */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              <span>Active Confirmed Bookings</span>
            </h3>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
              {myBookings.filter((b) => b.status === 'confirmed').length} Active
            </span>
          </div>

          {myBookings.filter((b) => b.status === 'confirmed').length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">No active bookings for upcoming dates.</p>
          ) : (
            <div className="space-y-2.5">
              {myBookings
                .filter((b) => b.status === 'confirmed')
                .map((booking) => (
                  <div
                    key={booking.id}
                    className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-navy-900">{booking.trip_code}</span>
                        <span className="font-medium text-slate-800">{booking.route_name || 'Route'}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Date: <strong className="text-slate-700">{booking.travel_date}</strong> • Direction:{' '}
                        <span className="capitalize">{booking.journey_direction?.replace('_', ' ')}</span>
                      </div>
                      {booking.pickup_stop_name && (
                        <div className="text-[11px] text-blue-800 font-medium mt-0.5 flex items-center gap-1">
                          <MapPin className="w-3 h-3 text-kleRed" />
                          <span>Boarding: <strong>{booking.pickup_stop_name}</strong></span>
                        </div>
                      )}
                    </div>
                    <button
                      onClick={() => handleCancelBooking(booking.id)}
                      className="px-2.5 py-1 rounded text-[11px] font-semibold bg-red-50 text-red-700 hover:bg-red-100 border border-red-200 transition"
                    >
                      Cancel Booking
                    </button>
                  </div>
                ))}
            </div>
          )}
        </div>

        {/* Waitlist Status */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-xs">
          <div className="flex items-center justify-between mb-3">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-blue-600" />
              <span>Current Waitlist Status</span>
            </h3>
            <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
              {myWaitlists.filter((w) => w.status === 'waiting').length} Waiting
            </span>
          </div>

          {myWaitlists.filter((w) => w.status === 'waiting').length === 0 ? (
            <p className="text-xs text-slate-400 py-4 text-center">You are not currently in any waitlist queue.</p>
          ) : (
            <div className="space-y-2.5">
              {myWaitlists
                .filter((w) => w.status === 'waiting')
                .map((wl) => (
                  <div
                    key={wl.id}
                    className="p-3 rounded-lg bg-blue-50/50 border border-blue-200 flex items-center justify-between text-xs"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-navy-900 text-white font-bold text-[10px]">
                          Position #{wl.position || wl.queue_position || 1}
                        </span>
                        <span className="font-mono font-bold text-navy-900">{wl.trip_code}</span>
                        <span className="font-medium text-slate-800">{wl.route_name || 'Route'}</span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        Date: <strong className="text-slate-700">{wl.travel_date}</strong> • Category:{' '}
                        <strong className="uppercase text-navy-900">{wl.category}</strong>
                      </div>
                    </div>
                    <button
                      onClick={() => handleCancelWaitlist(wl.id)}
                      className="px-2.5 py-1 rounded text-[11px] font-semibold bg-white text-slate-700 hover:bg-slate-100 border border-slate-300 transition"
                    >
                      Leave Queue
                    </button>
                  </div>
                ))}
            </div>
          )}
        </div>
      </div>

      {/* Main Trip Search, Filtering & Booking Section */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 mb-8">
        <div className="border-b border-slate-200 pb-4 mb-6 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-bold text-navy-950 flex items-center gap-2">
              <Search className="w-5 h-5 text-kleRed" />
              <span>Search &amp; Reserve Campus Trips</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Search scheduled trips, apply DSA sorting algorithms (Merge Sort / Quick Sort), and book category-based seats.
            </p>
          </div>
          <span
            className={`text-[11px] font-semibold px-2.5 py-1 rounded-full border ${
              realtimeConnected
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-amber-50 text-amber-700 border-amber-200'
            }`}
          >
            {realtimeConnected ? 'Live Sync Active' : 'Reconnecting...'}
          </span>
        </div>

        {/* Filter Controls */}
        <form onSubmit={handleSearchSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Travel Date
              </label>
              <input
                type="date"
                value={searchParams.travel_date}
                onChange={(e) => setSearchParams({ ...searchParams, travel_date: e.target.value })}
                className="w-full text-xs p-2.5 border border-slate-300 rounded-lg bg-slate-50 focus:outline-none focus:ring-1 focus:ring-navy-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Journey Direction
              </label>
              <select
                value={searchParams.journey_direction}
                onChange={(e) => setSearchParams({ ...searchParams, journey_direction: e.target.value })}
                className="w-full text-xs p-2.5 border border-slate-300 rounded-lg bg-slate-50 focus:outline-none focus:ring-1 focus:ring-navy-900"
              >
                <option value="all">All Trips / Shifts</option>
                <option value="morning_pickup">Morning Pickup (To Campus)</option>
                <option value="regular_return">Evening Return (From Campus)</option>
                <option value="saturday_return">Saturday Return (1:30 PM)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Route Filter
              </label>
              <select
                value={searchParams.route_id}
                onChange={(e) => setSearchParams({ ...searchParams, route_id: e.target.value })}
                className="w-full text-xs p-2.5 border border-slate-300 rounded-lg bg-slate-50 focus:outline-none focus:ring-1 focus:ring-navy-900"
              >
                <option value="">All Designated Routes (R1–R8)</option>
                {routes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.route_code} — {r.route_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Pickup Stop
              </label>
              <select
                value={searchParams.source_stop_id}
                onChange={(e) => setSearchParams({ ...searchParams, source_stop_id: e.target.value })}
                className="w-full text-xs p-2.5 border border-slate-300 rounded-lg bg-slate-50 focus:outline-none focus:ring-1 focus:ring-navy-900"
              >
                <option value="">Any Stop along Route</option>
                {stops.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.stop_name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Sorting & Filter Controls */}
          <div className="bg-slate-50 p-4 rounded-xl border border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3 text-xs">
              <span className="font-semibold text-slate-700 flex items-center gap-1.5">
                <ArrowUpDown className="w-3.5 h-3.5 text-navy-900" />
                <span>Sort Results By:</span>
              </span>

              {/* Intuitive sort selector: always runs the best algorithm (Merge Sort - O(N log N) Stable) */}
              <select
                value={`${searchParams.sort_by}_${searchParams.sort_order}`}
                onChange={(e) => {
                  const val = e.target.value;
                  let updated = { ...searchParams, sort_algorithm: 'merge_sort' };
                  if (val === 'departure_time_asc') {
                    updated = { ...updated, sort_by: 'departure_time', sort_order: 'asc' };
                  } else if (val === 'departure_time_desc') {
                    updated = { ...updated, sort_by: 'departure_time', sort_order: 'desc' };
                  } else if (val === 'available_seats_desc') {
                    updated = { ...updated, sort_by: 'available_seats', sort_order: 'desc' };
                  } else if (val === 'available_seats_asc') {
                    updated = { ...updated, sort_by: 'available_seats', sort_order: 'asc' };
                  } else if (val === 'route_code_asc') {
                    updated = { ...updated, sort_by: 'route_code', sort_order: 'asc' };
                  }
                  setSearchParams(updated);
                  executeSearch(updated);
                }}
                className="py-1.5 px-3 rounded-lg border border-slate-300 bg-white font-medium text-slate-800 focus:outline-none focus:ring-1 focus:ring-navy-900 shadow-2xs"
              >
                <option value="departure_time_asc">Earliest Departure Time (Ascending)</option>
                <option value="departure_time_desc">Latest Departure Time (Descending)</option>
                <option value="available_seats_desc">Highest Available Category Seats</option>
                <option value="available_seats_asc">Lowest Available Category Seats</option>
                <option value="route_code_asc">Route Sequence (R1 &rarr; R8)</option>
              </select>

              <span className="text-[11px] font-mono text-purple-700 bg-purple-50 px-2.5 py-1 rounded border border-purple-200">
                Engine: Merge Sort (O(N log N) Stable)
              </span>
            </div>

            <button
              type="submit"
              disabled={searching}
              className="py-2 px-4 rounded-lg bg-navy-900 hover:bg-navy-800 text-white font-semibold text-xs transition flex items-center gap-2 shadow-xs"
            >
              <Search className="w-3.5 h-3.5" />
              <span>{searching ? 'Filtering...' : 'Apply Filters'}</span>
            </button>
          </div>
        </form>

        {/* Trips Results Grid */}
        <div className="mt-6">
          <div className="flex items-center justify-between mb-4 text-xs text-slate-500">
            <div>
              Found <strong className="text-slate-800">{trips.length}</strong> matching scheduled trips for{' '}
              <strong className="text-slate-800">{searchParams.travel_date}</strong>
            </div>
            {sortMetrics && (
              <span className="font-mono text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                Sorted via Merge Sort (O(N log N) Stable) in {sortMetrics.executionTimeMs} ms
              </span>
            )}
          </div>

          {searching ? (
            <div className="py-12 text-center text-xs text-slate-400">Searching and sorting available trips...</div>
          ) : trips.length === 0 ? (
            <div className="py-12 text-center bg-slate-50 rounded-xl border border-slate-200">
              <Bus className="w-8 h-8 text-slate-400 mx-auto mb-2" />
              <h4 className="text-sm font-semibold text-slate-700">No matching trips found</h4>
              <p className="text-xs text-slate-500 mt-1">
                Try selecting a different travel date, direction, or route.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {trips.map((trip) => {
                const totalSeats = Number(trip.total_seats) || 50;
                const femaleCapacity = Number(trip.female_seats) || 20;
                const maleCapacity = Number(trip.male_seats) || 30;

                // Category-based remaining seats
                const facultyCapacity = Number(trip.faculty_seats ?? trip.capacity?.faculty ?? 5);
                const categoryCapacity =
                  studentCategory === 'faculty'
                    ? facultyCapacity
                    : studentCategory === 'female'
                    ? femaleCapacity
                    : maleCapacity;

                const categoryRemaining =
                  studentCategory === 'faculty'
                    ? (trip.remaining_faculty_seats ?? trip.available?.faculty ?? trip.available_faculty_seats ?? facultyCapacity)
                    : studentCategory === 'female'
                    ? (trip.remaining_female_seats ?? trip.available?.female ?? trip.available_female_seats ?? femaleCapacity)
                    : (trip.remaining_male_seats ?? trip.available?.male ?? trip.available_male_seats ?? maleCapacity);

                const facultyRemaining =
                  trip.remaining_faculty_seats ?? trip.available?.faculty ?? trip.available_faculty_seats ?? facultyCapacity;

                const hasCategorySeats = categoryRemaining > 0;

                return (
                  <div
                    key={trip.id}
                    className="p-5 rounded-xl border border-slate-200 bg-white hover:border-slate-300 hover:shadow-xs transition flex flex-col justify-between"
                  >
                    <div>
                      {/* Trip Card Header */}
                      <div className="flex items-center justify-between mb-2">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold px-2 py-0.5 rounded bg-navy-900 text-white">
                            {trip.trip_code}
                          </span>
                          <span className="text-xs font-bold text-slate-900">{trip.trip_name}</span>
                        </div>
                        <span className="text-xs font-mono font-semibold text-slate-700 bg-slate-100 px-2 py-0.5 rounded">
                          {trip.departure_time} &rarr; {trip.arrival_time}
                        </span>
                      </div>

                      <div className="text-xs text-slate-600 mb-3">
                        <span className="font-semibold text-slate-800">Route {trip.route_code}:</span>{' '}
                        {trip.start_point} &rarr; {trip.destination}
                      </div>

                      {/* Capacity Breakdown Badge */}
                      <div className="p-3 rounded-lg bg-slate-50 border border-slate-200/80 mb-4 text-xs space-y-1.5">
                        <div className="flex justify-between items-center text-[11px]">
                          <span className="text-slate-500">Your Eligible Category:</span>
                          <strong className="uppercase text-navy-900">{studentCategory}</strong>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="text-slate-600">Remaining Category Seats:</span>
                          <span
                            className={`font-mono font-bold ${
                              hasCategorySeats ? 'text-emerald-700' : 'text-red-600'
                            }`}
                          >
                            {categoryRemaining} / {categoryCapacity} seats
                          </span>
                        </div>
                        <div className="flex justify-between items-center text-[11px] text-slate-500">
                          <span>Faculty Reserved Seats:</span>
                          <span className="font-mono font-semibold text-amber-700">
                            {facultyRemaining} / {facultyCapacity} (Separate)
                          </span>
                        </div>
                        <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden mt-1">
                          <div
                            className={`h-full ${hasCategorySeats ? 'bg-emerald-500' : 'bg-red-500'}`}
                            style={{
                              width: `${Math.max(
                                0,
                                Math.min(
                                  100,
                                  (categoryRemaining / Math.max(1, categoryCapacity)) * 100
                                )
                              )}%`,
                            }}
                          ></div>
                        </div>
                      </div>
                    </div>

                    {/* Booking Action */}
                    <div className="pt-2 border-t border-slate-100 flex items-center justify-between">
                      <span className="text-[11px] text-slate-400">Bus: {trip.bus_number || 'Standard Fleet'}</span>

                      {hasCategorySeats ? (
                        <button
                          onClick={() => handleInitiateBooking(trip, trip.trip_type)}
                          className="py-1.5 px-3.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold transition shadow-2xs"
                        >
                          Book Seat
                        </button>
                      ) : (
                        <button
                          onClick={() => handleJoinWaitlist(trip.id, trip.trip_type)}
                          className="py-1.5 px-3.5 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-semibold transition shadow-2xs flex items-center gap-1.5"
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>Join Waitlist</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Belagavi Campus Route Finder Widget (Dijkstra Shortest Path) */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-3">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <RouteIcon className="w-5 h-5 text-blue-600" />
              <span>Belagavi Campus Bus Stop Route Finder</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Computes the shortest transit route between pickup landmarks across all 8 university bus routes using Dijkstra's shortest path algorithm.
            </p>
          </div>
          <span className="self-start sm:self-auto text-[11px] font-bold px-2.5 py-1 rounded bg-purple-50 text-purple-700 border border-purple-200 font-mono">
            Dijkstra: O((V + E) log V)
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 mb-4 items-end">
          <div className="sm:col-span-5">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              From (Origin Pickup Stop)
            </label>
            <select
              value={pathFinder.from}
              onChange={(e) => {
                const newFrom = Number(e.target.value);
                setPathFinder((p) => ({ ...p, from: newFrom }));
                if (newFrom && pathFinder.to) {
                  computeShortestRoute(newFrom, pathFinder.to);
                }
              }}
              className="w-full text-xs p-2.5 border border-slate-300 rounded-lg bg-slate-50 focus:outline-none focus:ring-1 focus:ring-navy-900"
            >
              {stops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.stop_name} {s.landmark ? `(${s.landmark})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-1 flex justify-center pb-1">
            <button
              type="button"
              onClick={handleSwapStops}
              title="Swap Origin and Destination"
              className="p-2 rounded-lg border border-slate-300 hover:bg-slate-100 text-slate-600 transition"
            >
              <ArrowLeft className="w-4 h-4 rotate-90 sm:rotate-0" />
            </button>
          </div>

          <div className="sm:col-span-4">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              To (Destination Landmark)
            </label>
            <select
              value={pathFinder.to}
              onChange={(e) => {
                const newTo = Number(e.target.value);
                setPathFinder((p) => ({ ...p, to: newTo }));
                if (pathFinder.from && newTo) {
                  computeShortestRoute(pathFinder.from, newTo);
                }
              }}
              className="w-full text-xs p-2.5 border border-slate-300 rounded-lg bg-slate-50 focus:outline-none focus:ring-1 focus:ring-navy-900"
            >
              {stops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.stop_name} {s.landmark ? `(${s.landmark})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="sm:col-span-2">
            <button
              onClick={handleCalculateShortestRoute}
              disabled={pathFinder.loading}
              className="w-full py-2.5 px-3 rounded-lg bg-navy-900 hover:bg-navy-800 text-white font-semibold text-xs transition flex items-center justify-center gap-1.5 shadow-xs"
            >
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              <span>{pathFinder.loading ? 'Calculating...' : 'Find Route'}</span>
            </button>
          </div>
        </div>

        {/* Shortest Route Output */}
        {pathFinder.loading ? (
          <div className="p-6 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-500 animate-pulse mt-4">
            Calculating optimal path using Dijkstra Min-Heap algorithm...
          </div>
        ) : pathFinder.result ? (
          pathFinder.result.unreachable ? (
            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs mt-4">
              <strong>Transit Route Notice:</strong> {pathFinder.result.reason || 'No transit route found between selected stops.'}
            </div>
          ) : (
            <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 mt-4 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
                <div>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                    Optimal Shortest Route Found
                  </span>
                  <h4 className="text-sm sm:text-base font-bold text-navy-950 mt-1">
                    {pathFinder.result.source} &rarr; {pathFinder.result.destination}
                  </h4>
                </div>

                <div className="flex items-center gap-3 text-xs font-semibold">
                  <div className="bg-white px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 flex items-center gap-1.5">
                    <RouteIcon className="w-4 h-4 text-blue-600" />
                    <span>Total Distance: <strong className="text-slate-900">{pathFinder.result.totalDistanceKm} km</strong></span>
                  </div>
                  <div className="bg-white px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 flex items-center gap-1.5">
                    <Clock className="w-4 h-4 text-amber-600" />
                    <span>Est. Travel Time: <strong className="text-slate-900">{pathFinder.result.totalTimeMinutes || pathFinder.result.totalTimeMin} mins</strong></span>
                  </div>
                </div>
              </div>

              {/* Stop-by-stop progression */}
              <div>
                <span className="text-xs font-semibold text-slate-600 block mb-2">
                  Stop-by-Stop Navigation Sequence ({(pathFinder.result.stops || pathFinder.result.path || []).length} stops):
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  {(pathFinder.result.stops || pathFinder.result.path || []).map((st, idx, arr) => (
                    <React.Fragment key={idx}>
                      <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs shadow-2xs">
                        <span className="w-5 h-5 rounded-full bg-navy-900 text-white flex items-center justify-center text-[10px] font-bold">
                          {idx + 1}
                        </span>
                        <div>
                          <span className="font-semibold text-slate-900">{st.name || st.stop_name || `Stop ${st.id}`}</span>
                          {st.landmark && (
                            <span className="text-[10px] text-slate-400 block -mt-0.5">{st.landmark}</span>
                          )}
                        </div>
                      </div>
                      {idx < arr.length - 1 && (
                        <span className="text-slate-400 font-bold">&rarr;</span>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            </div>
          )
        ) : (
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-center text-xs text-slate-400 mt-4">
            Select origin and destination stops above to view the computed shortest path.
          </div>
        )}
      </div>

      {/* Seat Booking & Pickup Stop Selection Modal */}
      {bookingModal.isOpen && bookingModal.trip && (
        <div className="fixed inset-0 z-50 bg-navy-950/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 w-full max-w-md shadow-2xl overflow-hidden">
            <div className="p-6 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                  <Bus className="w-5 h-5 text-navy-900" />
                  <span>Confirm Bus Seat Reservation</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Trip: <strong className="text-slate-800">{bookingModal.trip.trip_code}</strong> • {bookingModal.trip.trip_name}
                </p>
              </div>
              <button
                onClick={() =>
                  setBookingModal({ isOpen: false, trip: null, tripType: '', stops: [], selectedStopId: '', loadingStops: false, submitting: false })
                }
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3 p-3 bg-slate-50 rounded-xl border border-slate-100">
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Travel Date</span>
                  <strong className="text-slate-900 font-mono">{searchParams.travel_date}</strong>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Category</span>
                  <span
                    className={`font-bold px-2 py-0.5 rounded text-[10px] uppercase ${
                      studentCategory === 'female' ? 'bg-pink-100 text-pink-800' : 'bg-blue-100 text-blue-800'
                    }`}
                  >
                    {studentCategory} Reserved
                  </span>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Departure</span>
                  <strong className="text-slate-900 font-mono">{bookingModal.trip.departure_time}</strong>
                </div>
                <div>
                  <span className="text-[10px] font-bold uppercase text-slate-400 block">Route</span>
                  <strong className="text-slate-900">
                    {bookingModal.trip.route_code} — {bookingModal.trip.start_point}
                  </strong>
                </div>
              </div>

              {/* Pickup Stop Dropdown */}
              <div>
                <label className="font-bold text-slate-900 block mb-1.5 flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-kleRed" />
                  <span>Designated Boarding Pickup Stop *</span>
                </label>
                {bookingModal.loadingStops ? (
                  <div className="py-2 text-center text-slate-400">Loading route stops...</div>
                ) : (
                  <select
                    value={bookingModal.selectedStopId}
                    onChange={(e) => setBookingModal({ ...bookingModal, selectedStopId: e.target.value })}
                    className="w-full p-2.5 border border-slate-300 rounded-xl bg-white font-medium text-slate-900 focus:outline-none focus:ring-1 focus:ring-navy-900"
                  >
                    {bookingModal.stops.map((stop) => (
                      <option key={stop.stop_id} value={stop.stop_id}>
                        Stop #{stop.stop_order}: {stop.stop_name} ({stop.scheduled_pickup_time || '08:00 AM'})
                        {stop.landmark ? ` — Near ${stop.landmark}` : ''}
                      </option>
                    ))}
                  </select>
                )}
                <p className="text-[11px] text-slate-500 mt-1">
                  Your seat will be registered against this specific pickup stop for driver manifest and headcounts.
                </p>
              </div>

              <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() =>
                    setBookingModal({ isOpen: false, trip: null, tripType: '', stops: [], selectedStopId: '', loadingStops: false, submitting: false })
                  }
                  className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={bookingModal.submitting}
                  onClick={handleConfirmBooking}
                  className="px-4 py-2 rounded-xl bg-navy-900 hover:bg-navy-800 text-white font-semibold shadow-sm transition disabled:opacity-50"
                >
                  {bookingModal.submitting ? 'Confirming...' : 'Confirm Seat'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
