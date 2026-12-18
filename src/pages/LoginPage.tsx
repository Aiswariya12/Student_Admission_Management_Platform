import React, { useEffect, useState } from 'react';
import { useNavigate } from '@tanstack/react-router';
import { motion, AnimatePresence } from 'framer-motion';
import { Lock, Mail, UserCheck, Shield, CheckCircle2, KeyRound, Eye, EyeOff } from 'lucide-react';
import { toast } from 'react-toastify';
import {
  apiFetch,
  clearAuthSession,
  getRoleHomePath,
  setAuthSession,
  ApiError,
  type AuthSessionUser,
} from '../lib/api.ts';
import { pageVariants } from '../lib/motion.ts';
import { CATEGORY_LABELS, type CategoryType } from '../../shared/types.ts';
import { validateEmail, validatePassword } from '../common/models.ts';
import { AlertBanner } from '../common/components/UiPrimitives.tsx';

const DEMO_ACCOUNTS = [
  {
    role: 'APPLICANT',
    label: 'Applicant (Aarav Sharma)',
    email: 'aarav.sharma2026@student.edu',
    color: 'glass-btn-primary text-white',
  },
  {
    role: 'DOC_VERIFIER',
    label: 'Verifier (Dr. Meera Rao)',
    email: 'dr.meera.rao@edu.in',
    color: 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-md shadow-emerald-500/30',
  },
  {
    role: 'ADMISSION_OFFICER',
    label: 'Officer (Prof. Deshmukh)',
    email: 'prof.deshmukh@edu.in',
    color: 'bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-md shadow-amber-500/30',
  },
  {
    role: 'SUPER_ADMIN',
    label: 'Super Admin (Dr. Kulkarni)',
    email: 'dr.kulkarni@edu.in',
    color: 'bg-gradient-to-r from-indigo-600 to-violet-600 text-white shadow-md shadow-indigo-500/30',
  },
];

export function LoginPage({ initialMode = 'login' }: { initialMode?: 'login' | 'register' }) {
  const navigate = useNavigate();
  const [mode, setMode] = useState<'login' | 'register' | 'otp'>(initialMode);
  const [email, setEmail] = useState(initialMode === 'register' ? '' : 'aarav.sharma2026@student.edu');
  const [password, setPassword] = useState(initialMode === 'register' ? '' : 'EduAdmit@2026');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [dob, setDob] = useState('2008-05-15');
  const [category, setCategory] = useState<CategoryType>('UNRESERVED');
  const [otp, setOtp] = useState('');
  const [otpPreview, setOtpPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setMode(initialMode);
    setError(null);
    setFieldErrors({});
    if (initialMode === 'register') {
      setEmail('');
      setPassword('');
    }
  }, [initialMode]);

  const routeAfterLogin = (user: AuthSessionUser) => {
    navigate({ to: getRoleHomePath(user.role) });
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const errs: Record<string, string> = {};
    const emailErr = validateEmail(email);
    if (emailErr) errs.email = emailErr;
    const passErr = validatePassword(password, 1);
    if (passErr) errs.password = passErr;
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) {
      toast.error('Please fix the highlighted login fields.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch<{ token: string; user: AuthSessionUser }>('/api/v1/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), password }),
      });
      setAuthSession(res.token, res.user);
      toast.success(`Signed in as ${res.user.full_name} (${res.user.role.replace('_', ' ')})`);
      routeAfterLogin(res.user);
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Login failed.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const errs: Record<string, string> = {};
    if (fullName.trim().length < 2) errs.fullName = 'Full name must be at least 2 characters.';
    const emailErr = validateEmail(email);
    if (emailErr) errs.email = emailErr;
    const passErr = validatePassword(password, 6);
    if (passErr) errs.password = passErr;
    if (!dob) errs.dob = 'Date of birth is required.';
    else {
      const age = (Date.now() - new Date(dob).getTime()) / (365.25 * 24 * 3600 * 1000);
      if (Number.isNaN(age) || age < 14) errs.dob = 'Applicant must be at least 14 years old.';
    }
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) {
      toast.error('Please fix the highlighted registration fields.');
      return;
    }

    setLoading(true);
    try {
      const res = await apiFetch<{ otp_preview: string; email: string }>('/api/v1/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          email: email.trim(),
          password,
          full_name: fullName.trim(),
          dob,
          category,
        }),
      });
      setOtpPreview(res.otp_preview);
      setOtp(res.otp_preview);
      toast.success('Account created! Please verify the OTP to continue to Sign In.');
      setMode('otp');
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'Registration failed.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (otp.trim().length !== 6) {
      setFieldErrors({ otp: 'Enter the 6-digit OTP code.' });
      toast.error('Enter the 6-digit OTP code.');
      return;
    }
    setFieldErrors({});
    setLoading(true);
    try {
      await apiFetch<{ token: string; user: AuthSessionUser }>('/api/v1/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), otp: otp.trim() }),
      });
      // Redirect to Login page after registration/OTP verification without auto-logging in
      clearAuthSession();
      setPassword('');
      setOtp('');
      setOtpPreview(null);
      setMode('login');
      toast.success('Registration verified! Please sign in with your credentials.');
      navigate({ to: '/login' });
    } catch (err) {
      const msg = err instanceof ApiError ? err.message : 'OTP verification failed.';
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="max-w-5xl mx-auto py-4"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden shadow-[0_20px_50px_-14px_rgba(37,99,235,0.22)] border border-white/90 glass-panel">
        <div className="lg:col-span-5 bg-gradient-to-br from-[#EFF6FF]/95 via-[#DCEBFF]/90 to-[#BFD9FF]/90 text-slate-900 p-6 sm:p-9 flex flex-col justify-between relative overflow-hidden border-b lg:border-b-0 lg:border-r border-white/80">
          <div className="pointer-events-none absolute -top-16 -right-16 w-56 h-56 rounded-full bg-blue-400/25 blur-3xl" />
          <div className="space-y-5 relative z-10">
            <span className="inline-block px-3 py-1 rounded-full glass-pill text-[11px] font-bold tracking-wider text-blue-700">
              REPLACING LEGACY PAPER WORKFLOWS
            </span>
            <h1 className="text-2xl sm:text-3xl font-extrabold leading-tight">
              Centralized, Transparent &amp;{' '}
              <span className="bg-gradient-to-r from-blue-700 to-indigo-600 bg-clip-text text-transparent">
                Tamper-Proof
              </span>{' '}
              Admission Lifecycle
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              EduAdmit enforces least-privilege Role-Based Access Control (RBAC), BCrypt password
              hashing, 15-minute brute-force lockout protection, and immutable audit trails.
            </p>

            <div className="grid grid-cols-2 gap-3 pt-2">
              {[
                { val: '92% Faster', lbl: 'Merit Turnaround', cls: 'text-blue-700' },
                { val: '0% Errors', lbl: 'Duplicate Checks', cls: 'text-emerald-700' },
                { val: '4 Roles', lbl: 'RBAC Workspaces', cls: 'text-violet-700' },
                { val: '100%', lbl: 'Immutable Audits', cls: 'text-amber-700' },
              ].map((s) => (
                <div key={s.lbl} className="rounded-xl glass-card p-3">
                  <div className={`text-base font-extrabold ${s.cls}`}>{s.val}</div>
                  <div className="text-[11px] text-slate-600">{s.lbl}</div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-8 pt-4 border-t border-blue-200/70 text-[11px] text-slate-600 relative z-10">
            Secured with JWT Bearer RBAC • DPDP Act 2023 Compliant • 5-Attempt Lockout Guard
          </div>
        </div>

        <div className="lg:col-span-7 p-5 sm:p-9 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-slate-900">
                {mode === 'login'
                  ? 'Sign In to EduAdmit'
                  : mode === 'register'
                  ? 'Create Applicant Account'
                  : 'Verify Email OTP'}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {mode === 'login'
                  ? 'Select a quick role preset or authenticate with your credentials'
                  : 'Register a new applicant profile for Academic Cycle 2026-27'}
              </p>
            </div>
            <div className="flex rounded-xl glass-pill p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                  setFieldErrors({});
                  navigate({ to: '/login' });
                }}
                className={`px-3.5 py-1.5 rounded-lg transition-all ${
                  mode === 'login' ? 'glass-btn-primary shadow-sm' : 'text-slate-600 hover:text-blue-700'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setEmail('');
                  setPassword('');
                  setError(null);
                  setFieldErrors({});
                  navigate({ to: '/register' });
                }}
                className={`px-3.5 py-1.5 rounded-lg transition-all ${
                  mode === 'register' ? 'glass-btn-primary shadow-sm' : 'text-slate-600 hover:text-blue-700'
                }`}
              >
                Register
              </button>
            </div>
          </div>

          {mode === 'login' && (
            <div className="space-y-2">
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                Quick-Fill Institutional Roles (Password: EduAdmit@2026)
              </div>
              <div className="grid sm:grid-cols-2 gap-2">
                {DEMO_ACCOUNTS.map((acc) => (
                  <button
                    key={acc.role}
                    type="button"
                    onClick={() => {
                      setEmail(acc.email);
                      setPassword('EduAdmit@2026');
                      setError(null);
                      setFieldErrors({});
                    }}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold text-left transition-transform active:scale-95 flex items-center justify-between ${
                      email === acc.email
                        ? `${acc.color}`
                        : 'glass-pill text-slate-700 hover:text-blue-700'
                    }`}
                  >
                    <span className="truncate">{acc.label}</span>
                    <Shield className="w-3.5 h-3.5 shrink-0 opacity-80" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {error && <AlertBanner type="err" message={error} />}

          <AnimatePresence mode="wait">
            {mode === 'login' && (
              <motion.form
                key="login-form"
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                onSubmit={handleLogin}
                noValidate
                className="space-y-4"
              >
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Registered Email Address
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={`w-full pl-10 pr-4 py-2.5 rounded-xl glass-input text-sm ${
                        fieldErrors.email ? 'border-rose-400 bg-rose-50/50' : ''
                      }`}
                    />
                  </div>
                  {fieldErrors.email && (
                    <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldErrors.email}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Password (BCrypt Protected)
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className={`w-full pl-10 pr-10 py-2.5 rounded-xl glass-input text-sm ${
                        fieldErrors.password ? 'border-rose-400 bg-rose-50/50' : ''
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldErrors.password}</p>
                  )}
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl glass-btn-primary disabled:opacity-50 text-sm font-bold transition-transform active:scale-98"
                >
                  {loading ? 'Authenticating...' : 'Sign In & Issue JWT Token'}
                </button>
              </motion.form>
            )}

            {mode === 'register' && (
              <motion.form
                key="register-form"
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                onSubmit={handleRegister}
                noValidate
                className="space-y-4"
              >
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Full Name</label>
                    <input
                      type="text"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      placeholder="e.g., Priya Nair"
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-sm ${
                        fieldErrors.fullName ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
                      }`}
                    />
                    {fieldErrors.fullName && (
                      <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldErrors.fullName}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Date of Birth</label>
                    <input
                      type="date"
                      value={dob}
                      onChange={(e) => setDob(e.target.value)}
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-sm ${
                        fieldErrors.dob ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
                      }`}
                    />
                    {fieldErrors.dob && (
                      <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldErrors.dob}</p>
                    )}
                  </div>
                </div>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">Email Address</label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="student@example.edu"
                      className={`w-full px-3.5 py-2.5 rounded-xl border text-sm ${
                        fieldErrors.email ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
                      }`}
                    />
                    {fieldErrors.email && (
                      <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldErrors.email}</p>
                    )}
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Reservation Category
                    </label>
                    <select
                      value={category}
                      onChange={(e) => setCategory(e.target.value as CategoryType)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm bg-white"
                    >
                      {Object.entries(CATEGORY_LABELS).map(([k, lbl]) => (
                        <option key={k} value={k}>
                          {lbl}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Create Password (min. 6 chars)
                  </label>
                  <div className="relative">
                    <input
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className={`w-full px-3.5 pr-10 py-2.5 rounded-xl border text-sm ${
                        fieldErrors.password ? 'border-rose-400 bg-rose-50/40' : 'border-slate-300'
                      }`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((s) => !s)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldErrors.password}</p>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition-colors flex items-center justify-center gap-2"
                >
                  <UserCheck className="w-4 h-4" />
                  {loading ? 'Creating Account...' : 'Create Applicant Account & Send OTP'}
                </button>
              </motion.form>
            )}

            {mode === 'otp' && (
              <motion.form
                key="otp-form"
                initial={{ opacity: 0, scale: 0.97 }}
                animate={{ opacity: 1, scale: 1 }}
                onSubmit={handleVerifyOtp}
                className="space-y-4"
              >
                {otpPreview && (
                  <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      Sandbox Email OTP Dispatched: <strong className="font-mono text-sm">{otpPreview}</strong>
                    </span>
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Enter 6-Digit Email Verification OTP
                  </label>
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      maxLength={6}
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm font-mono tracking-widest"
                    />
                  </div>
                  {fieldErrors.otp && (
                    <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldErrors.otp}</p>
                  )}
                </div>
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl glass-btn-primary text-sm font-bold transition-transform active:scale-98"
                >
                  {loading ? 'Verifying...' : 'Verify OTP & Go to Sign In'}
                </button>
              </motion.form>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}
