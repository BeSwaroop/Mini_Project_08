import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bus, MapPin, Calendar, Clock, ShieldCheck, ArrowRight, Users, Navigation } from 'lucide-react';
import { routeAPI, tripAPI, busAPI } from '../services/api';

export default function LandingPage() {
  const [routes, setRoutes] = useState([]);
  const [stats, setStats] = useState({ buses: 8, routes: 8, trips: 5 });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadData() {
      try {
        const [routesRes, busesRes, tripsRes] = await Promise.allSettled([
          routeAPI.getAll(),
          busAPI.getAll(),
          tripAPI.getTimetable(),
        ]);

        if (routesRes.status === 'fulfilled' && routesRes.value.data.success) {
          setRoutes(routesRes.value.data.data);
        }
        setStats({
          buses: busesRes.status === 'fulfilled' && busesRes.value.data.success ? busesRes.value.data.data.length : 8,
          routes: routesRes.status === 'fulfilled' && routesRes.value.data.success ? routesRes.value.data.data.length : 8,
          trips: tripsRes.status === 'fulfilled' && tripsRes.value.data.success ? tripsRes.value.data.data.length : 5,
        });
      } catch (err) {
        console.error('Failed to load landing page data:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  return (
    <div className="flex-1 bg-slate-50">
      {/* Hero Section */}
      <section className="bg-gradient-to-b from-navy-900 to-navy-800 text-white py-16 px-4 sm:px-6 lg:px-8 border-b border-navy-700">
        <div className="max-w-7xl mx-auto">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-navy-700/80 border border-navy-600 text-xs font-medium text-red-300 mb-6">
            <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse"></span>
            KLE Technological University — Dr. M. S. Sheshgiri Campus, Belagavi
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-8">
              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-white leading-tight">
                Campus Bus Seat &amp; Slot Booking Portal
              </h1>
              <p className="mt-4 text-base sm:text-lg text-slate-300 max-w-2xl leading-relaxed">
                Official transport management system connecting students, drivers, and administration across all 8 university routes in Belagavi.
              </p>

              <div className="mt-8 flex flex-wrap gap-3">
                <Link
                  to="/timetable"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-kleRed hover:bg-kleRed-dark text-white font-medium text-sm shadow-md transition-all"
                >
                  <Calendar className="w-4 h-4" />
                  <span>View Official Timetable</span>
                </Link>

                <Link
                  to="/routes"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-navy-700 hover:bg-navy-600 text-slate-100 font-medium text-sm border border-navy-600 transition-all"
                >
                  <MapPin className="w-4 h-4 text-red-400" />
                  <span>Explore 8 City Routes</span>
                </Link>

                <Link
                  to="/login"
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-white hover:bg-slate-100 text-navy-950 font-semibold text-sm shadow transition-all"
                >
                  <span>Portal Login</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            {/* Quick Stats Banner */}
            <div className="lg:col-span-4 bg-navy-950/60 p-6 rounded-2xl border border-navy-700/80 backdrop-blur-sm">
              <h3 className="text-xs uppercase font-semibold text-slate-400 tracking-wider mb-4">
                Campus Fleet Snapshot
              </h3>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-3 rounded-lg bg-navy-900/80 border border-navy-800">
                  <div className="flex items-center gap-3">
                    <Bus className="w-5 h-5 text-kleRed" />
                    <span className="text-sm font-medium text-slate-200">Active Campus Buses</span>
                  </div>
                  <span className="text-lg font-bold text-white">{stats.buses}</span>
                </div>

                <div className="flex items-center justify-between p-3 rounded-lg bg-navy-900/80 border border-navy-800">
                  <div className="flex items-center gap-3">
                    <MapPin className="w-5 h-5 text-emerald-400" />
                    <span className="text-sm font-medium text-slate-200">Designated Routes (R1–R8)</span>
                  </div>
                  <span className="text-lg font-bold text-white">{stats.routes}</span>
                </div>

                <div className="flex items-center justify-between p-3 rounded-lg bg-navy-900/80 border border-navy-800">
                  <div className="flex items-center gap-3">
                    <Clock className="w-5 h-5 text-amber-400" />
                    <span className="text-sm font-medium text-slate-200">Daily Scheduled Trips</span>
                  </div>
                  <span className="text-lg font-bold text-white">{stats.trips}</span>
                </div>
              </div>
              <div className="mt-4 pt-4 border-t border-navy-800 text-xs text-slate-400 flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Official Campus Transport Schedule Enforced</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Routes Quick Overview */}
      <section className="py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between mb-8 gap-4">
          <div>
            <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
              Official University Bus Routes
            </h2>
            <p className="text-sm text-slate-500 mt-1">
              Serving key locations across Belagavi directly to Dr. M. S. Sheshgiri Campus, Udyambag.
            </p>
          </div>
          <Link
            to="/routes"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-navy-800 hover:text-kleRed transition-colors"
          >
            <span>View All Stops &amp; Timings</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {routes.map((route) => (
            <Link
              key={route.id}
              to={`/routes?select=${route.id}`}
              className="group bg-white p-5 rounded-xl border border-slate-200 shadow-xs hover:shadow-md hover:border-slate-300 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="inline-block px-2.5 py-1 rounded bg-navy-900 text-white font-mono text-xs font-bold">
                    {route.route_code}
                  </span>
                  <span className="text-xs font-medium text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                    Active
                  </span>
                </div>
                <h3 className="font-semibold text-slate-900 group-hover:text-kleRed transition-colors text-base">
                  {route.route_name}
                </h3>
                <p className="text-xs text-slate-500 mt-1.5 line-clamp-2">
                  {route.description || `Originating from ${route.start_point} to campus.`}
                </p>
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
                <span className="flex items-center gap-1">
                  <Navigation className="w-3.5 h-3.5 text-slate-400" />
                  {route.total_stops || 5} stops
                </span>
                <span className="text-navy-800 font-medium group-hover:translate-x-0.5 transition-transform flex items-center gap-0.5">
                  Details &rarr;
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Role Gateways */}
      <section className="bg-slate-100 py-12 px-4 sm:px-6 lg:px-8 border-t border-slate-200">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="text-2xl font-bold text-slate-900">Portal Access by Role</h2>
            <p className="text-sm text-slate-600 mt-2">
              Authentication and role-based permissions designed specifically for university operations.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Student Card */}
            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center mb-4">
                  <Users className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-slate-900 text-lg">Student Portal</h3>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                  Log in with your university USN or email. View personal profile, preferred pickup stops, and live campus bus schedules.
                </p>
              </div>
              <Link
                to="/login"
                className="mt-6 inline-flex items-center justify-center gap-2 py-2 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
              >
                <span>Student Login</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* Driver Card */}
            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center mb-4">
                  <Bus className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-slate-900 text-lg">Driver Portal</h3>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                  Log in to check assigned bus trips, designated vehicle registration details, and stop sequence checklists.
                </p>
              </div>
              <Link
                to="/login"
                className="mt-6 inline-flex items-center justify-center gap-2 py-2 px-4 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold transition-colors"
              >
                <span>Driver Login</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {/* Admin Card */}
            <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col justify-between">
              <div>
                <div className="w-10 h-10 rounded-lg bg-red-50 text-kleRed flex items-center justify-center mb-4">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <h3 className="font-bold text-slate-900 text-lg">Transport Admin</h3>
                <p className="text-xs text-slate-600 mt-2 leading-relaxed">
                  Manage campus buses, designated routes (R1–R8), pickup stops, and daily trip schedules.
                </p>
              </div>
              <Link
                to="/login"
                className="mt-6 inline-flex items-center justify-center gap-2 py-2 px-4 rounded-lg bg-kleRed hover:bg-kleRed-dark text-white text-xs font-semibold transition-colors"
              >
                <span>Admin Login</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

