import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { busAPI, routeAPI, stopAPI, tripAPI, driverAPI, studentAPI, waitlistAPI, osAPI } from '../../services/api';
import { useRealtimeSync } from '../../services/socket';
import StatCard from '../../components/StatCard';
import { Bus, MapPin, Calendar, Clock, ShieldCheck, Database, Plus, ArrowRight, CheckCircle2, Users } from 'lucide-react';

export default function AdminDashboard() {
  const { user } = useAuth();
  const [stats, setStats] = useState({
    buses: 0,
    routes: 0,
    stops: 0,
    trips: 0,
    students: 0,
    drivers: 0,
    activeDrivers: 0,
    waitlists: 0,
    bookingsConfirmed: 0,
  });
  const [recentTrips, setRecentTrips] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadAdminData = useCallback(async () => {
    try {
      const [busesRes, routesRes, stopsRes, tripsRes, driversRes, studentsRes, waitlistsRes, osRes] = await Promise.allSettled([
        busAPI.getAll(),
        routeAPI.getAll(),
        stopAPI.getAll(),
        tripAPI.getAll(),
        driverAPI.getAllDrivers(),
        studentAPI.getAllStudents(),
        waitlistAPI.getAll(),
        osAPI.getMetrics(),
      ]);

      const driverList = driversRes.status === 'fulfilled' && driversRes.value.data?.success ? driversRes.value.data.data || [] : [];
      const osData = osRes.status === 'fulfilled' && osRes.value.data?.success ? osRes.value.data.metrics || {} : {};

      setStats({
        buses: busesRes.status === 'fulfilled' && busesRes.value.data?.success ? busesRes.value.data.count : 0,
        routes: routesRes.status === 'fulfilled' && routesRes.value.data?.success ? routesRes.value.data.count : 0,
        stops: stopsRes.status === 'fulfilled' && stopsRes.value.data?.success ? stopsRes.value.data.count : 0,
        trips: tripsRes.status === 'fulfilled' && tripsRes.value.data?.success ? tripsRes.value.data.count : 0,
        students: studentsRes.status === 'fulfilled' && studentsRes.value.data?.success ? (studentsRes.value.data.summary?.total_students ?? studentsRes.value.data.count ?? 0) : 0,
        drivers: driverList.length,
        activeDrivers: driverList.filter((d) => d.is_active).length,
        waitlists: waitlistsRes.status === 'fulfilled' && waitlistsRes.value.data?.success ? waitlistsRes.value.data.count : 0,
        bookingsConfirmed: osData.totalConfirmations ?? osData.totalConfirmed ?? 0,
      });

      if (tripsRes.status === 'fulfilled' && tripsRes.value.data?.success) {
        setRecentTrips(tripsRes.value.data.data.slice(0, 5));
      }
    } catch (err) {
      console.error('Failed to load admin stats:', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData]);

  const { connected: realtimeConnected } = useRealtimeSync(
    ['admin:bookings-updated', 'admin:drivers-updated', 'admin:waitlist-updated', 'availability:updated'],
    () => {
      loadAdminData();
    }
  );

  return (
    <div className="flex-1 bg-slate-50 py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      {/* Header Banner */}
      <div className="bg-navy-900 text-white rounded-2xl p-6 sm:p-8 mb-8 shadow-md border border-navy-800">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="flex items-start sm:items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-kleRed flex items-center justify-center text-white shrink-0 shadow-md">
              <ShieldCheck className="w-8 h-8" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs uppercase px-2.5 py-0.5 rounded bg-navy-800 text-red-300 font-semibold border border-navy-700">
                  Administrative Control
                </span>
                <span className="text-xs text-slate-400">Dr. M. S. Sheshgiri Campus</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-bold mt-1 text-white">
                Transport Administration Console
              </h1>
              <p className="text-xs sm:text-sm text-slate-300 mt-1">
                Logged in as: <strong className="text-white">{user?.full_name || 'Admin'}</strong> ({user?.email})
              </p>
            </div>
          </div>

          <div className="bg-navy-950/70 p-4 rounded-xl border border-navy-800/80 text-xs text-slate-300 min-w-[240px]">
            <span className="text-slate-400 block mb-1">System Status:</span>
            <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
              <Database className="w-4 h-4" />
              <span>Database Connected</span>
            </div>
            <span className="text-[11px] text-slate-400 mt-1 block">
              Socket.IO Sync:{' '}
              <strong className={realtimeConnected ? 'text-emerald-400' : 'text-amber-300'}>
                {realtimeConnected ? 'Connected' : 'Reconnecting...'}
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* Overview Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <StatCard
          title="Registered Students"
          value={stats.students}
          subtitle={`${stats.waitlists} currently waitlisted`}
          icon={Users}
          color="navy"
        />
        <StatCard
          title="Campus Drivers"
          value={stats.drivers}
          subtitle={`${stats.activeDrivers} active on roster`}
          icon={Users}
          color="amber"
        />
        <StatCard
          title="Fleet & Routes"
          value={`${stats.buses} / ${stats.routes}`}
          subtitle={`${stats.stops} verified bus stops`}
          icon={Bus}
          color="blue"
        />
        <StatCard
          title="Scheduled Trips"
          value={stats.trips}
          subtitle="Trips 01–05 (incl. Saturday return)"
          icon={Clock}
          color="emerald"
        />
      </div>

      {/* Quick Action Navigation Buttons */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs mb-8">
        <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 mb-4">
          Management &amp; Algorithm Modules
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <Link
            to="/admin/buses"
            className="flex items-center justify-between p-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100/80 hover:border-navy-800 transition group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-navy-900 text-white flex items-center justify-center">
                <Bus className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-slate-900 text-sm group-hover:text-navy-900">Bus Fleet Management</h4>
                <p className="text-xs text-slate-500 mt-0.5">Add, edit, view capacity &amp; status</p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-1 transition-transform" />
          </Link>

          <Link
            to="/admin/routes"
            className="flex items-center justify-between p-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100/80 hover:border-navy-800 transition group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-blue-600 text-white flex items-center justify-center">
                <MapPin className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-slate-900 text-sm group-hover:text-blue-600">Routes &amp; Stops Control</h4>
                <p className="text-xs text-slate-500 mt-0.5">Configure stops sequence &amp; timings</p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-1 transition-transform" />
          </Link>

          <Link
            to="/admin/drivers"
            className="flex items-center justify-between p-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100/80 hover:border-navy-800 transition group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-600 text-white flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-slate-900 text-sm group-hover:text-amber-600">Driver &amp; Route Assignment</h4>
                <p className="text-xs text-slate-500 mt-0.5">Designated routes &amp; stop policies</p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-1 transition-transform" />
          </Link>

          <Link
            to="/admin/students"
            className="flex items-center justify-between p-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100/80 hover:border-navy-800 transition group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-slate-900 text-sm group-hover:text-indigo-600">Student Records &amp; Stops</h4>
                <p className="text-xs text-slate-500 mt-0.5">100 imported students, stops &amp; review</p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-1 transition-transform" />
          </Link>

          <Link
            to="/admin/waitlists"
            className="flex items-center justify-between p-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100/80 hover:border-navy-800 transition group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-amber-500 text-white flex items-center justify-center">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-slate-900 text-sm group-hover:text-amber-600">Waitlist Queues</h4>
                <p className="text-xs text-slate-500 mt-0.5">Category FIFO &amp; Priority Queues</p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-1 transition-transform" />
          </Link>

          <Link
            to="/admin/graph"
            className="flex items-center justify-between p-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100/80 hover:border-navy-800 transition group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-purple-600 text-white flex items-center justify-center">
                <MapPin className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-slate-900 text-sm group-hover:text-purple-600">Route Graph &amp; Shortest Path</h4>
                <p className="text-xs text-slate-500 mt-0.5">Dijkstra Min-Heap Path Finder</p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-1 transition-transform" />
          </Link>

          <Link
            to="/admin/dsa-panel"
            className="flex items-center justify-between p-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100/80 hover:border-navy-800 transition group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-slate-900 text-sm group-hover:text-emerald-600">DSA Demonstration</h4>
                <p className="text-xs text-slate-500 mt-0.5">Inspect all 5 algorithm modules live</p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-1 transition-transform" />
          </Link>

          <Link
            to="/admin/os-engine"
            className="flex items-center justify-between p-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100/80 hover:border-navy-800 transition group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-red-600 text-white flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-slate-900 text-sm group-hover:text-red-600">OS Engine &amp; Concurrency</h4>
                <p className="text-xs text-slate-500 mt-0.5">E1 Slot Allocation, Mutex &amp; 9 Test Suites</p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-1 transition-transform" />
          </Link>

          <Link
            to="/timetable"
            className="flex items-center justify-between p-4 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100/80 hover:border-navy-800 transition group"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-kleRed text-white flex items-center justify-center">
                <Calendar className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-slate-900 text-sm group-hover:text-kleRed">Timetable Matrix</h4>
                <p className="text-xs text-slate-500 mt-0.5">Trips 01–05 campus schedule</p>
              </div>
            </div>
            <ArrowRight className="w-4 h-4 text-slate-400 group-hover:translate-x-1 transition-transform" />
          </Link>
        </div>
      </div>

      {/* Scheduled Trips Summary Table */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Clock className="w-4 h-4 text-navy-900" />
              <span>Campus Trip Schedules</span>
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Configured trips running across the 8 university routes
            </p>
          </div>
          <Link
            to="/timetable"
            className="text-xs font-semibold text-navy-800 hover:text-kleRed transition-colors"
          >
            View Live Timetable &rarr;
          </Link>
        </div>

        {loading ? (
          <div className="py-8 text-center text-xs text-slate-400">Loading trip records...</div>
        ) : recentTrips.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">No trips recorded.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100/80 text-slate-700 uppercase font-semibold">
                <tr>
                  <th className="px-4 py-3 rounded-l-lg">Trip Code</th>
                  <th className="px-4 py-3">Trip Description</th>
                  <th className="px-4 py-3">Route</th>
                  <th className="px-4 py-3">Departure / Arrival</th>
                  <th className="px-4 py-3">Assigned Bus</th>
                  <th className="px-4 py-3">Driver</th>
                  <th className="px-4 py-3 rounded-r-lg">Operating Days</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {recentTrips.map((trip) => (
                  <tr key={trip.id} className="hover:bg-slate-50 transition">
                    <td className="px-4 py-3 font-mono font-bold text-navy-900">
                      {trip.trip_code}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {trip.trip_name}
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-semibold text-slate-800">{trip.route_code}</span> ({trip.route_name})
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-700">
                      {trip.departure_time} &rarr; {trip.arrival_time}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-600">
                      {trip.bus_number || 'Unassigned'}
                    </td>
                    <td className="px-4 py-3 text-slate-700">
                      {trip.driver_name || 'Unassigned'}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                          trip.operating_days === 'Saturday Only'
                            ? 'bg-red-100 text-red-800 border border-red-200'
                            : 'bg-slate-100 text-slate-700'
                        }`}
                      >
                        {trip.operating_days}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

