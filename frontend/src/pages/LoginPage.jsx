import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Bus, Lock, User, AlertCircle, ArrowRight, KeyRound, Mail, CheckCircle2 } from 'lucide-react';

export default function LoginPage() {
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [selectedRole, setSelectedRole] = useState('student');
  const [isFirstLoginMode, setIsFirstLoginMode] = useState(false);

  // First-login password setup fields
  const [setupForm, setSetupForm] = useState({
    srn: '',
    email: '',
    new_password: '',
    confirm_password: '',
    setup_token: '',
  });

  const [error, setError] = useState('');
  const [infoMsg, setInfoMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const { login, completeFirstLoginSetup } = useAuth();
  const navigate = useNavigate();

  const handleRoleSelect = (role) => {
    setSelectedRole(role);
    setIsFirstLoginMode(false);
    setError('');
    setInfoMsg('');
    setIdentifier('');
    setPassword('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');

    if (!identifier.trim() || !password) {
      setError('Please provide your Email/SRN and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      const user = await login(identifier.trim(), password);
      if (user.role === 'admin') navigate('/admin/dashboard');
      else if (user.role === 'driver') navigate('/driver/dashboard');
      else navigate('/student/dashboard');
    } catch (err) {
      const code = err.response?.data?.code;
      const errRole = err.response?.data?.role;
      const serverMessage = err.response?.data?.message || err.message;
      if (code === 'ACCOUNT_SETUP_REQUIRED') {
        const detectedRole = errRole === 'driver' ? 'driver' : 'student';
        setIsFirstLoginMode(true);
        setSelectedRole(detectedRole);
        const trimmed = identifier.trim();
        setSetupForm((prev) => ({
          ...prev,
          srn: trimmed.includes('@') ? '' : trimmed.toUpperCase(),
          email: trimmed.includes('@')
            ? trimmed
            : detectedRole === 'driver'
            ? ''
            : `${trimmed.toUpperCase()}@kletech.ac.in`,
        }));
        setInfoMsg(serverMessage);
      } else {
        setError(serverMessage || 'Login failed. Please verify credentials.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleFirstLoginSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setInfoMsg('');

    if (!setupForm.srn.trim() || !setupForm.email.trim()) {
      setError(
        selectedRole === 'driver'
          ? 'Please provide both your Driver Code (e.g. DRV-01) and University Email ID.'
          : 'Please provide both your official SRN and College Email ID.'
      );
      return;
    }
    if (setupForm.new_password.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (setupForm.new_password !== setupForm.confirm_password) {
      setError('Passwords do not match.');
      return;
    }

    setIsSubmitting(true);
    try {
      const user = await completeFirstLoginSetup({
        srn: setupForm.srn.trim().toUpperCase(),
        email: setupForm.email.trim(),
        new_password: setupForm.new_password,
        setup_token: setupForm.setup_token.trim() || undefined,
      });
      if (user.role === 'admin') navigate('/admin/dashboard');
      else if (user.role === 'driver') navigate('/driver/dashboard');
      else navigate('/student/dashboard');
    } catch (err) {
      setError(err.response?.data?.message || err.message || 'Failed to activate account.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="flex-1 flex items-center justify-center py-12 px-4 sm:px-6 lg:px-8 bg-slate-100">
      <div className="max-w-md w-full">
        {/* University branding banner */}
        <div className="text-center mb-6">
          <div className="inline-flex w-14 h-14 rounded-2xl bg-navy-900 text-white items-center justify-center shadow-lg mb-3">
            <Bus className="w-8 h-8 text-kleRed" />
          </div>
          <h2 className="text-2xl font-bold text-navy-950 tracking-tight">
            KLE Technological University
          </h2>
          <p className="text-xs text-slate-500 font-medium mt-0.5">
            Dr. M. S. Sheshgiri Campus, Belagavi
          </p>
          <p className="text-xs text-slate-600 mt-2 font-medium">
            Campus Bus &amp; Transport Portal
          </p>
        </div>

        {/* Card */}
        <div className="bg-white rounded-2xl shadow-md border border-slate-200/80 p-6 sm:p-8">
          {/* Role Tabs */}
          <div className="mb-6">
            <label className="block text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
              Select Role Gateway
            </label>
            <div className="grid grid-cols-3 gap-2 bg-slate-100 p-1.5 rounded-lg border border-slate-200">
              {['student', 'driver', 'admin'].map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => handleRoleSelect(r)}
                  className={`py-1.5 text-xs font-semibold rounded-md capitalize transition-all ${
                    selectedRole === r
                      ? 'bg-navy-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {r}
                </button>
              ))}
            </div>
          </div>

          {/* Role Instructions */}
          <div className="mb-5 bg-slate-50 border border-slate-200/80 rounded-lg p-3 text-xs text-slate-600">
            <div className="flex items-center justify-between font-medium text-slate-700 mb-1">
              <span>{isFirstLoginMode ? 'First-Login Password Setup:' : 'Sign in as:'}</span>
              <span className="capitalize font-semibold text-navy-900">{selectedRole}</span>
            </div>
            <p className="text-[11px] text-slate-500">
              {isFirstLoginMode
                ? selectedRole === 'driver'
                  ? 'Verify your Driver Code (e.g. DRV-01) and registered university email to create your personal password.'
                  : 'Verify your official SRN and @kletech.ac.in email to create your personal password.'
                : selectedRole === 'student'
                ? 'Enter your university SRN (e.g. 02FE24BCS002) or college email.'
                : selectedRole === 'driver'
                ? 'Enter your Driver Code (e.g. DRV-01) or registered driver email.'
                : 'Enter authorized transport administrator credentials.'}
            </p>
          </div>

          {infoMsg && (
            <div className="mb-4 p-3 rounded-lg bg-blue-50 border border-blue-200 text-blue-800 text-xs flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{infoMsg}</span>
            </div>
          )}

          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-xs flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {isFirstLoginMode ? (
            <form onSubmit={handleFirstLoginSubmit} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {selectedRole === 'driver' ? 'Official Driver Code *' : 'Official SRN *'}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    required
                    value={setupForm.srn}
                    onChange={(e) => setSetupForm({ ...setupForm, srn: e.target.value })}
                    placeholder={selectedRole === 'driver' ? 'e.g. DRV-01' : 'e.g. 02FE24BCS002'}
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-800 uppercase"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {selectedRole === 'driver' ? 'Driver University Email ID *' : 'College Email ID *'}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Mail className="w-4 h-4" />
                  </div>
                  <input
                    type="email"
                    required
                    value={setupForm.email}
                    onChange={(e) => setSetupForm({ ...setupForm, email: e.target.value })}
                    placeholder={selectedRole === 'driver' ? 'driver01@kletech.ac.in' : '02FE24BCS002@kletech.ac.in'}
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Create Personal Password (min 8 chars) *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={setupForm.new_password}
                    onChange={(e) => setSetupForm({ ...setupForm, new_password: e.target.value })}
                    placeholder="At least 8 characters"
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Confirm Password *
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={setupForm.confirm_password}
                    onChange={(e) => setSetupForm({ ...setupForm, confirm_password: e.target.value })}
                    placeholder="Re-enter password"
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-800"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Admin Reset Token <span className="text-slate-400">(only if resetting an active account)</span>
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <KeyRound className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    value={setupForm.setup_token}
                    onChange={(e) => setSetupForm({ ...setupForm, setup_token: e.target.value })}
                    placeholder="Leave blank for first-time activation"
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg font-mono focus:outline-none focus:ring-2 focus:ring-navy-800"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full mt-2 py-2.5 px-4 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold shadow-sm flex items-center justify-center gap-2 transition disabled:opacity-70"
              >
                <span>{isSubmitting ? 'Activating Account...' : 'Activate & Sign In'}</span>
                <ArrowRight className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => {
                  setIsFirstLoginMode(false);
                  setError('');
                  setInfoMsg('');
                }}
                className="w-full py-2 text-xs font-semibold text-slate-600 hover:text-navy-900 transition"
              >
                &larr; Back to Standard Sign In
              </button>
            </form>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  {selectedRole === 'student'
                    ? 'SRN or College Email'
                    : selectedRole === 'driver'
                    ? 'Driver Code or Email Address'
                    : 'Email Address'}
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <User className="w-4 h-4" />
                  </div>
                  <input
                    type="text"
                    required
                    value={identifier}
                    onChange={(e) => setIdentifier(e.target.value)}
                    placeholder={
                      selectedRole === 'student'
                        ? 'e.g. 02FE24BCS002'
                        : selectedRole === 'driver'
                        ? 'e.g. DRV-01 or driver01@kletech.ac.in'
                        : 'e.g. admin@kletech.ac.in'
                    }
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-800 focus:border-transparent transition"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Password
                </label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
                    <Lock className="w-4 h-4" />
                  </div>
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-navy-800 focus:border-transparent transition"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full mt-2 py-2.5 px-4 rounded-lg bg-navy-900 hover:bg-navy-800 text-white text-sm font-semibold shadow-sm flex items-center justify-center gap-2 transition disabled:opacity-70"
              >
                {isSubmitting ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                    <span>Signing in...</span>
                  </>
                ) : (
                  <>
                    <span>Sign In to Portal</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>

              {(selectedRole === 'student' || selectedRole === 'driver') && (
                <div className="pt-3 border-t border-slate-100 text-center">
                  <button
                    type="button"
                    onClick={() => {
                      setIsFirstLoginMode(true);
                      setError('');
                      setInfoMsg('');
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-navy-900 hover:text-kleRed transition"
                  >
                    <KeyRound className="w-3.5 h-3.5" />
                    <span>
                      {selectedRole === 'driver'
                        ? 'First-Time Driver? Set Your Password Here'
                        : 'First-Time Student? Set Your Password Here'}
                    </span>
                  </button>
                </div>
              )}
            </form>
          )}
        </div>

        {/* Footer note */}
        <p className="mt-4 text-center text-xs text-slate-500">
          KLE Technological University • Belagavi Campus
        </p>
      </div>
    </div>
  );
}
