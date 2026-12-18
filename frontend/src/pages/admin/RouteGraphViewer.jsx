import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { graphAPI, stopAPI } from '../../services/api';
import { Navigation, MapPin, Clock, ArrowLeft, ArrowRight, Route as RouteIcon, ShieldCheck, Zap } from 'lucide-react';

export default function RouteGraphViewer() {
  const [stops, setStops] = useState([]);
  const [topology, setTopology] = useState(null);
  const [sourceStop, setSourceStop] = useState('');
  const [destStop, setDestStop] = useState('');
  const [metric, setMetric] = useState('distance_km'); // or 'travel_time_min'
  const [pathResult, setPathResult] = useState(null);
  const [loading, setLoading] = useState(true);
  const [calculating, setCalculating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadGraphData() {
      try {
        const [stopsRes, topoRes] = await Promise.all([
          stopAPI.getAll(),
          graphAPI.getTopology(),
        ]);

        if (stopsRes.data.success) {
          setStops(stopsRes.data.data);
          // Set default source and destination
          if (stopsRes.data.data.length >= 2) {
            setSourceStop(stopsRes.data.data[0].id);
            setDestStop(stopsRes.data.data[stopsRes.data.data.length - 1].id);
          }
        }

        if (topoRes.data.success) {
          setTopology(topoRes.data);
        }
      } catch (err) {
        console.error('Failed to load route graph data:', err);
        setError('Failed to load bus route graph topology.');
      } finally {
        setLoading(false);
      }
    }
    loadGraphData();
  }, []);

  const handleCalculateShortestPath = async (e) => {
    if (e) e.preventDefault();
    if (!sourceStop || !destStop) return;

    setCalculating(true);
    setError('');
    try {
      const res = await graphAPI.calculateShortestPath({
        source_stop_id: Number(sourceStop),
        destination_stop_id: Number(destStop),
        metric,
      });

      if (res.data.success) {
        setPathResult(res.data);
      }
    } catch (err) {
      console.error('Calculation error:', err);
      setError(err.response?.data?.message || 'Failed to calculate shortest path.');
    } finally {
      setCalculating(false);
    }
  };

  useEffect(() => {
    if (sourceStop && destStop && sourceStop !== destStop) {
      handleCalculateShortestPath();
    }
  }, [sourceStop, destStop, metric]);

  return (
    <div className="flex-1 bg-slate-50 py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      {/* Page Header */}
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
            <span>Route Graph &amp; Shortest Path Visualizer</span>
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-1">
            Belagavi campus road network modeled as an Adjacency List graph with Dijkstra Min-Heap solver
          </p>
        </div>

        <Link
          to="/admin/dsa-panel"
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800 transition shadow-xs"
        >
          <span>Open Full DSA Demonstrator</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {/* Network Architecture Quick Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-medium">Graph Vertices (V)</span>
          <div className="text-2xl font-bold text-navy-950 mt-1">{topology?.verticesCount || stops.length}</div>
          <span className="text-[11px] text-slate-400">Designated pickup stops</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-medium">Graph Edges (E)</span>
          <div className="text-2xl font-bold text-blue-600 mt-1">{topology?.edgesCount || 42}</div>
          <span className="text-[11px] text-slate-400">Road connections across 8 routes</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-medium">Algorithm</span>
          <div className="text-lg font-bold text-emerald-600 mt-1">Dijkstra + Min-Heap</div>
          <span className="text-[11px] text-slate-400">O((V + E) log V) complexity</span>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
          <span className="text-xs text-slate-500 font-medium">Network Hub</span>
          <div className="text-sm font-bold text-slate-800 mt-1">KLE Tech Campus</div>
          <span className="text-[11px] text-slate-400">Terminus for R1 through R8</span>
        </div>
      </div>

      {/* Interactive Path Calculator Card */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 mb-8">
        <h3 className="text-base font-bold text-slate-900 mb-4 flex items-center gap-2">
          <Zap className="w-5 h-5 text-amber-500" />
          <span>Interactive Shortest Path Finder</span>
        </h3>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-4">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Source Stop (Origin)
            </label>
            <select
              value={sourceStop}
              onChange={(e) => setSourceStop(e.target.value)}
              className="w-full text-xs p-2.5 border border-slate-300 rounded-lg bg-slate-50 text-slate-800 focus:outline-none focus:ring-1 focus:ring-navy-900"
            >
              {stops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.stop_name} {s.landmark ? `(${s.landmark})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Destination Stop
            </label>
            <select
              value={destStop}
              onChange={(e) => setDestStop(e.target.value)}
              className="w-full text-xs p-2.5 border border-slate-300 rounded-lg bg-slate-50 text-slate-800 focus:outline-none focus:ring-1 focus:ring-navy-900"
            >
              {stops.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.stop_name} {s.landmark ? `(${s.landmark})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Optimization Metric
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setMetric('distance_km')}
                className={`py-2 px-3 text-xs font-semibold rounded-lg border transition ${
                  metric === 'distance_km'
                    ? 'bg-navy-900 text-white border-navy-900'
                    : 'bg-slate-50 text-slate-600 border-slate-300 hover:bg-slate-100'
                }`}
              >
                Min Distance
              </button>
              <button
                type="button"
                onClick={() => setMetric('travel_time_min')}
                className={`py-2 px-3 text-xs font-semibold rounded-lg border transition ${
                  metric === 'travel_time_min'
                    ? 'bg-navy-900 text-white border-navy-900'
                    : 'bg-slate-50 text-slate-600 border-slate-300 hover:bg-slate-100'
                }`}
              >
                Min Time
              </button>
            </div>
          </div>
        </div>

        {error && (
          <div className="p-3 mb-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs">
            {error}
          </div>
        )}

        {/* Calculation Result Preview */}
        {pathResult && (
          <div className="bg-slate-50 rounded-xl border border-slate-200 p-5 mt-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-4 mb-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700 bg-emerald-100 px-2 py-0.5 rounded">
                  Shortest Route Computed
                </span>
                <h4 className="text-base font-bold text-navy-950 mt-1">
                  {pathResult.source} &rarr; {pathResult.destination}
                </h4>
              </div>

              <div className="flex items-center gap-4 text-xs font-semibold">
                <div className="bg-white px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 flex items-center gap-1.5">
                  <RouteIcon className="w-4 h-4 text-blue-600" />
                  <span>Total Distance: <strong className="text-slate-900">{pathResult.totalDistanceKm} km</strong></span>
                </div>
                <div className="bg-white px-3 py-1.5 rounded-lg border border-slate-200 text-slate-700 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-amber-600" />
                  <span>Est. Travel Time: <strong className="text-slate-900">{pathResult.totalTimeMinutes} mins</strong></span>
                </div>
              </div>
            </div>

            {/* Sequence of stops */}
            <div>
              <span className="text-xs font-semibold text-slate-500 block mb-2">
                Optimal Stop-by-Stop Navigation Sequence ({pathResult.stops?.length || 0} stops):
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {pathResult.stops?.map((stop, idx) => (
                  <React.Fragment key={idx}>
                    <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-300 text-xs shadow-2xs">
                      <span className="w-5 h-5 rounded-full bg-navy-900 text-white flex items-center justify-center text-[10px] font-bold">
                        {idx + 1}
                      </span>
                      <span className="font-semibold text-slate-800">{stop.name || stop.stop_name}</span>
                    </div>
                    {idx < pathResult.stops.length - 1 && (
                      <span className="text-slate-400 font-bold">&rarr;</span>
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Adjacency List Graph Topology Table */}
      <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-xs">
        <h3 className="text-base font-bold text-slate-900 mb-2 flex items-center gap-2">
          <RouteIcon className="w-4 h-4 text-navy-900" />
          <span>Graph Adjacency List Representation</span>
        </h3>
        <p className="text-xs text-slate-500 mb-4">
          Each vertex stores an adjacency list of outgoing edges with road distance (km) and travel duration (minutes).
        </p>

        {loading ? (
          <div className="py-8 text-center text-xs text-slate-400">Loading graph topology...</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-100 text-slate-700 uppercase font-semibold">
                <tr>
                  <th className="px-4 py-3 rounded-l-lg">Vertex (Stop)</th>
                  <th className="px-4 py-3">Landmark / Location</th>
                  <th className="px-4 py-3 rounded-r-lg">Adjacent Edges (Neighbor, Distance, Time)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {topology?.adjacencyList?.slice(0, 10).map((row) => (
                  <tr key={row.stopId} className="hover:bg-slate-50 transition">
                    <td className="px-4 py-3 font-semibold text-slate-900">
                      {row.stopName}
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {row.landmark || '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1.5">
                        {row.neighbors?.map((n, i) => (
                          <span
                            key={i}
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-200 text-[11px]"
                          >
                            <strong>{n.neighborName}</strong>
                            <span className="text-slate-500">({n.distanceKm} km, {n.timeMin}m)</span>
                          </span>
                        ))}
                      </div>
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

