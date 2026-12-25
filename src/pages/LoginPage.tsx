import React, { useEffect, useId, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Crown,
  Eye,
  EyeOff,
  FileCheck2,
  Globe,
  GraduationCap,
  KeyRound,
  Lock,
  Mail,
  ShieldCheck,
  TrendingUp,
  UserCheck,
} from 'lucide-react';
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
import { CATEGORY_LABELS, type CategoryType, type UserRoleType } from '../../shared/types.ts';
import { validateEmail, validatePassword } from '../common/models.ts';
import { AlertBanner } from '../common/components/UiPrimitives.tsx';

const REMEMBER_EMAIL_KEY = 'eduadmit_remember_email';

interface DemoRoleCard {
  role: UserRoleType;
  title: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
  tone: 'emerald' | 'gold';
  email?: string;
  password?: string;
}

const DEMO_ROLES: DemoRoleCard[] = [
  {
    role: 'APPLICANT',
    title: 'Applicant',
    subtitle: 'Apply & Track',
    icon: GraduationCap,
    tone: 'emerald',
  },
  {
    role: 'DOC_VERIFIER',
    title: 'Doc Verifier',
    subtitle: 'Verify Documents',
    icon: FileCheck2,
    tone: 'gold',
    email: 'dr.meera.rao@edu.in',
    password: 'EduAdmit@2026',
  },
  {
    role: 'ADMISSION_OFFICER',
    title: 'Admission Officer',
    subtitle: 'Review & Decide',
    icon: Building2,
    tone: 'emerald',
    email: 'prof.deshmukh@edu.in',
    password: 'EduAdmit@2026',
  },
  {
    role: 'SUPER_ADMIN',
    title: 'Super Admin',
    subtitle: 'Full System Control',
    icon: Crown,
    tone: 'gold',
    email: 'dr.kulkarni@edu.in',
    password: 'EduAdmit@2026',
  },
];

export function LoginPage({ initialMode = 'login' }: { initialMode?: 'login' | 'register' }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const uid = useId().replace(/:/g, '');
  const [mode, setMode] = useState<'login' | 'register' | 'otp'>(initialMode);
  const [email, setEmail] = useState(() => {
    try {
      return localStorage.getItem(REMEMBER_EMAIL_KEY) ?? '';
    } catch {
      return '';
    }
  });
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(() => {
    try {
      return Boolean(localStorage.getItem(REMEMBER_EMAIL_KEY));
    } catch {
      return false;
    }
  });
  const [selectedDemoRole, setSelectedDemoRole] = useState<UserRoleType>('APPLICANT');
  const [showPassword, setShowPassword] = useState(false);
  const [fullName, setFullName] = useState('');
  const [dob, setDob] = useState('');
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

  const clearFieldErr = (key: string) => {
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    if (error) setError(null);
  };

  const routeAfterLogin = (user: AuthSessionUser) => {
    navigate({ to: getRoleHomePath(user.role) });
  };

  const handleSelectDemoRole = (card: DemoRoleCard) => {
    setSelectedDemoRole(card.role);
    setError(null);
    setFieldErrors({});
    if (card.email && card.password) {
      setMode('login');
      setEmail(card.email);
      setPassword(card.password);
      toast.info(`Filled ${card.title} credentials — click Sign In Securely.`);
    } else {
      setEmail('');
      setPassword('');
      toast.info('Enter your registered applicant email & password, or create a new account below.');
    }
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
      try {
        if (rememberMe) localStorage.setItem(REMEMBER_EMAIL_KEY, email.trim());
        else localStorage.removeItem(REMEMBER_EMAIL_KEY);
      } catch {
        // Ignore storage restrictions
      }
      queryClient.clear();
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

  const crestGoldId = `loginCrestGold-${uid}`;
  const crestBgId = `loginCrestBg-${uid}`;
  const campusSkyId = `loginCampusSky-${uid}`;

  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="max-w-[1140px] mx-auto py-2 sm:py-4"
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 rounded-[1.5rem] overflow-hidden shadow-[0_26px_65px_-22px_rgba(4,24,19,0.34)] border border-[#D4E2DA] bg-[#FCFDFB]">
        {/* LEFT SHOWCASE PANEL: Deep Botanical Forest Emerald */}
        <div
          className="lg:col-span-6 p-6 sm:p-8 lg:p-9 text-white flex flex-col justify-between gap-6 relative overflow-hidden"
          style={{
            background:
              'radial-gradient(ellipse 70% 50% at 15% 15%, rgba(16, 185, 129, 0.24) 0%, transparent 65%), radial-gradient(ellipse 60% 45% at 88% 85%, rgba(198, 159, 61, 0.16) 0%, transparent 62%), linear-gradient(160deg, #041A14 0%, #07261E 55%, #041611 100%)',
          }}
        >
          {/* Subtle Botanical Waves */}
          <svg
            viewBox="0 0 500 700"
            className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.08]"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path d="M-20 420 Q140 340 280 460 T540 500" fill="none" stroke="#E5C158" strokeWidth="1.2" />
            <path d="M-30 510 Q160 440 310 540 T540 610" fill="none" stroke="#6EE7B7" strokeWidth="1" />
          </svg>

          {/* Brand Header */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <svg viewBox="0 0 44 48" className="w-9 h-10 shrink-0" aria-hidden="true">
                <defs>
                  <linearGradient id={crestGoldId} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#F0D47E" />
                    <stop offset="100%" stopColor="#A98225" />
                  </linearGradient>
                  <linearGradient id={crestBgId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0E4232" />
                    <stop offset="100%" stopColor="#041914" />
                  </linearGradient>
                </defs>
                <path
                  d="M22 2 L40 9 V23 C40 34 32 42 22 46 C12 42 4 34 4 23 V9 Z"
                  fill={`url(#${crestBgId})`}
                  stroke={`url(#${crestGoldId})`}
                  strokeWidth="2.3"
                />
                <text
                  x="22"
                  y="29"
                  textAnchor="middle"
                  fill={`url(#${crestGoldId})`}
                  fontSize="14"
                  fontWeight="800"
                  fontFamily="Plus Jakarta Sans, Inter, sans-serif"
                >
                  EA
                </text>
              </svg>
              <div>
                <div className="text-lg font-extrabold tracking-tight text-white leading-none">
                  EduAdmit
                </div>
                <div className="text-[8.5px] font-bold uppercase tracking-[0.22em] text-[#DFC066] mt-1">
                  Admissions Portal
                </div>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/8 border border-white/15 text-[10.5px] font-semibold text-[#D6E7DF]">
              <Globe className="w-3 h-3 text-[#E5C158]" />
              Secure Admissions System
            </span>
          </div>

          {/* Editorial Headline */}
          <div className="relative z-10 space-y-3">
            <h1
              className="text-3xl sm:text-[2.6rem] leading-[1.1] tracking-tight text-white"
              style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
            >
              Admissions,{' '}
              <span className="italic text-[#E5C158]">clarified.</span>
              <br />
              Futures admitted.
            </h1>
            <p className="text-xs sm:text-[13px] text-[#A9C4B9] max-w-md leading-relaxed">
              A secure, end-to-end portal for applicants, verifiers and admission teams — from first
              application to final offer.
            </p>
          </div>

          {/* Architectural Campus Preview Card + Floating Verification Badge */}
          <div className="relative z-10">
            <div className="rounded-2xl overflow-hidden border border-[#C69F3D]/40 shadow-[0_18px_36px_-16px_rgba(0,0,0,0.55)] bg-[#092C22]">
              <svg
                viewBox="0 0 520 185"
                className="w-full h-40 sm:h-44 block"
                preserveAspectRatio="xMidYMid slice"
                aria-hidden="true"
              >
                <defs>
                  <linearGradient id={campusSkyId} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#0E4234" />
                    <stop offset="55%" stopColor="#1B5E4A" />
                    <stop offset="100%" stopColor="#2E4A36" />
                  </linearGradient>
                </defs>
                <rect width="520" height="185" fill={`url(#${campusSkyId})`} />
                {/* Subtle Warm Sun Aura */}
                <circle cx="405" cy="48" r="56" fill="#E5C158" fillOpacity="0.16" />
                <circle cx="405" cy="48" r="24" fill="#F4D982" fillOpacity="0.22" />
                {/* Architectural Campus Skyline */}
                <path d="M0 155 L0 120 L48 120 L48 155 Z" fill="#0B3328" />
                <path d="M60 155 L60 95 L130 95 L130 155 Z" fill="#0F4234" stroke="#6EE7B7" strokeOpacity="0.25" />
                <polygon points="160,92 245,52 330,92" fill="#174D3C" stroke="#E5C158" strokeOpacity="0.45" />
                <rect x="172" y="92" width="146" height="63" fill="#123F32" stroke="#9FE5C7" strokeOpacity="0.28" />
                <rect x="236" y="34" width="18" height="22" fill="#1C5B47" />
                <polygon points="233,34 245,18 257,34" fill="#C69F3D" fillOpacity="0.75" />
                {/* Campus Windows */}
                {[104, 122, 140].map((y) => (
                  <g key={y} fill="#E5C158" fillOpacity="0.42">
                    <rect x="188" y={y} width="12" height="10" rx="1.5" />
                    <rect x="212" y={y} width="12" height="10" rx="1.5" />
                    <rect x="239" y={y} width="12" height="10" rx="1.5" />
                    <rect x="266" y={y} width="12" height="10" rx="1.5" />
                    <rect x="290" y={y} width="12" height="10" rx="1.5" />
                  </g>
                ))}
                <rect x="342" y="106" width="90" height="49" fill="#0D382C" stroke="#6EE7B7" strokeOpacity="0.2" />
                {/* Greenery Foreground */}
                <circle cx="96" cy="148" r="24" fill="#10B981" fillOpacity="0.30" />
                <circle cx="386" cy="146" r="26" fill="#059669" fillOpacity="0.32" />
                <circle cx="436" cy="150" r="30" fill="#10B981" fillOpacity="0.25" />
                <rect x="0" y="155" width="520" height="30" fill="#062119" />
              </svg>
            </div>

            {/* Floating Verification Pill */}
            <div className="mt-3 sm:mt-0 sm:absolute sm:-bottom-4 sm:left-4 rounded-xl bg-[#07231B]/95 border border-emerald-400/35 backdrop-blur-md p-3 shadow-xl w-full sm:w-64 space-y-2">
              <div className="flex items-center gap-2.5">
                <div className="w-7 h-7 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                </div>
                <div className="min-w-0">
                  <div className="text-[11.5px] font-bold text-white leading-tight">
                    SHA-256 Verified Vault
                  </div>
                  <div className="text-[9.5px] font-mono text-[#90B5A6]">
                    ACID MySQL • RBAC Enforced
                  </div>
                </div>
              </div>
              <div className="space-y-1">
                <div className="flex justify-between text-[9.5px] font-semibold text-[#B5D0C5]">
                  <span>Document Integrity Check</span>
                  <span className="text-[#E5C158] font-mono">100%</span>
                </div>
                <div className="h-1.5 rounded-full bg-white/12 overflow-hidden">
                  <div className="h-full w-full rounded-full bg-gradient-to-r from-[#10B981] to-[#E5C158]" />
                </div>
              </div>
            </div>
          </div>

          {/* Bottom 3 Feature Pillars */}
          <div className="relative z-10 pt-2 sm:pt-5 grid grid-cols-3 gap-3 border-t border-white/10">
            {[
              { icon: ShieldCheck, title: 'Verified Docs', sub: 'Fast, trusted checks' },
              { icon: TrendingUp, title: 'Live Tracking', sub: '7-stage status updates' },
              { icon: GraduationCap, title: 'Fair Merit', sub: 'Transparent ranking' },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div key={feat.title} className="text-center space-y-1">
                  <Icon className="w-5 h-5 text-[#E5C158] mx-auto" />
                  <div className="text-[11px] font-bold text-white leading-tight">{feat.title}</div>
                  <div className="text-[9.5px] text-[#8FB2A4] leading-tight">{feat.sub}</div>
                </div>
              );
            })}
          </div>

          <div className="relative z-10 text-[10.5px] text-[#7DA192] flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/8">
            <span>BCrypt + JWT • 5-Attempt Lockout Guard</span>
            <span className="text-[#D7B55B] font-semibold">DPDP Act 2023 Compliant</span>
          </div>
        </div>

        {/* RIGHT FORM PANEL: Carbon Copy of Circled Warm Ivory Sign-In Card */}
        <div className="lg:col-span-6 p-5 sm:p-8 lg:p-10 flex flex-col justify-between gap-6 relative overflow-hidden bg-[#FAFBF8]">
          {/* Subtle Botanical Watermark Leaf SVG */}
          <svg
            viewBox="0 0 220 260"
            className="pointer-events-none absolute -bottom-10 -right-10 w-52 h-60 opacity-[0.07]"
            aria-hidden="true"
          >
            <path
              d="M190 250 C120 180 120 90 190 20 C210 95 215 175 190 250 Z"
              fill="#0B6B4F"
            />
            <path
              d="M140 245 C80 200 50 135 80 60 C125 110 148 175 140 245 Z"
              fill="#0B6B4F"
            />
          </svg>

          {/* Top Micro-Header */}
          <div className="relative z-10 flex items-center justify-between gap-2 text-[11px]">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EDF3EF] border border-[#D7E3DC] font-mono font-semibold text-[#2E483F]">
              <Lock className="w-3 h-3 text-[#0B6B4F]" />
              /{mode === 'register' ? 'register' : 'login'}
            </span>
            <span className="text-[#647E74]">
              Need help?{' '}
              <Link to="/schedule" className="font-bold text-[#0B6B4F] hover:underline">
                Contact Support
              </Link>
            </span>
          </div>

          {/* Center Form Body */}
          <div className="relative z-10 space-y-5 my-auto max-w-[400px] w-full mx-auto">
            {/* Editorial Title */}
            <div className="text-center space-y-1.5">
              <div className="flex items-center justify-center gap-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[#B89029]">
                <span className="w-8 h-px bg-[#DFD2AE]" />
                <span>
                  {mode === 'login'
                    ? 'Welcome Back'
                    : mode === 'register'
                    ? 'New Applicant'
                    : 'Verify Email'}
                </span>
                <span className="w-8 h-px bg-[#DFD2AE]" />
              </div>
              <h2
                className="text-2xl sm:text-[2rem] font-bold text-[#0A221B] tracking-tight leading-tight"
                style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
              >
                {mode === 'login'
                  ? 'Sign in to your account'
                  : mode === 'register'
                  ? 'Create your account'
                  : 'Enter verification OTP'}
              </h2>
              <p className="text-xs text-[#647E74]">
                {mode === 'login'
                  ? 'Enter your credentials to continue to your EduAdmit dashboard.'
                  : mode === 'register'
                  ? 'Register your applicant profile to start applying online.'
                  : 'Enter the 6-digit code issued to verify your email address.'}
              </p>
            </div>

            {error && <AlertBanner type="err" message={error} />}

            <AnimatePresence mode="wait">
              {mode === 'login' && (
                <motion.form
                  key="login-form"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  onSubmit={handleLogin}
                  noValidate
                  className="space-y-3.5"
                >
                  <div>
                    <label className="block text-xs font-bold text-[#203830] mb-1">
                      Email Address
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#7D968C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="email"
                        value={email}
                        placeholder="you@university.edu"
                        onChange={(e) => {
                          setEmail(e.target.value);
                          clearFieldErr('email');
                        }}
                        className={`w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border text-sm text-[#08211A] placeholder:text-[#98ADA5] focus:outline-none focus:ring-2 focus:ring-emerald-600/15 transition-all ${
                          fieldErrors.email
                            ? 'border-rose-400 bg-rose-50/40'
                            : 'border-[#D5E1DA] focus:border-[#0B6B4F]'
                        }`}
                      />
                    </div>
                    {fieldErrors.email && (
                      <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldErrors.email}</p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-[#203830] mb-1">
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#7D968C] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        placeholder="••••••••••••"
                        onChange={(e) => {
                          setPassword(e.target.value);
                          clearFieldErr('password');
                        }}
                        className={`w-full pl-10 pr-10 py-2.5 rounded-xl bg-white border text-sm text-[#08211A] placeholder:text-[#98ADA5] focus:outline-none focus:ring-2 focus:ring-emerald-600/15 transition-all ${
                          fieldErrors.password
                            ? 'border-rose-400 bg-rose-50/40'
                            : 'border-[#D5E1DA] focus:border-[#0B6B4F]'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7D968C] hover:text-[#0B6B4F]"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                    {fieldErrors.password && (
                      <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldErrors.password}</p>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-[11.5px] pt-0.5">
                    <label className="inline-flex items-center gap-2 text-[#455F55] font-medium cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="w-3.5 h-3.5 rounded accent-[#0B6B4F] cursor-pointer"
                      />
                      Remember me
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        toast.info('Contact Super Admin (dr.kulkarni@edu.in) to unlock or reset your account.')
                      }
                      className="font-bold text-[#0B6B4F] hover:underline"
                    >
                      Forgot password?
                    </button>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-[#0B3D2E] via-[#126249] to-[#0B3D2E] hover:brightness-110 disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-[0_12px_24px_-10px_rgba(11,61,46,0.55)] transition-all active:scale-[0.985]"
                  >
                    <Lock className="w-3.5 h-3.5 text-[#E5C158]" />
                    <span>{loading ? 'Authenticating...' : 'Sign In Securely'}</span>
                    {!loading && <ArrowRight className="w-4 h-4" />}
                  </button>

                  {/* JWT Security Strip */}
                  <div className="rounded-xl bg-[#EDF5F0] border border-[#D4E4DB] px-3 py-2 flex items-center justify-center gap-1.5 text-[10.5px] font-semibold text-[#3C5C50]">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#0B6B4F] shrink-0" />
                    <span>Protected by JWT • Encrypted Session • Token-based Auth</span>
                  </div>

                  {/* Quick Demo Access 2x2 Grid */}
                  <div className="pt-1 space-y-2.5">
                    <div className="text-center space-y-0.5">
                      <div className="flex items-center gap-2.5 text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#7D968C]">
                        <span className="flex-1 h-px bg-[#DCE6E0]" />
                        <span>Quick Demo Access</span>
                        <span className="flex-1 h-px bg-[#DCE6E0]" />
                      </div>
                      <div className="text-[10.5px] text-[#6E877D]">Sign in as:</div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {DEMO_ROLES.map((card) => {
                        const Icon = card.icon;
                        const active = selectedDemoRole === card.role;
                        const isGold = card.tone === 'gold';
                        return (
                          <button
                            key={card.role}
                            type="button"
                            onClick={() => handleSelectDemoRole(card)}
                            className={`relative text-left rounded-xl p-2.5 flex items-center gap-2.5 border transition-all ${
                              active
                                ? 'bg-[#ECF6F0] border-[#0B6B4F] ring-1 ring-[#0B6B4F]/20 shadow-sm'
                                : 'bg-white border-[#E0E9E3] hover:border-[#0B6B4F]/45 hover:bg-[#F6FAF7]'
                            }`}
                          >
                            <div
                              className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                isGold
                                  ? 'bg-[#FAF1D8] text-[#B38620]'
                                  : 'bg-[#E3F3EC] text-[#0B6B4F]'
                              }`}
                            >
                              <Icon className="w-4 h-4" />
                            </div>
                            <div className="min-w-0 pr-3">
                              <div className="text-[11px] font-extrabold text-[#0A221B] leading-tight truncate">
                                {card.title}
                              </div>
                              <div className="text-[9.5px] text-[#6E877D] leading-tight truncate mt-0.5">
                                {card.subtitle}
                              </div>
                            </div>
                            {active && (
                              <span className="absolute top-1.5 right-1.5 w-4 h-4 rounded-full bg-[#0B6B4F] text-white flex items-center justify-center">
                                <Check className="w-2.5 h-2.5" />
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </motion.form>
              )}

              {mode === 'register' && (
                <motion.form
                  key="register-form"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  onSubmit={handleRegister}
                  noValidate
                  className="space-y-3.5"
                >
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#203830] mb-1">Full Name</label>
                      <input
                        type="text"
                        value={fullName}
                        onChange={(e) => {
                          setFullName(e.target.value);
                          clearFieldErr('fullName');
                        }}
                        placeholder="e.g., Priya Nair"
                        className={`w-full px-3.5 py-2.5 rounded-xl bg-white border text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/15 ${
                          fieldErrors.fullName ? 'border-rose-400 bg-rose-50/40' : 'border-[#D5E1DA] focus:border-[#0B6B4F]'
                        }`}
                      />
                      {fieldErrors.fullName && (
                        <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldErrors.fullName}</p>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#203830] mb-1">Date of Birth</label>
                      <input
                        type="date"
                        value={dob}
                        onChange={(e) => {
                          setDob(e.target.value);
                          clearFieldErr('dob');
                        }}
                        className={`w-full px-3.5 py-2.5 rounded-xl bg-white border text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/15 ${
                          fieldErrors.dob ? 'border-rose-400 bg-rose-50/40' : 'border-[#D5E1DA] focus:border-[#0B6B4F]'
                        }`}
                      />
                      {fieldErrors.dob && (
                        <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldErrors.dob}</p>
                      )}
                    </div>
                  </div>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-bold text-[#203830] mb-1">Email Address</label>
                      <input
                        type="email"
                        value={email}
                        onChange={(e) => {
                          setEmail(e.target.value);
                          clearFieldErr('email');
                        }}
                        placeholder="student@example.edu"
                        className={`w-full px-3.5 py-2.5 rounded-xl bg-white border text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/15 ${
                          fieldErrors.email ? 'border-rose-400 bg-rose-50/40' : 'border-[#D5E1DA] focus:border-[#0B6B4F]'
                        }`}
                      />
                      {fieldErrors.email && (
                        <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldErrors.email}</p>
                      )}
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-[#203830] mb-1">
                        Category
                      </label>
                      <select
                        value={category}
                        onChange={(e) => setCategory(e.target.value as CategoryType)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#D5E1DA] text-sm focus:outline-none focus:border-[#0B6B4F]"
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
                    <label className="block text-xs font-bold text-[#203830] mb-1">
                      Create Password (min. 6 chars)
                    </label>
                    <div className="relative">
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={(e) => {
                          setPassword(e.target.value);
                          clearFieldErr('password');
                        }}
                        className={`w-full px-3.5 pr-10 py-2.5 rounded-xl bg-white border text-sm focus:outline-none focus:ring-2 focus:ring-emerald-600/15 ${
                          fieldErrors.password ? 'border-rose-400 bg-rose-50/40' : 'border-[#D5E1DA] focus:border-[#0B6B4F]'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((s) => !s)}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7D968C] hover:text-[#0B6B4F]"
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
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-[#0B3D2E] via-[#126249] to-[#0B3D2E] hover:brightness-110 disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2 shadow-[0_12px_24px_-10px_rgba(11,61,46,0.55)]"
                  >
                    <UserCheck className="w-4 h-4 text-[#E5C158]" />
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
                    <div className="p-3.5 rounded-xl bg-[#EDF5F0] border border-emerald-300 text-[#0B563E] text-xs flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>
                        Email Verification OTP: <strong className="font-mono text-sm">{otpPreview}</strong>
                      </span>
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-bold text-[#203830] mb-1">
                      Enter 6-Digit Email Verification OTP
                    </label>
                    <div className="relative">
                      <KeyRound className="w-4 h-4 text-[#7D968C] absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        maxLength={6}
                        value={otp}
                        onChange={(e) => setOtp(e.target.value)}
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-[#D5E1DA] text-sm font-mono tracking-widest focus:outline-none focus:border-[#0B6B4F]"
                      />
                    </div>
                    {fieldErrors.otp && (
                      <p className="text-[11px] font-semibold text-rose-600 mt-1">{fieldErrors.otp}</p>
                    )}
                  </div>
                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-[#0B3D2E] via-[#126249] to-[#0B3D2E] text-white text-sm font-bold"
                  >
                    {loading ? 'Verifying...' : 'Verify OTP & Go to Sign In'}
                  </button>
                </motion.form>
              )}
            </AnimatePresence>

            {/* Bottom Switch Link */}
            <div className="text-center text-xs text-[#647E74]">
              {mode === 'login' ? (
                <>
                  Don&apos;t have an account?{' '}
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
                    className="font-bold text-[#0B6B4F] hover:underline"
                  >
                    Create Applicant Account →
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button
                    type="button"
                    onClick={() => {
                      setMode('login');
                      setError(null);
                      setFieldErrors({});
                      navigate({ to: '/login' });
                    }}
                    className="font-bold text-[#0B6B4F] hover:underline"
                  >
                    Sign In Instead →
                  </button>
                </>
              )}
            </div>
          </div>

          {/* Micro Footer */}
          <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E4ECE7] text-[10px] text-[#7D968C]">
            <span>© 2026 EduAdmit • All rights reserved</span>
            <span>DPDP • Terms • v2.4</span>
          </div>
        </div>
      </div>
    </motion.div>
  );
}
