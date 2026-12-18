import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { routeAPI } from '../../services/api';
import { MapPin, Navigation, Clock, Building2, ArrowRight, CheckCircle2 } from 'lucide-react';

export default function RouteDetailsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [routes, setRoutes] = useState([]);
  const [selectedRouteId, setSelectedRouteId] = useState(null);
  const [routeDetails, setRouteDetails] = useState(null);
  const [loading, setLoading] = useState(true);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [detailsError, setDetailsError] = useState(null);

  const loadRoutes = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await routeAPI.getAll();
      if (res.data.success && res.data.data && res.data.data.length > 0) {
        setRoutes(res.data.data);
        const urlSelect = searchParams.get('select');
        const parsed = urlSelect ? parseInt(urlSelect, 10) : null;
        const exists = parsed && res.data.data.some((r) => r.id === parsed);
        const initialId = exists ? parsed : res.data.data[0].id;
        setSelectedRouteId(initialId);
      } else {
        setRoutes([]);
        setSelectedRouteId(null);
      }
    } catch (err) {
      console.error('Failed to load routes:', err);
      setError('Unable to reach the campus routes server. Please check your network or server status.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRoutes();
  }, []);

  useEffect(() => {
    if (!selectedRouteId) {
      setRouteDetails(null);
      setDetailsLoading(false);
      setDetailsError(null);
      return;
    }

    let isMounted = true;
    async function loadRouteDetails() {
      setDetailsLoading(true);
      setDetailsError(null);
      try {
        const res = await routeAPI.getById(selectedRouteId);
        if (isMounted) {
          if (res.data?.success) {
            setRouteDetails(res.data.data);
          } else {
            setRouteDetails(null);
            setDetailsError(res.data?.message || 'Unable to retrieve route stops.');
          }
        }
      } catch (err) {
        console.error('Failed to load route details:', err);
        if (isMounted) {
          setRouteDetails(null);
          setDetailsError('Failed to load route stops timeline. Please check server connection.');
        }
      } finally {
        if (isMounted) setDetailsLoading(false);
      }
    }
    loadRouteDetails();
    return () => {
      isMounted = false;
    };
  }, [selectedRouteId]);

  const handleSelectRoute = (id) => {
    setSelectedRouteId(id);
    setSearchParams({ select: id });
  };

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center bg-slate-50">
        <div className="text-xs text-slate-500">Loading university routes...</div>
      </div>
    );
  }

  return (
    <div className="flex-1 bg-slate-50 py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      {/* Header */}
      <div className="mb-8">
        <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 mb-2">
          <Navigation className="w-3.5 h-3.5 text-blue-600" />
          <span>Campus Transport Network (R1–R8)</span>
        </div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-950 tracking-tight">
          Route &amp; Pickup Stop Details
        </h1>
        <p className="text-xs sm:text-sm text-slate-500 mt-1">
          Detailed landmark sequence and published morning pickup timings for Dr. M. S. Sheshgiri Campus
        </p>
      </div>

      {/* Error banner if backend route retrieval failed */}
      {error && (
        <div className="mb-6 bg-red-50 border border-red-200 rounded-xl p-4 flex items-center justify-between text-xs text-red-700">
          <div className="flex items-center gap-2">
            <span className="font-bold">Error:</span>
            <span>{error}</span>
          </div>
          <button
            onClick={loadRoutes}
            className="px-3 py-1 bg-red-600 hover:bg-red-700 text-white font-semibold rounded-lg transition"
          >
            Retry
          </button>
        </div>
      )}

      {/* Main Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column: Route selector */}
        <div className="lg:col-span-4 space-y-3">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2 px-1">
            Designated Campus Routes
          </h3>

          <div className="space-y-2">
            {routes.length === 0 ? (
              <div className="bg-white p-4 rounded-xl border border-slate-200 text-xs text-slate-500 text-center">
                No routes found.
              </div>
            ) : (
              routes.map((route) => {
                const isSelected = route.id === selectedRouteId;
                return (
                  <button
                    key={route.id}
                    onClick={() => handleSelectRoute(route.id)}
                    className={`w-full text-left p-3.5 rounded-xl border transition-all flex items-center justify-between ${
                      isSelected
                        ? 'bg-navy-900 text-white border-navy-900 shadow-sm'
                        : 'bg-white text-slate-800 border-slate-200 hover:border-slate-300 hover:bg-slate-50/80'
                    }`}
                  >
                    <div className="flex items-center gap-3">
                      <span
                        className={`font-mono font-bold text-xs px-2 py-1 rounded ${
                          isSelected ? 'bg-kleRed text-white' : 'bg-slate-100 text-navy-900'
                        }`}
                      >
                        {route.route_code}
                      </span>
                      <div>
                        <div className="font-semibold text-sm leading-tight">{route.route_name}</div>
                        <div
                          className={`text-[11px] truncate max-w-[180px] mt-0.5 ${
                            isSelected ? 'text-slate-300' : 'text-slate-500'
                          }`}
                        >
                          From: {route.start_point}
                        </div>
                      </div>
                    </div>
                    <ArrowRight className={`w-4 h-4 ${isSelected ? 'text-white' : 'text-slate-400'}`} />
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Route Details & Stops Timeline */}
        <div className="lg:col-span-8">
          {detailsLoading ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-xs text-slate-400">
              <div className="w-6 h-6 border-2 border-navy-900 border-t-transparent rounded-full animate-spin mx-auto mb-3"></div>
              Loading stops timeline...
            </div>
          ) : detailsError ? (
            <div className="bg-white rounded-2xl border border-red-200 p-8 text-center text-xs text-red-700">
              <p className="font-semibold mb-2">{detailsError}</p>
              <button
                onClick={() => {
                  const currentId = selectedRouteId;
                  setSelectedRouteId(null);
                  setTimeout(() => setSelectedRouteId(currentId), 50);
                }}
                className="px-3.5 py-1.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white font-semibold text-xs transition"
              >
                Retry Loading Stops
              </button>
            </div>
          ) : !routeDetails ? (
            <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center text-xs text-slate-400">
              {routes.length === 0 ? 'No campus routes currently available.' : 'Select a route to view its sequential pickup stops.'}
            </div>
          ) : (
            <div className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs">
              {/* Route Summary Card */}
              <div className="border-b border-slate-100 pb-6 mb-6">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold px-2.5 py-1 rounded bg-navy-900 text-white">
                      {routeDetails.route_code}
                    </span>
                    <h2 className="text-xl font-bold text-slate-900">{routeDetails.route_name}</h2>
                  </div>
                  <span className="text-xs px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 font-semibold border border-emerald-200">
                    Active University Route
                  </span>
                </div>

                <p className="text-xs text-slate-600 leading-relaxed mb-4">
                  {routeDetails.description || 'Official scheduled route to Dr. M. S. Sheshgiri Campus.'}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs bg-slate-50 p-3.5 rounded-xl border border-slate-200/80">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-kleRed shrink-0" />
                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase font-bold">Start Origin:</span>
                      <strong className="text-slate-900">{routeDetails.start_point}</strong>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Building2 className="w-4 h-4 text-navy-900 shrink-0" />
                    <div>
                      <span className="text-slate-500 block text-[10px] uppercase font-bold">Final Destination:</span>
                      <strong className="text-slate-900">{routeDetails.destination}</strong>
                    </div>
                  </div>
                </div>
              </div>

              {/* Stops Vertical Timeline */}
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-slate-900 mb-6 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-kleRed" />
                  <span>Sequential Pickup Stops &amp; Timetable (Trip 01)</span>
                </h3>

                {!routeDetails.stops || routeDetails.stops.length === 0 ? (
                  <div className="py-8 text-center text-xs text-slate-400">
                    No stops currently sequenced for this route.
                  </div>
                ) : (
                  <div className="relative pl-6 space-y-6 before:absolute before:left-2.5 before:top-2 before:bottom-2 before:w-0.5 before:bg-slate-200">
                    {routeDetails.stops.map((stop, index) => {
                      const isLast = index === routeDetails.stops.length - 1;

                      return (
                        <div key={stop.route_stop_id} className="relative group">
                          {/* Dot indicator */}
                          <div
                            className={`absolute -left-6 top-1.5 w-5 h-5 rounded-full border-2 flex items-center justify-center text-[10px] font-bold ${
                              isLast
                                ? 'bg-kleRed border-red-200 text-white shadow-sm'
                                : 'bg-white border-navy-900 text-navy-900'
                            }`}
                          >
                            {stop.stop_order}
                          </div>

                          {/* Stop card */}
                          <div className="bg-slate-50/70 hover:bg-slate-50 p-4 rounded-xl border border-slate-200 transition flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                              <div className="font-bold text-sm text-slate-900 flex items-center gap-2">
                                <span>{stop.stop_name}</span>
                                {isLast && (
                                  <span className="text-[10px] font-semibold bg-red-100 text-red-800 px-1.5 py-0.5 rounded">
                                    Campus Arrival
                                  </span>
                                )}
                              </div>
                              {stop.landmark && (
                                <p className="text-xs text-slate-500 mt-0.5 flex items-center gap-1">
                                  <MapPin className="w-3 h-3 text-slate-400" />
                                  <span>Landmark: {stop.landmark}</span>
                                </p>
                              )}
                            </div>

                            <div className="text-right sm:border-l sm:border-slate-200 sm:pl-4">
                              <span className="text-[10px] uppercase font-bold text-slate-400 block">
                                Morning Pickup Time
                              </span>
                              <span className="font-mono text-sm font-bold text-navy-900">
                                {stop.scheduled_pickup_time || '08:00 AM'}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

