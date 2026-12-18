import React, { useEffect, useState } from 'react';
import { busAPI } from '../../services/api';
import Modal from '../../components/Modal';
import { Bus, Plus, Edit2, Trash2, CheckCircle2, AlertCircle, Filter, Search } from 'lucide-react';

export default function BusManagement() {
  const [buses, setBuses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState('');
  const [searchQuery, setSearchQuery] = useState('');

  // Modal States
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalMode, setModalMode] = useState('add'); // 'add' or 'edit'
  const [currentBusId, setCurrentBusId] = useState(null);
  const [formData, setFormData] = useState({
    bus_number: '',
    registration_number: '',
    total_seats: 50,
    status: 'active',
  });
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Delete Confirmation State
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [busToDelete, setBusToDelete] = useState(null);

  const fetchBuses = async () => {
    setLoading(true);
    try {
      const res = await busAPI.getAll(filterStatus || undefined);
      if (res.data.success) {
        setBuses(res.data.data);
      }
    } catch (err) {
      console.error('Failed to fetch buses:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchBuses();
  }, [filterStatus]);

  const openAddModal = () => {
    setModalMode('add');
    setCurrentBusId(null);
    setFormData({
      bus_number: '',
      registration_number: '',
      total_seats: 50,
      status: 'active',
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const openEditModal = (bus) => {
    setModalMode('edit');
    setCurrentBusId(bus.id);
    setFormData({
      bus_number: bus.bus_number,
      registration_number: bus.registration_number,
      total_seats: bus.total_seats,
      status: bus.status,
    });
    setFormError('');
    setIsModalOpen(true);
  };

  const handleFormSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.bus_number.trim() || !formData.registration_number.trim()) {
      setFormError('Please enter both Bus Number and Registration Number.');
      return;
    }

    setIsSubmitting(true);
    try {
      if (modalMode === 'add') {
        await busAPI.create(formData);
      } else {
        await busAPI.update(currentBusId, formData);
      }
      setIsModalOpen(false);
      fetchBuses();
    } catch (err) {
      setFormError(err.response?.data?.message || err.message || 'Operation failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const confirmDelete = (bus) => {
    setBusToDelete(bus);
    setDeleteModalOpen(true);
  };

  const handleDelete = async () => {
    if (!busToDelete) return;
    try {
      await busAPI.delete(busToDelete.id);
      setDeleteModalOpen(false);
      setBusToDelete(null);
      fetchBuses();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete bus record.');
    }
  };

  const filteredBuses = buses.filter((bus) => {
    const matchesSearch =
      bus.bus_number.toLowerCase().includes(searchQuery.toLowerCase()) ||
      bus.registration_number.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesSearch;
  });

  return (
    <div className="flex-1 bg-slate-50 py-8 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto w-full">
      {/* Header */}
      <div className="bg-white rounded-2xl p-6 sm:p-8 mb-8 border border-slate-200/80 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-xs font-semibold text-slate-700 mb-2">
              <Bus className="w-3.5 h-3.5 text-navy-900" />
              <span>Fleet Administration</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-navy-950 tracking-tight">
              Campus Bus Fleet Management
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-1">
              Add, update, and manage university vehicles and capacity records
            </p>
          </div>

          <button
            onClick={openAddModal}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-xs font-semibold shadow-xs transition"
          >
            <Plus className="w-4 h-4" />
            <span>Add New Bus</span>
          </button>
        </div>

        {/* Filter bar */}
        <div className="mt-6 pt-6 border-t border-slate-100 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="relative w-full sm:w-72">
            <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
            <input
              type="text"
              placeholder="Search by bus number or registration..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-navy-800"
            />
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Filter className="w-4 h-4 text-slate-400" />
            <label className="text-xs text-slate-600 font-medium">Status Filter:</label>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="text-xs py-1.5 px-3 border border-slate-300 rounded-lg bg-white focus:outline-none focus:ring-1 focus:ring-navy-800"
            >
              <option value="">All Statuses</option>
              <option value="active">Active</option>
              <option value="maintenance">Maintenance</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-xs text-slate-400">Loading bus records...</div>
        ) : filteredBuses.length === 0 ? (
          <div className="py-16 text-center text-xs text-slate-400">No buses matching criteria.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="bg-navy-900 text-white uppercase text-[11px] font-semibold tracking-wider">
                  <th className="py-3.5 px-4">Bus Number</th>
                  <th className="py-3.5 px-4">Registration No.</th>
                  <th className="py-3.5 px-4">Total Seats</th>
                  <th className="py-3.5 px-4">Status</th>
                  <th className="py-3.5 px-4">Registered On</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredBuses.map((bus) => (
                  <tr key={bus.id} className="hover:bg-slate-50 transition">
                    <td className="py-3.5 px-4 font-mono font-bold text-navy-900">
                      {bus.bus_number}
                    </td>
                    <td className="py-3.5 px-4 font-mono font-semibold text-slate-700">
                      {bus.registration_number}
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="font-bold text-slate-900">{bus.total_seats}</span>{' '}
                      <span className="text-slate-500 text-[11px]">Seats</span>
                    </td>
                    <td className="py-3.5 px-4">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded text-[10px] font-bold capitalize ${
                          bus.status === 'active'
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-200'
                            : bus.status === 'maintenance'
                            ? 'bg-amber-100 text-amber-800 border border-amber-200'
                            : 'bg-slate-100 text-slate-700 border border-slate-200'
                        }`}
                      >
                        {bus.status}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-slate-500 font-mono text-[11px]">
                      {bus.created_at ? new Date(bus.created_at).toLocaleDateString() : 'N/A'}
                    </td>
                    <td className="py-3.5 px-4 text-right space-x-2">
                      <button
                        onClick={() => openEditModal(bus)}
                        className="p-1.5 rounded text-slate-600 hover:text-navy-900 hover:bg-slate-100 transition"
                        title="Edit Bus"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => confirmDelete(bus)}
                        className="p-1.5 rounded text-slate-600 hover:text-red-600 hover:bg-red-50 transition"
                        title="Delete Bus"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Bus Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={modalMode === 'add' ? 'Add New University Bus' : 'Edit Bus Information'}
      >
        {formError && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{formError}</span>
          </div>
        )}

        <form onSubmit={handleFormSubmit} className="space-y-4 text-xs">
          <div>
            <label className="block font-medium text-slate-700 mb-1">Bus Number / Code</label>
            <input
              type="text"
              required
              placeholder="e.g. BUS-09"
              value={formData.bus_number}
              onChange={(e) => setFormData({ ...formData, bus_number: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-navy-800 uppercase"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">RTO Registration Number</label>
            <input
              type="text"
              required
              placeholder="e.g. KA-22-F-1019"
              value={formData.registration_number}
              onChange={(e) => setFormData({ ...formData, registration_number: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-navy-800 uppercase"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Total Seating Capacity</label>
            <input
              type="number"
              min="10"
              max="100"
              required
              value={formData.total_seats}
              onChange={(e) => setFormData({ ...formData, total_seats: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-navy-800"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">Operational Status</label>
            <select
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value })}
              className="w-full px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-1 focus:ring-navy-800 bg-white"
            >
              <option value="active">Active (On Campus Duty)</option>
              <option value="maintenance">Maintenance / Repair</option>
              <option value="inactive">Inactive / Reserve</option>
            </select>
          </div>

          <div className="pt-4 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 rounded-lg bg-navy-900 hover:bg-navy-800 text-white font-semibold flex items-center gap-1.5"
            >
              {isSubmitting ? 'Saving...' : modalMode === 'add' ? 'Register Bus' : 'Save Changes'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={deleteModalOpen}
        onClose={() => setDeleteModalOpen(false)}
        title="Confirm Bus Deletion"
      >
        <div className="text-xs space-y-4">
          <p className="text-slate-600 leading-relaxed">
            Are you sure you want to delete bus record <strong className="text-slate-900">{busToDelete?.bus_number}</strong> ({busToDelete?.registration_number})?
            This operation will remove it from active fleet records.
          </p>

          <div className="pt-4 flex justify-end gap-2 border-t border-slate-100">
            <button
              onClick={() => setDeleteModalOpen(false)}
              className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold"
            >
              Cancel
            </button>
            <button
              onClick={handleDelete}
              className="px-4 py-2 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold"
            >
              Confirm Delete
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

