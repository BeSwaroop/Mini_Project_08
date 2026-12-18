import React from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';

// Portal Pages
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import StudentDashboard from './pages/student/StudentDashboard';
import DriverDashboard from './pages/driver/DriverDashboard';
import AdminDashboard from './pages/admin/AdminDashboard';
import TimetablePage from './pages/common/TimetablePage';
import RouteDetailsPage from './pages/common/RouteDetailsPage';
import BusManagement from './pages/admin/BusManagement';
import RouteManagement from './pages/admin/RouteManagement';
import DriverManagement from './pages/admin/DriverManagement';
import StudentManagement from './pages/admin/StudentManagement';
import WaitlistManagement from './pages/admin/WaitlistManagement';
import RouteGraphViewer from './pages/admin/RouteGraphViewer';
import DsaDemonstrationPanel from './pages/admin/DsaDemonstrationPanel';
import OsEngineDemonstrationPanel from './pages/admin/OsEngineDemonstrationPanel';
import NotFound from './pages/NotFound';

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="min-h-screen flex flex-col bg-slate-50">
          <Navbar />
          <main className="flex-1 flex flex-col">
            <Routes>
              {/* Public Pages */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/timetable" element={<TimetablePage />} />
              <Route path="/routes" element={<RouteDetailsPage />} />

              {/* Student & Faculty Reservation Pages */}
              <Route
                path="/student/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['student', 'faculty']}>
                    <StudentDashboard />
                  </ProtectedRoute>
                }
              />

              {/* Driver Role Pages */}
              <Route
                path="/driver/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['driver']}>
                    <DriverDashboard />
                  </ProtectedRoute>
                }
              />

              {/* Admin / Faculty Role Pages */}
              <Route
                path="/admin/dashboard"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <AdminDashboard />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/buses"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <BusManagement />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/routes"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <RouteManagement />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/drivers"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <DriverManagement />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/students"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <StudentManagement />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/waitlists"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <WaitlistManagement />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/graph"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <RouteGraphViewer />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/dsa-panel"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <DsaDemonstrationPanel />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin/os-engine"
                element={
                  <ProtectedRoute allowedRoles={['admin']}>
                    <OsEngineDemonstrationPanel />
                  </ProtectedRoute>
                }
              />

              {/* Catch-all 404 */}
              <Route path="*" element={<NotFound />} />
            </Routes>
          </main>
          <Footer />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}

