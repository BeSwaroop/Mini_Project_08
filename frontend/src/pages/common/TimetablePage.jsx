import React, { useEffect, useState } from 'react';
import { tripAPI, routeAPI } from '../../services/api';
import { Calendar, Clock, MapPin, Bus, Filter, Printer, AlertCircle } from 'lucide-react';

export default function TimetablePage() {
  const [trips, setTrips] = useState([]);
  const [routes, setRoutes] = useState([]);
  const [selectedRoute, setSelectedRoute] = useState('');
  const [selectedDayType, setSelectedDayType] = useState('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadRoutes() {
      try {
        const res = await routeAPI.getAll();
        if (res.data.success) setRoutes(res.data.data);
      } catch (err) {
        console.error('Failed to load routes:', err);
      }
    }
    loadRoutes();
  }, []);

  useEffect(() => {
    async function loadTimetable() {
      setLoading(true);
      try {
        const params = {};
        if (selectedRoute) params.route_id = selectedRoute;
        if (selectedDayType !== 'all') params.day_type = selectedDayType;

        const res = await tripAPI.getTimetable(params);
        if (res.data.success) {
          setTrips(res.data.data);
        }
      } catch (err) {
        console.error('Failed to load timetable:', err);
      } finally {
        setLoading(false);
      }
    }
    loadTimetable();
  }, [selectedRoute, selectedDayType]);

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="flex-1 bg-slate-50 py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      {/* Header */}
      <div className="bg-white rounded-2xl p-6 sm:p-8 mb-8 border border-slate-200/80 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 mb-2">
              <Calendar className="w-3.5 h-3.5 text-kleRed" />
              <span>Official Academic Transport Schedule</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-950 tracking-tight">
              KLE Tech College Bus Timetable
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Dr. M. S. Sheshgiri Campus, Belagavi • Routes R1 through R8
            </p>
          </div>

          <button
            onClick={handlePrint}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold border border-slate-200 transition"
          >
            <Printer className="w-4 h-4" />
            <span>Print Timetable</span>
          </button>
        </div>

        {/* Highlight Note for Trip 05 */}
        <div className="mt-6 p-3.5 rounded-xl bg-amber-50/80 border border-amber-200/80 flex items-start gap-3 text-xs text-amber-900">
          <AlertCircle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <div>
            <span className="font-bold text-amber-950">Important Schedule Regulation:</span>{' '}
            Trip 01 and Trip 02 are morning pickups. Trip 03 and Trip 04 operate Mon–Fri for evening returns.{' '}
            <strong className="underline text-red-900">Trip 05 is strictly a Saturday-only return trip departing campus at 01:30 PM.</strong>
          </div>
        </div>

        {/* Filters */}
        <div className="mt-6 pt-6 border-t border-slate-100 flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700">
            <Filter className="w-4 h-4 text-slate-400" />
            <span>Filter Schedule:</span>
          </div>

          {/* Route filter */}
          <div className="flex items-center gap-2">
            <label className="text-xs text-slate-500">Route:</label>
            <select
              value={selectedRoute}
              onChange={(e) => setSelectedRoute(e.target.value)}
              className="text-xs py-1.5 px-3 border border-slate-300 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
            >
              <option value="">All Routes (R1–R8)</option>
              {routes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.route_code}: {r.route_name}
                </option>
              ))}
            </select>
          </div>

          {/* Day Type filter */}
          <div className="flex items-center gap-2">
            <label className="text-xs text-slate-500">Schedule Day:</label>
            <select
              value={selectedDayType}
              onChange={(e) => setSelectedDayType(e.target.value)}
              className="text-xs py-1.5 px-3 border border-slate-300 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-1 focus:ring-navy-800"
            >
              <option value="all">All Days (Mon–Sat)</option>
              <option value="weekday">Weekday Only (Mon–Fri)</option>
              <option value="saturday">Saturday Only (incl. Trip 05)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Timetable Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-400">Loading timetable matrix...</div>
        ) : trips.length === 0 ? (
          <div className="py-16 text-center text-xs text-slate-400">No trips matching the selected filter.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-navy-900 text-white uppercase text-[11px] font-semibold tracking-wider">
                  <th className="py-3.5 px-4">Trip Code</th>
                  <th className="py-3.5 px-4">Service Type</th>
                  <th className="py-3.5 px-4">Route Details</th>
                  <th className="py-3.5 px-4">Origin &rarr; Destination</th>
                  <th className="py-3.5 px-4">Departure</th>
                  <th className="py-3.5 px-4">Arrival</th>
                  <th className="py-3.5 px-4">Operating Days</th>
                  <th className="py-3.5 px-4">Assigned Bus</th>
                  <th className="py-3.5 px-4">Driver</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {trips.map((trip) => {
                  const isSaturdayOnly = trip.operating_days === 'Saturday Only' || trip.trip_code === 'TRIP_05';

                  return (
                    <tr
                      key={trip.trip_id}
                      className={`hover:bg-slate-50/80 transition ${
                        isSaturdayOnly ? 'bg-red-50/30' : ''
                      }`}
                    >
                      <td className="py-3.5 px-4 font-mono font-bold text-navy-900">
                        {trip.trip_code}
                      </td>
                      <td className="py-3.5 px-4 font-medium">
                        <span
                          className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold ${
                            trip.trip_type === 'morning_pickup'
                              ? 'bg-blue-100 text-blue-800'
                              : trip.trip_type === 'saturday_return'
                              ? 'bg-red-100 text-red-800'
                              : 'bg-emerald-100 text-emerald-800'
                          }`}
                        >
                          {trip.trip_type === 'morning_pickup'
                            ? 'Morning Pickup'
                            : trip.trip_type === 'saturday_return'
                            ? 'Saturday Return'
                            : 'Regular Return'}
                        </span>
                      </td>
                      <td className="py-3.5 px-4">
                        <span className="font-mono font-bold text-navy-950 bg-slate-100 px-1.5 py-0.5 rounded mr-1.5">
                          {trip.route_code}
                        </span>
                        <span className="font-semibold text-slate-800">{trip.route_name}</span>
                      </td>
                      <td className="py-3.5 px-4 text-slate-600">
                        {trip.start_point} &rarr; {trip.destination}
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                        {trip.departure_time}
                      </td>
                      <td className="py-3.5 px-4 font-mono font-bold text-slate-900">
                        {trip.arrival_time}
                      </td>
                      <td className="py-3.5 px-4">
                        {isSaturdayOnly ? (
                          <span className="inline-flex items-center gap-1 font-bold text-red-700 bg-red-100 border border-red-200 px-2 py-0.5 rounded text-[10px]">
                            <span className="w-1.5 h-1.5 rounded-full bg-red-600"></span>
                            Saturday Only
                          </span>
                        ) : (
                          <span className="text-slate-700 font-medium">{trip.operating_days}</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-700">
                        {trip.bus_number || 'TBD'}
                        {trip.registration_number && (
                          <span className="block text-[10px] text-slate-400">{trip.registration_number}</span>
                        )}
                      </td>
                      <td className="py-3.5 px-4 text-slate-700">
                        {trip.driver_name || 'Assigned Driver'}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

