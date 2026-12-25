import React, { useEffect, useId, useRef, useState } from 'react';
import { Link, useNavigate } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowRight,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  Crown,
  Eye,
  EyeOff,
  FileCheck2,
  Globe,
  GraduationCap,
  Headphones,
  KeyRound,
  Lock,
  Mail,
  MapPin,
  ShieldCheck,
  TrendingUp,
  User,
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

function computePasswordStrength(pw: string): { score: number; label: string; color: string } {
  if (!pw) return { score: 0, label: '', color: 'bg-[#DCE6E0]' };
  let score = 0;
  if (pw.length >= 6) score++;
  if (pw.length >= 8) score++;
  if (/[A-Z]/.test(pw) && /[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  if (score <= 1) return { score: 1, label: 'Weak', color: 'bg-rose-500' };
  if (score === 2) return { score: 2, label: 'Fair', color: 'bg-amber-500' };
  if (score === 3) return { score: 3, label: 'Good', color: 'bg-teal-500' };
  return { score: 4, label: 'Strong', color: 'bg-[#0B7A57]' };
}

export function LoginPage({ initialMode = 'login' }: { initialMode?: 'login' | 'register' }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const uid = useId().replace(/:/g, '');
  const otpRefs = useRef<Array<HTMLInputElement | null>>([]);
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
  const [agreeTerms, setAgreeTerms] = useState(true);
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
    if (!agreeTerms) errs.agreeTerms = 'Please accept the Terms & DPDP Privacy Policy.';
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
    const cleanOtp = otp.replace(/\D/g, '');
    if (cleanOtp.length !== 6) {
      setFieldErrors({ otp: 'Enter the 6-digit OTP code.' });
      toast.error('Enter the 6-digit OTP code.');
      return;
    }
    setFieldErrors({});
    setLoading(true);
    try {
      await apiFetch<{ token: string; user: AuthSessionUser }>('/api/v1/auth/verify-otp', {
        method: 'POST',
        body: JSON.stringify({ email: email.trim(), otp: cleanOtp }),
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

  const updateOtpDigit = (index: number, raw: string) => {
    const clean = raw.replace(/\D/g, '');
    const arr = Array.from({ length: 6 }, (_, i) => (/\d/.test(otp[i] ?? '') ? otp[i] : ' '));
    if (!clean) {
      arr[index] = ' ';
      setOtp(arr.join(''));
      return;
    }
    if (clean.length > 1) {
      const next = clean.slice(0, 6).padEnd(6, ' ');
      setOtp(next);
      clearFieldErr('otp');
      otpRefs.current[Math.min(5, clean.length - 1)]?.focus();
      return;
    }
    arr[index] = clean;
    setOtp(arr.join(''));
    clearFieldErr('otp');
    if (index < 5) otpRefs.current[index + 1]?.focus();
  };

  const isRegisterOrOtp = mode === 'register' || mode === 'otp';
  const pwStrength = computePasswordStrength(password);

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
        {/* LEFT SHOWCASE PANEL */}
        <div
          className={`${
            isRegisterOrOtp ? 'lg:col-span-5' : 'lg:col-span-5 xl:col-span-6'
          } p-6 sm:p-8 lg:p-9 text-white flex flex-col justify-between gap-6 relative overflow-hidden`}
          style={{
            background:
              'radial-gradient(ellipse 70% 50% at 15% 15%, rgba(16, 185, 129, 0.24) 0%, transparent 65%), radial-gradient(ellipse 60% 45% at 88% 85%, rgba(198, 159, 61, 0.16) 0%, transparent 62%), linear-gradient(160deg, #041A14 0%, #07261E 55%, #041611 100%)',
          }}
        >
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
                <div className="text-[8px] font-bold uppercase tracking-[0.2em] text-[#DFC066] mt-1">
                  {isRegisterOrOtp ? 'Student Admission Platform' : 'Admissions Portal'}
                </div>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/8 border border-white/15 text-[10.5px] font-semibold text-[#D6E7DF]">
              {isRegisterOrOtp ? (
                <>
                  <MapPin className="w-3 h-3 text-[#E5C158]" />
                  BPUT • Rourkela, Odisha
                </>
              ) : (
                <>
                  <Globe className="w-3 h-3 text-[#E5C158]" />
                  Secure Admissions System
                </>
              )}
            </span>
          </div>

          {isRegisterOrOtp ? (
            <>
              <div className="relative z-10 space-y-3">
                <h1
                  className="text-3xl sm:text-[2.5rem] leading-[1.12] tracking-tight text-white"
                  style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                >
                  Your Admission
                  <br />
                  Journey{' '}
                  <span className="italic text-[#E5C158]">Starts Here.</span>
                </h1>
                <p className="text-xs sm:text-[13px] text-[#A9C4B9] max-w-md leading-relaxed">
                  A unified platform to apply, track and manage your admission at BPUT Hi-Tech
                  Institute of Technology — simple, secure and seamless.
                </p>
              </div>

              <div className="relative z-10 space-y-3">
                {[
                  {
                    icon: CheckCircle2,
                    title: 'Apply in Minutes',
                    desc: 'Fill, upload and submit your 4-step application online.',
                  },
                  {
                    icon: TrendingUp,
                    title: 'Real-time Tracking',
                    desc: 'Stay updated on verification, merit rank & seat allotment.',
                  },
                  {
                    icon: Headphones,
                    title: 'Dedicated Support',
                    desc: 'Raise tickets directly with our admission helpdesk team.',
                  },
                  {
                    icon: Lock,
                    title: 'Secure & Private',
                    desc: 'Your data is protected with OTP & SHA-256 verification.',
                  },
                ].map((f) => {
                  const Icon = f.icon;
                  return (
                    <div key={f.title} className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-full bg-white/8 border border-[#E5C158]/35 flex items-center justify-center shrink-0">
                        <Icon className="w-4 h-4 text-[#E5C158]" />
                      </div>
                      <div>
                        <div className="text-xs font-bold text-white leading-tight">{f.title}</div>
                        <div className="text-[11px] text-[#98B9AC] leading-snug mt-0.5">{f.desc}</div>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="relative z-10 rounded-2xl overflow-hidden border border-[#C69F3D]/40 bg-[#092C22]">
                <svg
                  viewBox="0 0 520 120"
                  className="w-full h-24 block"
                  preserveAspectRatio="xMidYMid slice"
                  aria-hidden="true"
                >
                  <rect width="520" height="120" fill="#0B3328" />
                  <circle cx="430" cy="30" r="40" fill="#E5C158" fillOpacity="0.16" />
                  <polygon points="150,62 260,28 370,62" fill="#174D3C" stroke="#E5C158" strokeOpacity="0.45" />
                  <rect x="170" y="62" width="180" height="58" fill="#123F32" stroke="#9FE5C7" strokeOpacity="0.28" />
                  <text
                    x="260"
                    y="82"
                    textAnchor="middle"
                    fill="#E5C158"
                    fontSize="8.5"
                    fontWeight="700"
                    letterSpacing="1.2"
                  >
                    BPUT HI-TECH INSTITUTE OF TECHNOLOGY
                  </text>
                  <circle cx="95" cy="108" r="24" fill="#10B981" fillOpacity="0.28" />
                  <circle cx="420" cy="108" r="28" fill="#059669" fillOpacity="0.28" />
                </svg>
              </div>
            </>
          ) : (
            <>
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
                    <circle cx="405" cy="48" r="56" fill="#E5C158" fillOpacity="0.16" />
                    <circle cx="405" cy="48" r="24" fill="#F4D982" fillOpacity="0.22" />
                    <path d="M0 155 L0 120 L48 120 L48 155 Z" fill="#0B3328" />
                    <path d="M60 155 L60 95 L130 95 L130 155 Z" fill="#0F4234" stroke="#6EE7B7" strokeOpacity="0.25" />
                    <polygon points="160,92 245,52 330,92" fill="#174D3C" stroke="#E5C158" strokeOpacity="0.45" />
                    <rect x="172" y="92" width="146" height="63" fill="#123F32" stroke="#9FE5C7" strokeOpacity="0.28" />
                    <rect x="236" y="34" width="18" height="22" fill="#1C5B47" />
                    <polygon points="233,34 245,18 257,34" fill="#C69F3D" fillOpacity="0.75" />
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
                    <circle cx="96" cy="148" r="24" fill="#10B981" fillOpacity="0.30" />
                    <circle cx="386" cy="146" r="26" fill="#059669" fillOpacity="0.32" />
                    <circle cx="436" cy="150" r="30" fill="#10B981" fillOpacity="0.25" />
                    <rect x="0" y="155" width="520" height="30" fill="#062119" />
                  </svg>
                </div>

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
            </>
          )}

          <div className="relative z-10 text-[10.5px] text-[#7DA192] flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/8">
            <span>© 2026 EduAdmit • BPUT Hi-Tech Institute</span>
            <span className="text-[#D7B55B] font-semibold">DPDP Act 2023 Compliant</span>
          </div>
        </div>

        {/* RIGHT PANEL: Warm Ivory Sign-In OR Circled Register Card */}
        <div
          className={`${
            isRegisterOrOtp ? 'lg:col-span-7' : 'lg:col-span-7 xl:col-span-6'
          } p-4 sm:p-6 lg:p-8 flex flex-col justify-between gap-4 relative overflow-hidden bg-[#F5F9F6]`}
        >
          <svg
            viewBox="0 0 220 260"
            className="pointer-events-none absolute -bottom-10 -right-10 w-52 h-60 opacity-[0.07]"
            aria-hidden="true"
          >
            <path d="M190 250 C120 180 120 90 190 20 C210 95 215 175 190 250 Z" fill="#0B6B4F" />
            <path d="M140 245 C80 200 50 135 80 60 C125 110 148 175 140 245 Z" fill="#0B6B4F" />
          </svg>

          {isRegisterOrOtp ? (
            /* ==================== REGISTER & OTP VIEW (EXACT REFERENCE COPY) ==================== */
            <div className="relative z-10 flex flex-col justify-between gap-4 flex-1">
              {/* Top Row: Already have an account? [Sign In ->] */}
              <div className="flex items-center justify-end gap-2.5 text-xs">
                <span className="text-[#647E74]">Already have an account?</span>
                <button
                  type="button"
                  onClick={() => {
                    setMode('login');
                    setError(null);
                    setFieldErrors({});
                    navigate({ to: '/login' });
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white border border-[#BFD5C9] text-[11px] font-bold text-[#0B6B4F] hover:bg-[#EAF5EF] transition-colors"
                >
                  Sign In <ArrowRight className="w-3 h-3" />
                </button>
              </div>

              {/* Elevated Inner Register Card */}
              <div className="rounded-2xl bg-white border border-[#DCE7E1] shadow-[0_12px_32px_-20px_rgba(5,29,23,0.16)] p-4 sm:p-6 space-y-4">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#EDF5F0] border border-[#D4E4DB] font-mono font-semibold text-[#0B6B4F]">
                    /register
                  </span>
                  <span className="font-bold text-[#5E786E]">
                    Step {mode === 'otp' ? '2' : '1'} of 3
                  </span>
                </div>

                <div className="text-center space-y-1">
                  <h2
                    className="text-2xl sm:text-[1.85rem] font-extrabold text-[#08211A] tracking-tight leading-tight"
                    style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                  >
                    {mode === 'otp' ? 'Verify your email' : 'Create your account'}
                  </h2>
                  <p className="text-[11.5px] text-[#647E74]">
                    {mode === 'otp'
                      ? `Enter the 6-digit verification code sent to ${email}`
                      : 'Register as an Applicant to begin your admission at BPUT Hi-Tech Institute of Technology.'}
                  </p>
                </div>

                {/* 3-Step Horizontal Progress Stepper */}
                <div className="relative flex items-start justify-between pt-1 pb-1">
                  <div className="pointer-events-none absolute top-[17px] left-[16.6667%] right-[16.6667%] h-[2px] bg-[#DCE7E1]">
                    <div
                      className={`h-full bg-[#0B6B4F] transition-all duration-300 ${
                        mode === 'otp' ? 'w-1/2' : 'w-0'
                      }`}
                    />
                  </div>
                  {[
                    { n: 1, title: 'Account Details', sub: 'Create your profile', done: mode === 'otp', active: mode === 'register' },
                    { n: 2, title: 'OTP Verification', sub: 'Verify your email', done: false, active: mode === 'otp' },
                    { n: 3, title: 'Complete Profile', sub: 'Start application', done: false, active: false },
                  ].map((s) => (
                    <div key={s.n} className="relative z-10 flex flex-col items-center text-center flex-1">
                      <div
                        className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-extrabold border-2 transition-colors ${
                          s.done || s.active
                            ? 'bg-[#0B5A42] border-[#0B5A42] text-white'
                            : 'bg-white border-[#CFDCD5] text-[#6C867C]'
                        }`}
                      >
                        {s.done ? <Check className="w-3.5 h-3.5 text-[#E5C158]" /> : s.n}
                      </div>
                      <div className={`text-[10.5px] font-bold mt-1.5 leading-tight ${s.active || s.done ? 'text-[#08211A]' : 'text-[#6C867C]'}`}>
                        {s.title}
                      </div>
                      <div className="text-[9.5px] text-[#86A096] leading-tight hidden sm:block">{s.sub}</div>
                    </div>
                  ))}
                </div>

                {error && <AlertBanner type="err" message={error} />}

                <AnimatePresence mode="wait">
                  {mode === 'register' && (
                    <motion.form
                      key="reg-form-new"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      onSubmit={handleRegister}
                      noValidate
                      className="space-y-3"
                    >
                      {/* Role Selector: Applicant vs Institute Staff */}
                      <div className="space-y-1.5">
                        <div className="text-[11px] font-bold text-[#203830]">I am registering as</div>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div className="relative rounded-xl bg-gradient-to-r from-[#072B21] via-[#0E4A38] to-[#125D46] text-white p-2.5 flex items-center gap-2.5 border border-[#0B6B4F] shadow-sm">
                            <div className="w-8 h-8 rounded-lg bg-white/12 flex items-center justify-center shrink-0">
                              <User className="w-4 h-4 text-[#E5C158]" />
                            </div>
                            <div className="min-w-0 pr-4">
                              <div className="text-xs font-extrabold leading-tight">Applicant</div>
                              <div className="text-[9.5px] text-emerald-100/80">New Admission</div>
                            </div>
                            <span className="absolute right-2.5 top-1/2 -translate-y-1/2 w-4.5 h-4.5 rounded-full bg-emerald-400/25 border border-emerald-300/60 flex items-center justify-center">
                              <Check className="w-2.5 h-2.5 text-[#E5C158]" />
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => {
                              toast.info('Institute Staff accounts are created by Super Admin. Please sign in.');
                              setMode('login');
                              navigate({ to: '/login' });
                            }}
                            className="rounded-xl bg-[#F7FAF8] border border-[#DCE6E0] hover:border-[#0B6B4F]/45 p-2.5 flex items-center gap-2.5 text-left transition-colors"
                          >
                            <div className="w-8 h-8 rounded-lg bg-white border border-[#DCE6E0] flex items-center justify-center shrink-0">
                              <Building2 className="w-4 h-4 text-[#5D766D]" />
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-[#203830] leading-tight">Institute Staff</div>
                              <div className="text-[9.5px] text-[#7D968C]">Admin Access</div>
                            </div>
                          </button>
                        </div>
                      </div>

                      {/* 2x2 Real Backend Fields Grid */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-bold text-[#203830] mb-1">
                            Full Name <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <User className="w-3.5 h-3.5 text-[#7D968C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="text"
                              value={fullName}
                              placeholder="e.g. Rahul Kumar"
                              onChange={(e) => {
                                setFullName(e.target.value);
                                clearFieldErr('fullName');
                              }}
                              className={`w-full h-[38px] pl-8.5 pr-3 rounded-xl bg-white border text-xs text-[#08211A] placeholder:text-[#98ADA5] focus:outline-none focus:ring-2 focus:ring-emerald-600/15 ${
                                fieldErrors.fullName ? 'border-rose-400 bg-rose-50/40' : 'border-[#D5E1DA] focus:border-[#0B6B4F]'
                              }`}
                            />
                          </div>
                          {fieldErrors.fullName && (
                            <p className="text-[10.5px] font-semibold text-rose-600 mt-1">{fieldErrors.fullName}</p>
                          )}
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-[#203830] mb-1">
                            Email Address <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <Mail className="w-3.5 h-3.5 text-[#7D968C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="email"
                              value={email}
                              placeholder="you@example.com"
                              onChange={(e) => {
                                setEmail(e.target.value);
                                clearFieldErr('email');
                              }}
                              className={`w-full h-[38px] pl-8.5 pr-3 rounded-xl bg-white border text-xs text-[#08211A] placeholder:text-[#98ADA5] focus:outline-none focus:ring-2 focus:ring-emerald-600/15 ${
                                fieldErrors.email ? 'border-rose-400 bg-rose-50/40' : 'border-[#D5E1DA] focus:border-[#0B6B4F]'
                              }`}
                            />
                          </div>
                          {fieldErrors.email && (
                            <p className="text-[10.5px] font-semibold text-rose-600 mt-1">{fieldErrors.email}</p>
                          )}
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-[#203830] mb-1">
                            Reservation Category <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <ShieldCheck className="w-3.5 h-3.5 text-[#7D968C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <select
                              value={category}
                              onChange={(e) => setCategory(e.target.value as CategoryType)}
                              className="block w-full h-[38px] pl-8.5 pr-8 rounded-xl bg-white border border-[#D5E1DA] text-xs font-medium text-[#08211A] leading-[38px] appearance-none whitespace-nowrap truncate focus:outline-none focus:ring-2 focus:ring-emerald-600/15 focus:border-[#0B6B4F] cursor-pointer"
                            >
                              {Object.entries(CATEGORY_LABELS).map(([k, lbl]) => (
                                <option key={k} value={k}>
                                  {lbl}
                                </option>
                              ))}
                            </select>
                            <ChevronDown className="w-3.5 h-3.5 text-[#7D968C] absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          </div>
                        </div>

                        <div>
                          <label className="block text-[11px] font-bold text-[#203830] mb-1">
                            Date of Birth <span className="text-rose-500">*</span>
                          </label>
                          <div className="relative">
                            <Calendar className="w-3.5 h-3.5 text-[#7D968C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                            <input
                              type="date"
                              value={dob}
                              onChange={(e) => {
                                setDob(e.target.value);
                                clearFieldErr('dob');
                              }}
                              className={`w-full h-[38px] pl-8.5 pr-3 rounded-xl bg-white border text-xs text-[#08211A] focus:outline-none focus:ring-2 focus:ring-emerald-600/15 ${
                                fieldErrors.dob ? 'border-rose-400 bg-rose-50/40' : 'border-[#D5E1DA] focus:border-[#0B6B4F]'
                              }`}
                            />
                          </div>
                          {fieldErrors.dob && (
                            <p className="text-[10.5px] font-semibold text-rose-600 mt-1">{fieldErrors.dob}</p>
                          )}
                        </div>
                      </div>

                      {/* Password + Live Strength Meter */}
                      <div className="space-y-1.5">
                        <label className="block text-[11px] font-bold text-[#203830]">
                          Create Password <span className="text-rose-500">*</span>
                        </label>
                        <div className="relative">
                          <Lock className="w-3.5 h-3.5 text-[#7D968C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type={showPassword ? 'text' : 'password'}
                            value={password}
                            placeholder="Minimum 6 characters"
                            onChange={(e) => {
                              setPassword(e.target.value);
                              clearFieldErr('password');
                            }}
                            className={`w-full h-[38px] pl-8.5 pr-9 rounded-xl bg-white border text-xs text-[#08211A] placeholder:text-[#98ADA5] focus:outline-none focus:ring-2 focus:ring-emerald-600/15 ${
                              fieldErrors.password ? 'border-rose-400 bg-rose-50/40' : 'border-[#D5E1DA] focus:border-[#0B6B4F]'
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword((s) => !s)}
                            aria-label={showPassword ? 'Hide password' : 'Show password'}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7D968C] hover:text-[#0B6B4F]"
                          >
                            {showPassword ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                        <div className="space-y-1">
                          <div className="grid grid-cols-4 gap-1">
                            {[1, 2, 3, 4].map((seg) => (
                              <div
                                key={seg}
                                className={`h-1 rounded-full transition-colors ${
                                  pwStrength.score >= seg ? pwStrength.color : 'bg-[#E2ECE6]'
                                }`}
                              />
                            ))}
                          </div>
                          <div className="flex items-center justify-between text-[9.5px] text-[#7D968C]">
                            <span className={pwStrength.score >= 3 ? 'text-[#0B6B4F] font-bold' : ''}>
                              {pwStrength.label || 'Password strength'}
                            </span>
                            <span>Use 8+ chars, A-Z, 0-9 &amp; symbols</span>
                          </div>
                        </div>
                        {fieldErrors.password && (
                          <p className="text-[10.5px] font-semibold text-rose-600">{fieldErrors.password}</p>
                        )}
                      </div>

                      {/* Terms Checkbox */}
                      <div>
                        <label className="inline-flex items-start gap-2 text-[10.5px] text-[#455F55] cursor-pointer select-none leading-snug">
                          <input
                            type="checkbox"
                            checked={agreeTerms}
                            onChange={(e) => {
                              setAgreeTerms(e.target.checked);
                              clearFieldErr('agreeTerms');
                            }}
                            className="w-3.5 h-3.5 mt-0.5 rounded accent-[#0B6B4F] shrink-0"
                          />
                          <span>
                            I agree to the{' '}
                            <span className="font-bold text-[#0B6B4F] underline">Terms of Use</span> and{' '}
                            <span className="font-bold text-[#0B6B4F] underline">DPDP Privacy Policy</span>{' '}
                            of EduAdmit and BPUT Hi-Tech Institute of Technology.
                          </span>
                        </label>
                        {fieldErrors.agreeTerms && (
                          <p className="text-[10.5px] font-semibold text-rose-600 mt-1">{fieldErrors.agreeTerms}</p>
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#0B3D2E] via-[#126249] to-[#0B3D2E] hover:brightness-110 disabled:opacity-60 text-white text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-[0_12px_22px_-10px_rgba(11,61,46,0.55)] transition-all"
                      >
                        <UserCheck className="w-4 h-4 text-[#E5C158]" />
                        <span>{loading ? 'Creating Account...' : 'Create Account & Send OTP'}</span>
                        {!loading && <ArrowRight className="w-4 h-4" />}
                      </button>

                      <div className="text-center text-[10px] text-[#7D968C] flex items-center justify-center gap-1">
                        <ShieldCheck className="w-3 h-3 text-[#0B6B4F]" />
                        Protected by OTP verification • 6-digit code issued to your email
                      </div>

                      {/* OR + Next: Verify OTP Preview Strip */}
                      <div className="flex items-center gap-2.5 text-[9.5px] font-bold uppercase text-[#95ACA3]">
                        <span className="flex-1 h-px bg-[#E0E9E3]" />
                        <span>or</span>
                        <span className="flex-1 h-px bg-[#E0E9E3]" />
                      </div>

                      <div className="rounded-xl bg-[#F5F9F6] border border-dashed border-[#BED2C7] p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                        <div className="flex items-center gap-2.5">
                          <div className="w-7 h-7 rounded-lg bg-[#E5F4EC] text-[#0B6B4F] flex items-center justify-center shrink-0">
                            <KeyRound className="w-3.5 h-3.5" />
                          </div>
                          <div>
                            <div className="text-[11px] font-bold text-[#08211A]">Next: Verify OTP</div>
                            <div className="text-[9.5px] text-[#6E877D]">
                              Enter the 6-digit code sent after submission.
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          {[0, 1, 2, 3, 4, 5].map((i) => (
                            <span
                              key={i}
                              className="w-6 h-7 rounded-md bg-white border border-[#D4E2DA] flex items-center justify-center text-xs font-mono text-[#7D968C]"
                            >
                              •
                            </span>
                          ))}
                        </div>
                      </div>
                    </motion.form>
                  )}

                  {mode === 'otp' && (
                    <motion.form
                      key="otp-form-new"
                      initial={{ opacity: 0, scale: 0.98 }}
                      animate={{ opacity: 1, scale: 1 }}
                      onSubmit={handleVerifyOtp}
                      className="space-y-4"
                    >
                      {otpPreview && (
                        <div className="p-3 rounded-xl bg-[#EDF5F0] border border-emerald-300 text-[#0B563E] text-xs flex items-center justify-center gap-2">
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                          <span>
                            Email Verification OTP: <strong className="font-mono text-sm tracking-wider">{otpPreview}</strong>
                          </span>
                        </div>
                      )}

                      <div className="rounded-xl bg-[#F5F9F6] border border-[#C6DBD0] p-4 space-y-3">
                        <div className="text-center text-xs font-bold text-[#08211A]">
                          Enter 6-Digit Verification Code
                        </div>
                        <div className="flex items-center justify-center gap-2">
                          {[0, 1, 2, 3, 4, 5].map((idx) => (
                            <input
                              key={idx}
                              ref={(el) => {
                                otpRefs.current[idx] = el;
                              }}
                              type="text"
                              inputMode="numeric"
                              maxLength={6}
                              value={(otp[idx] ?? '').trim()}
                              aria-label={`OTP digit ${idx + 1}`}
                              onChange={(e) => updateOtpDigit(idx, e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Backspace' && !(otp[idx] ?? '').trim() && idx > 0) {
                                  otpRefs.current[idx - 1]?.focus();
                                }
                              }}
                              className="w-10 h-12 rounded-xl bg-white border border-[#C6DBD0] text-center text-lg font-mono font-extrabold text-[#08211A] focus:outline-none focus:border-[#0B6B4F] focus:ring-2 focus:ring-emerald-500/20"
                            />
                          ))}
                        </div>
                        {fieldErrors.otp && (
                          <p className="text-[11px] font-semibold text-rose-600 text-center">{fieldErrors.otp}</p>
                        )}
                      </div>

                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full py-3 rounded-xl bg-gradient-to-r from-[#0B3D2E] via-[#126249] to-[#0B3D2E] hover:brightness-110 text-white text-sm font-bold flex items-center justify-center gap-2"
                      >
                        <CheckCircle2 className="w-4 h-4 text-[#E5C158]" />
                        {loading ? 'Verifying...' : 'Verify OTP & Go to Sign In'}
                      </button>
                    </motion.form>
                  )}
                </AnimatePresence>

                <div className="text-center text-[10.5px] text-[#647E74] pt-1">
                  Need help? Check{' '}
                  <Link to="/schedule" className="font-bold text-[#0B6B4F] hover:underline">
                    Admission Schedule &amp; Support
                  </Link>
                </div>
              </div>

              {/* Bottom Security Badge Strip */}
              <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1.5 text-[10.5px] font-semibold text-[#5E786E]">
                <span className="inline-flex items-center gap-1">
                  <Lock className="w-3 h-3 text-[#0B6B4F]" /> 256-bit SSL Secured
                </span>
                <span className="inline-flex items-center gap-1">
                  <CheckCircle2 className="w-3 h-3 text-[#0B6B4F]" /> OTP Verified
                </span>
                <span className="inline-flex items-center gap-1">
                  <ShieldCheck className="w-3 h-3 text-[#B89029]" /> BPUT Approved Portal
                </span>
              </div>
            </div>
          ) : (
            /* ==================== SIGN IN VIEW (UNCHANGED CARBON COPY) ==================== */
            <>
              <div className="relative z-10 flex items-center justify-between gap-2 text-[11px]">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EDF3EF] border border-[#D7E3DC] font-mono font-semibold text-[#2E483F]">
                  <Lock className="w-3 h-3 text-[#0B6B4F]" />
                  /login
                </span>
                <span className="text-[#647E74]">
                  Need help?{' '}
                  <Link to="/schedule" className="font-bold text-[#0B6B4F] hover:underline">
                    Contact Support
                  </Link>
                </span>
              </div>

              <div className="relative z-10 space-y-5 my-auto max-w-[400px] w-full mx-auto">
                <div className="text-center space-y-1.5">
                  <div className="flex items-center justify-center gap-3 text-[10px] font-bold uppercase tracking-[0.2em] text-[#B89029]">
                    <span className="w-8 h-px bg-[#DFD2AE]" />
                    <span>Welcome Back</span>
                    <span className="w-8 h-px bg-[#DFD2AE]" />
                  </div>
                  <h2
                    className="text-2xl sm:text-[2rem] font-bold text-[#0A221B] tracking-tight leading-tight"
                    style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                  >
                    Sign in to your account
                  </h2>
                  <p className="text-xs text-[#647E74]">
                    Enter your credentials to continue to your EduAdmit dashboard.
                  </p>
                </div>

                {error && <AlertBanner type="err" message={error} />}

                <motion.form
                  key="login-form"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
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

                  <div className="rounded-xl bg-[#EDF5F0] border border-[#D4E4DB] px-3 py-2 flex items-center justify-center gap-1.5 text-[10.5px] font-semibold text-[#3C5C50]">
                    <ShieldCheck className="w-3.5 h-3.5 text-[#0B6B4F] shrink-0" />
                    <span>Protected by JWT • Encrypted Session • Token-based Auth</span>
                  </div>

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

                <div className="text-center text-xs text-[#647E74]">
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
                </div>
              </div>

              <div className="relative z-10 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#E4ECE7] text-[10px] text-[#7D968C]">
                <span>© 2026 EduAdmit • All rights reserved</span>
                <span>DPDP • Terms • v2.4</span>
              </div>
            </>
          )}
        </div>
      </div>
    </motion.div>
  );
}
