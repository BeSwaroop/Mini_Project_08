import React, { useEffect, useState } from 'react';
import { routeAPI, stopAPI } from '../../services/api';
import Modal from '../../components/Modal';
import { MapPin, Plus, Edit2, Trash2, ArrowRight, Clock, AlertCircle, Link as LinkIcon } from 'lucide-react';

export default function RouteManagement() {
  const [activeTab, setActiveTab] = useState('routes'); // 'routes', 'stops', 'sequence'

  // Master Data
  const [routes, setRoutes] = useState([]);
  const [stops, setStops] = useState([]);
  const [loading, setLoading] = useState(true);

  // Route Modal State
  const [routeModalOpen, setRouteModalOpen] = useState(false);
  const [routeModalMode, setRouteModalMode] = useState('add');
  const [currentRouteId, setCurrentRouteId] = useState(null);
  const [routeForm, setRouteForm] = useState({
    route_code: '',
    route_name: '',
    start_point: '',
    destination: 'KLE Tech Sheshgiri Campus',
    is_active: true,
    description: '',
  });

  // Stop Modal State
  const [stopModalOpen, setStopModalOpen] = useState(false);
  const [stopModalMode, setStopModalMode] = useState('add');
  const [currentStopId, setCurrentStopId] = useState(null);
  const [stopForm, setStopForm] = useState({
    stop_name: '',
    landmark: '',
    latitude: '',
    longitude: '',
  });

  // Sequencer State
  const [selectedRouteId, setSelectedRouteId] = useState(null);
  const [selectedRouteDetails, setSelectedRouteDetails] = useState(null);
  const [linkStopForm, setLinkStopForm] = useState({
    stop_id: '',
    stop_order: 1,
    scheduled_pickup_time: '08:00 AM',
  });

  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [rRes, sRes] = await Promise.all([routeAPI.getAll(), stopAPI.getAll()]);
      if (rRes.data.success) {
        setRoutes(rRes.data.data);
        if (!selectedRouteId && rRes.data.data.length > 0) {
          setSelectedRouteId(rRes.data.data[0].id);
        }
      }
      if (sRes.data.success) setStops(sRes.data.data);
    } catch (err) {
      console.error('Failed to load routes/stops:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  // Fetch sequence whenever selectedRouteId changes
  useEffect(() => {
    if (!selectedRouteId) return;
    async function loadSeq() {
      try {
        const res = await routeAPI.getById(selectedRouteId);
        if (res.data.success) {
          setSelectedRouteDetails(res.data.data);
          const nextOrder = (res.data.data.stops?.length || 0) + 1;
          setLinkStopForm((prev) => ({ ...prev, stop_order: nextOrder }));
        }
      } catch (err) {
        console.error('Failed to load route sequence:', err);
      }
    }
    loadSeq();
  }, [selectedRouteId]);

  // Route Handlers
  const openAddRoute = () => {
    setRouteModalMode('add');
    setCurrentRouteId(null);
    setRouteForm({
      route_code: '',
      route_name: '',
      start_point: '',
      destination: 'KLE Tech Sheshgiri Campus',
      is_active: true,
      description: '',
    });
    setFormError('');
    setRouteModalOpen(true);
  };

  const openEditRoute = (route) => {
    setRouteModalMode('edit');
    setCurrentRouteId(route.id);
    setRouteForm({
      route_code: route.route_code,
      route_name: route.route_name,
      start_point: route.start_point,
      destination: route.destination,
      is_active: Boolean(route.is_active),
      description: route.description || '',
    });
    setFormError('');
    setRouteModalOpen(true);
  };

  const handleRouteSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setIsSubmitting(true);
    try {
      if (routeModalMode === 'add') {
        await routeAPI.create(routeForm);
      } else {
        await routeAPI.update(currentRouteId, routeForm);
      }
      setRouteModalOpen(false);
      loadData();
    } catch (err) {
      setFormError(err.response?.data?.message || err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteRoute = async (id) => {
    if (!window.confirm('Delete this route? It will also unlink all assigned stops.')) return;
    try {
      await routeAPI.delete(id);
      loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete route.');
    }
  };

  // Stop Handlers
  const openAddStop = () => {
    setStopModalMode('add');
    setCurrentStopId(null);
    setStopForm({ stop_name: '', landmark: '', latitude: '', longitude: '' });
    setFormError('');
    setStopModalOpen(true);
  };

  const openEditStop = (stop) => {
    setStopModalMode('edit');
    setCurrentStopId(stop.id);
    setStopForm({
      stop_name: stop.stop_name,
      landmark: stop.landmark || '',
      latitude: stop.latitude || '',
      longitude: stop.longitude || '',
    });
    setFormError('');
    setStopModalOpen(true);
  };

  const handleStopSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setIsSubmitting(true);
    try {
      if (stopModalMode === 'add') {
        await stopAPI.create(stopForm);
      } else {
        await stopAPI.update(currentStopId, stopForm);
      }
      setStopModalOpen(false);
      loadData();
    } catch (err) {
      setFormError(err.response?.data?.message || err.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteStop = async (id) => {
    if (!window.confirm('Delete this stop from the master directory?')) return;
    try {
      await stopAPI.delete(id);
      loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete stop.');
    }
  };

  // Sequencer Handlers
  const handleLinkStop = async (e) => {
    e.preventDefault();
    if (!linkStopForm.stop_id) {
      alert('Please select a stop.');
      return;
    }
    try {
      await routeAPI.addStop(selectedRouteId, linkStopForm);
      // Reload sequence
      const res = await routeAPI.getById(selectedRouteId);
      if (res.data.success) {
        setSelectedRouteDetails(res.data.data);
        setLinkStopForm({
          stop_id: '',
          stop_order: (res.data.data.stops?.length || 0) + 1,
          scheduled_pickup_time: '08:00 AM',
        });
      }
      loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to link stop.');
    }
  };

  const handleRemoveStopFromRoute = async (stopId) => {
    if (!window.confirm('Remove this stop from route sequence?')) return;
    try {
      await routeAPI.removeStop(selectedRouteId, stopId);
      const res = await routeAPI.getById(selectedRouteId);
      if (res.data.success) setSelectedRouteDetails(res.data.data);
      loadData();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to remove stop.');
    }
  };

  return (
    <div className="flex-1 bg-slate-50 py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      {/* Header */}
      <div className="bg-white rounded-2xl p-6 sm:p-8 mb-8 border border-slate-200/80 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 mb-2">
              <MapPin className="w-3.5 h-3.5 text-blue-600" />
              <span>Route &amp; Stop Infrastructure</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-950 tracking-tight">
              Routes &amp; Stops Administration
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Configure 8 official routes, pickup landmarks, and sequential stops
            </p>
          </div>

          <div className="flex items-center gap-2">
            {activeTab === 'routes' && (
              <button
                onClick={openAddRoute}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold"
              >
                <Plus className="w-4 h-4" />
                <span>New Route</span>
              </button>
            )}
            {activeTab === 'stops' && (
              <button
                onClick={openAddStop}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold"
              >
                <Plus className="w-4 h-4" />
                <span>New Stop</span>
              </button>
            )}
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="mt-6 pt-6 border-t border-slate-100 flex gap-2">
          <button
            onClick={() => setActiveTab('routes')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
              activeTab === 'routes'
                ? 'bg-navy-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Routes Master (R1–R8) ({routes.length})
          </button>
          <button
            onClick={() => setActiveTab('stops')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
              activeTab === 'stops'
                ? 'bg-navy-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Stops Directory ({stops.length})
          </button>
          <button
            onClick={() => setActiveTab('sequence')}
            className={`px-4 py-2 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
              activeTab === 'sequence'
                ? 'bg-navy-900 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            <LinkIcon className="w-3.5 h-3.5" />
            <span>Route-Stop Sequencer</span>
          </button>
        </div>
      </div>

      {/* TAB 1: ROUTES MASTER */}
      {activeTab === 'routes' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-navy-900 text-white uppercase text-[11px] font-semibold tracking-wider">
                  <th className="py-3.5 px-4">Code</th>
                  <th className="py-3.5 px-4">Route Name</th>
                  <th className="py-3.5 px-4">Start Point</th>
                  <th className="py-3.5 px-4">Destination</th>
                  <th className="py-3.5 px-4">Stops</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {routes.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-50 transition">
                    <td className="py-3.5 px-4 font-mono font-bold text-navy-900">
                      {r.route_code}
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900">
                      {r.route_name}
                    </td>
                    <td className="py-3.5 px-4 text-slate-600">{r.start_point}</td>
                    <td className="py-3.5 px-4 text-slate-600">{r.destination}</td>
                    <td className="py-3.5 px-4 font-mono font-semibold text-slate-800">
                      {r.total_stops || 0} stops
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                        {r.is_active ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2">
                      <button
                        onClick={() => openEditRoute(r)}
                        className="p-1.5 rounded text-slate-600 hover:text-navy-900 hover:bg-slate-100"
                        title="Edit Route"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteRoute(r.id)}
                        className="p-1.5 rounded text-slate-600 hover:text-red-600 hover:bg-red-50"
                        title="Delete Route"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: STOPS MASTER */}
      {activeTab === 'stops' && (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-navy-900 text-white uppercase text-[11px] font-semibold tracking-wider">
                  <th className="py-3.5 px-4">Stop ID</th>
                  <th className="py-3.5 px-4">Stop Name</th>
                  <th className="py-3.5 px-4">Landmark</th>
                  <th className="py-3.5 px-4">Coordinates (Lat, Lng)</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stops.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50 transition">
                    <td className="py-3.5 px-4 font-mono text-slate-400">#{s.id}</td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900">{s.stop_name}</td>
                    <td className="py-3.5 px-4 text-slate-600">{s.landmark || '—'}</td>
                    <td className="py-3.5 px-4 font-mono text-slate-500 text-[11px]">
                      {s.latitude && s.longitude ? `${s.latitude}, ${s.longitude}` : 'Campus Coordinates'}
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2">
                      <button
                        onClick={() => openEditStop(s)}
                        className="p-1.5 rounded text-slate-600 hover:text-navy-900 hover:bg-slate-100"
                        title="Edit Stop"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => handleDeleteStop(s.id)}
                        className="p-1.5 rounded text-slate-600 hover:text-red-600 hover:bg-red-50"
                        title="Delete Stop"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: ROUTE-STOP SEQUENCER */}
      {activeTab === 'sequence' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Select Route & Sequence List */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs">
            <div className="flex items-center justify-between mb-4 pb-4 border-b border-slate-100">
              <label className="text-xs font-bold text-slate-700 uppercase">Select Route:</label>
              <select
                value={selectedRouteId || ''}
                onChange={(e) => setSelectedRouteId(parseInt(e.target.value, 10))}
                className="text-xs py-1.5 px-3 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-navy-800"
              >
                {routes.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.route_code}: {r.route_name}
                  </option>
                ))}
              </select>
            </div>

            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-3">
              Ordered Stops Sequence:
            </h4>

            {!selectedRouteDetails?.stops || selectedRouteDetails.stops.length === 0 ? (
              <div className="py-8 text-center text-xs text-slate-400">No stops assigned to this route.</div>
            ) : (
              <div className="space-y-2">
                {selectedRouteDetails.stops.map((item) => (
                  <div
                    key={item.route_stop_id}
                    className="flex items-center justify-between p-3 rounded-lg border border-slate-200 bg-slate-50 text-xs"
                  >
                    <div className="flex items-center gap-3">
                      <span className="w-6 h-6 rounded-full bg-navy-900 text-white flex items-center justify-center font-bold text-[11px]">
                        {item.stop_order}
                      </span>
                      <div>
                        <div className="font-semibold text-slate-900">{item.stop_name}</div>
                        {item.landmark && <div className="text-[10px] text-slate-400">{item.landmark}</div>}
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="font-mono text-slate-700 font-semibold bg-white px-2 py-0.5 rounded border border-slate-200">
                        {item.scheduled_pickup_time || '08:00 AM'}
                      </span>
                      <button
                        onClick={() => handleRemoveStopFromRoute(item.stop_id)}
                        className="p-1 text-slate-400 hover:text-red-600 rounded transition"
                        title="Remove from Route"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Add Stop to Route Form */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200/80 p-6 shadow-xs h-fit">
            <h4 className="text-sm font-bold text-navy-950 mb-1 flex items-center gap-1.5">
              <Plus className="w-4 h-4 text-kleRed" />
              <span>Attach Stop to Route</span>
            </h4>
            <p className="text-xs text-slate-500 mb-4">
              Add a pickup landmark with scheduled arrival time
            </p>

            <form onSubmit={handleLinkStop} className="space-y-3 text-xs">
              <div>
                <label className="block font-medium text-slate-700 mb-1">Select Pickup Stop</label>
                <select
                  required
                  value={linkStopForm.stop_id}
                  onChange={(e) => setLinkStopForm({ ...linkStopForm, stop_id: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-navy-800"
                >
                  <option value="">-- Choose Stop from Directory --</option>
                  {stops.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.stop_name} {s.landmark ? `(${s.landmark})` : ''}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Sequence Order Number</label>
                <input
                  type="number"
                  min="1"
                  required
                  value={linkStopForm.stop_order}
                  onChange={(e) => setLinkStopForm({ ...linkStopForm, stop_order: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-navy-800"
                />
              </div>

              <div>
                <label className="block font-medium text-slate-700 mb-1">Scheduled Morning Timing</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 07:55 AM"
                  value={linkStopForm.scheduled_pickup_time}
                  onChange={(e) => setLinkStopForm({ ...linkStopForm, scheduled_pickup_time: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-navy-800"
                />
              </div>

              <button
                type="submit"
                className="w-full mt-2 py-2 px-4 rounded-lg bg-navy-900 hover:bg-navy-800 text-white font-semibold transition"
              >
                Add Stop to Sequence
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Route Modal */}
      <Modal
        isOpen={routeModalOpen}
        onClose={() => setRouteModalOpen(false)}
        title={routeModalMode === 'add' ? 'Create Campus Route' : 'Edit Route Details'}
      >
        {formError && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-700 text-xs">{formError}</div>
        )}
        <form onSubmit={handleRouteSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Route Code</label>
            <input
              type="text"
              required
              placeholder="e.g. R9"
              value={routeForm.route_code}
              onChange={(e) => setRouteForm({ ...routeForm, route_code: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg uppercase"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Route Name</label>
            <input
              type="text"
              required
              placeholder="e.g. Tilakwadi Main"
              value={routeForm.route_name}
              onChange={(e) => setRouteForm({ ...routeForm, route_name: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Start Origin Point</label>
            <input
              type="text"
              required
              placeholder="e.g. 3rd Railway Gate"
              value={routeForm.start_point}
              onChange={(e) => setRouteForm({ ...routeForm, start_point: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Destination Campus</label>
            <input
              type="text"
              required
              value={routeForm.destination}
              onChange={(e) => setRouteForm({ ...routeForm, destination: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Description</label>
            <textarea
              rows="2"
              value={routeForm.description}
              onChange={(e) => setRouteForm({ ...routeForm, description: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div className="pt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setRouteModalOpen(false)}
              className="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 rounded-lg bg-navy-900 text-white font-semibold"
            >
              {isSubmitting ? 'Saving...' : 'Save Route'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Stop Modal */}
      <Modal
        isOpen={stopModalOpen}
        onClose={() => setStopModalOpen(false)}
        title={stopModalMode === 'add' ? 'Register New Pickup Stop' : 'Edit Stop Landmark'}
      >
        {formError && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 text-red-700 text-xs">{formError}</div>
        )}
        <form onSubmit={handleStopSubmit} className="space-y-3 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Stop Landmark Name</label>
            <input
              type="text"
              required
              placeholder="e.g. Bogarves Bus Shelter"
              value={stopForm.stop_name}
              onChange={(e) => setStopForm({ ...stopForm, stop_name: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block font-medium text-slate-700 mb-1">Prominent Landmark Description</label>
            <input
              type="text"
              placeholder="e.g. Near Traffic Signal &amp; Bank"
              value={stopForm.landmark}
              onChange={(e) => setStopForm({ ...stopForm, landmark: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block font-medium text-slate-700 mb-1">Latitude (Optional)</label>
              <input
                type="number"
                step="any"
                value={stopForm.latitude}
                onChange={(e) => setStopForm({ ...stopForm, latitude: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 mb-1">Longitude (Optional)</label>
              <input
                type="number"
                step="any"
                value={stopForm.longitude}
                onChange={(e) => setStopForm({ ...stopForm, longitude: e.target.value })}
                className="w-full px-3 py-2 border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div className="pt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setStopModalOpen(false)}
              className="px-4 py-2 rounded-lg bg-slate-100 text-slate-700 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 rounded-lg bg-navy-900 text-white font-semibold"
            >
              {isSubmitting ? 'Saving...' : 'Save Stop'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

