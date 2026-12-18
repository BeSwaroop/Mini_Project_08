import React from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Bus, User, LogOut, LogIn, Calendar, MapPin, Shield } from 'lucide-react';

export default function Navbar() {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const getDashboardPath = () => {
    if (!user) return '/login';
    if (user.role === 'admin') return '/admin/dashboard';
    if (user.role === 'driver') return '/driver/dashboard';
    return '/student/dashboard';
  };

  const isActive = (path) => location.pathname === path;

  return (
    <header className="bg-navy-900 border-b border-navy-800 text-white sticky top-0 z-50 shadow-md">
      {/* Top micro-bar for official campus branding */}
      <div className="bg-navy-950 px-4 py-1.5 text-xs text-slate-300 border-b border-navy-800">
        <div className="max-w-7xl mx-auto flex justify-between items-center">
          <span className="font-medium tracking-wide">
            KLE Technological University — Dr. M. S. Sheshgiri Campus, Belagavi
          </span>
          <span className="hidden sm:inline text-slate-400">
            Transport Section | Udyambag, Belagavi
          </span>
        </div>
      </div>

      {/* Main navigation */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo & Portal title */}
          <Link to="/" className="flex items-center gap-3 group">
            <div className="w-10 h-10 rounded-lg bg-kleRed flex items-center justify-center text-white shadow-md group-hover:bg-kleRed-light transition-colors">
              <Bus className="w-6 h-6" />
            </div>
            <div>
              <div className="font-bold text-lg text-white leading-tight tracking-tight flex items-center gap-2">
                KLE Tech <span className="text-xs bg-kleRed/30 text-red-200 border border-kleRed/50 px-2 py-0.5 rounded font-medium">Bus Portal</span>
              </div>
              <div className="text-xs text-slate-300 font-light hidden sm:block">
                Campus Transport & Slot System
              </div>
            </div>
          </Link>

          {/* Nav links */}
          <nav className="flex items-center gap-1 sm:gap-2">
            <Link
              to="/"
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors ${
                isActive('/') ? 'bg-navy-800 text-white' : 'text-slate-300 hover:text-white hover:bg-navy-800/60'
              }`}
            >
              Home
            </Link>

            <Link
              to="/timetable"
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center gap-1.5 ${
                isActive('/timetable') ? 'bg-navy-800 text-white' : 'text-slate-300 hover:text-white hover:bg-navy-800/60'
              }`}
            >
              <Calendar className="w-4 h-4 text-red-400" />
              <span>Timetable</span>
            </Link>

            <Link
              to="/routes"
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-colors flex items-center gap-1.5 ${
                isActive('/routes') ? 'bg-navy-800 text-white' : 'text-slate-300 hover:text-white hover:bg-navy-800/60'
              }`}
            >
              <MapPin className="w-4 h-4 text-red-400" />
              <span>Routes (R1–R8)</span>
            </Link>

            {/* Auth actions */}
            {isAuthenticated ? (
              <div className="flex items-center gap-2 ml-2 pl-2 border-l border-navy-700">
                <Link
                  to={getDashboardPath()}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium bg-navy-800 hover:bg-navy-700 text-white border border-navy-700 transition-colors"
                >
                  <User className="w-4 h-4 text-slate-300" />
                  <span className="capitalize">{user.role} Dashboard</span>
                </Link>

                <button
                  onClick={handleLogout}
                  title="Sign Out"
                  className="p-2 text-slate-400 hover:text-red-400 hover:bg-navy-800 rounded-md transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <Link
                to="/login"
                className="ml-2 flex items-center gap-1.5 bg-kleRed hover:bg-kleRed-dark text-white text-sm font-medium px-4 py-1.5 rounded-md shadow transition-colors"
              >
                <LogIn className="w-4 h-4" />
                <span>Sign In</span>
              </Link>
            )}
          </nav>
        </div>
      </div>
    </header>
  );
}

