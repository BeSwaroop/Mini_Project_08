import axios from 'axios';

const api = axios.create({
  baseURL: '/api',
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor to attach JWT token
api.interceptors.request.use(
  (config) => {
    const token = localStorage.getItem('kle_bus_token');
    if (token) {
      config.headers['Authorization'] = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor to handle auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response && error.response.status === 401) {
      localStorage.removeItem('kle_bus_token');
      localStorage.removeItem('kle_bus_user');
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// Auth APIs
export const authAPI = {
  login: (credentials) => api.post('/auth/login', credentials),
  firstLoginSetup: (data) => api.post('/auth/first-login-setup', data),
  getMe: () => api.get('/auth/me'),
};

// Bus APIs
export const busAPI = {
  getAll: (status) => api.get('/buses', { params: { status } }),
  getById: (id) => api.get(`/buses/${id}`),
  create: (data) => api.post('/buses', data),
  update: (id, data) => api.put(`/buses/${id}`, data),
  delete: (id) => api.delete(`/buses/${id}`),
};

// Route APIs
export const routeAPI = {
  getAll: () => api.get('/routes'),
  getById: (id) => api.get(`/routes/${id}`),
  create: (data) => api.post('/routes', data),
  update: (id, data) => api.put(`/routes/${id}`, data),
  delete: (id) => api.delete(`/routes/${id}`),
  addStop: (routeId, data) => api.post(`/routes/${routeId}/stops`, data),
  removeStop: (routeId, stopId) => api.delete(`/routes/${routeId}/stops/${stopId}`),
};

// Stop APIs
export const stopAPI = {
  getAll: () => api.get('/stops'),
  getById: (id) => api.get(`/stops/${id}`),
  create: (data) => api.post('/stops', data),
  update: (id, data) => api.put(`/stops/${id}`, data),
  delete: (id) => api.delete(`/stops/${id}`),
};

// Trip & Timetable APIs
export const tripAPI = {
  getTimetable: (params) => api.get('/trips/timetable', { params }),
  getAll: () => api.get('/trips'),
  create: (data) => api.post('/trips', data),
  update: (id, data) => api.put(`/trips/${id}`, data),
  delete: (id) => api.delete(`/trips/${id}`),
  getDriverAssigned: () => api.get('/trips/driver/assigned'),
};

// Booking APIs (Category Reservation & One Active Restriction)
export const bookingAPI = {
  bookSeat: (data) => api.post('/bookings/book', data),
  getMyBookings: () => api.get('/bookings/my'),
  cancelBooking: (id) => api.put(`/bookings/${id}/cancel`),
};

// Waitlist APIs (FIFO Queue & Priority Queue)
export const waitlistAPI = {
  joinWaitlist: (data) => api.post('/waitlists/join', data),
  getMyWaitlists: () => api.get('/waitlists/my'),
  cancelWaitlist: (id) => api.put(`/waitlists/${id}/cancel`),
  getAllWaitlists: (params) => api.get('/waitlists/all', { params }),
  assignPriority: (id, data) => api.put(`/waitlists/${id}/priority`, data),
};

// DSA Engine APIs (Trip Search, Merge Sort, Quick Sort, Demonstration)
export const dsaAPI = {
  searchAndSort: (data) => api.post('/dsa/search-sort', data),
  demonstrate: () => api.get('/dsa/demonstrate'),
};

// Graph APIs (Belagavi City Topology & Dijkstra Shortest Path)
export const graphAPI = {
  getTopology: () => api.get('/graph/topology'),
  calculateShortestPath: (data) => api.post('/graph/shortest-path', data),
};

// OS Engine APIs (Concurrency Monitoring, Simulation, Automated Test Suites)
export const osAPI = {
  getMetrics: () => api.get('/os/metrics'),
  runSimulation: (data) => api.post('/os/simulate', data),
  runAutomatedTests: () => api.get('/os/run-tests'),
  resetMetrics: () => api.post('/os/reset-metrics'),
};

// Driver & Stop-Wise Passenger Tracking APIs
export const driverAPI = {
  getProfile: () => api.get('/driver/profile'),
  getAssignedTrips: (travelDate) => api.get('/driver/trips', { params: { travel_date: travelDate } }),
  getTripStopCounts: (tripId, travelDate) => api.get(`/driver/trips/${tripId}/stop-counts`, { params: { travel_date: travelDate } }),
  getTripPassengers: (tripId, travelDate) => api.get(`/driver/trips/${tripId}/passengers`, { params: { travel_date: travelDate } }),
  recordBoarding: (tripId, stopId, data) => api.post(`/driver/trips/${tripId}/stops/${stopId}/boarding`, data),

  // Admin Driver & Route Assignment Management
  getAllDrivers: () => api.get('/driver/admin/all'),
  createDriver: (data) => api.post('/driver/admin', data),
  updateDriver: (id, data) => api.put(`/driver/admin/${id}`, data),
  generateSetupToken: (driverId) => api.post(`/driver/admin/${driverId}/reset-token`),
  assignRoute: (driverIdOrData, maybeData) => {
    if (typeof driverIdOrData === 'object' && driverIdOrData !== null) {
      const driverId = driverIdOrData.driver_id || driverIdOrData.id;
      return api.post(`/driver/admin/${driverId}/assign-route`, driverIdOrData);
    }
    return api.post(`/driver/admin/${driverIdOrData}/assign-route`, maybeData);
  },
  assignTrip: (tripId, data) => api.post(`/driver/admin/trips/${tripId}/assign`, data),
  getUnassignedTrips: () => api.get('/driver/admin/trips/unassigned'),
  getPolicies: () => api.get('/driver/admin/policies'),
  updatePolicies: (data) => api.put('/driver/admin/policies', data),
  getTransportPolicies: () => api.get('/driver/admin/policies'),
  updateTransportPolicies: (data) => api.put('/driver/admin/policies', data),
  getAuditLogs: () => api.get('/driver/admin/audit-logs'),
};

// Admin Student Management & Import APIs
export const studentAPI = {
  getAllStudents: (params) => api.get('/students/admin/all', { params }),
  updatePickupStop: (studentId, pickup_stop_id) =>
    api.put(`/students/admin/${studentId}/pickup-stop`, { pickup_stop_id }),
  resolveConflict: (conflictId, resolution) =>
    api.post(`/students/admin/conflicts/${conflictId}/resolve`, { resolution }),
  generateSetupToken: (studentId) =>
    api.post(`/students/admin/${studentId}/reset-token`),
  importBatch: (data) => api.post('/students/admin/import', data),
};

export default api;
