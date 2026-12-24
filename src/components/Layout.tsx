import React, { useState } from 'react';
import { Link, useNavigate, useRouterState } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence, useScroll, useSpring } from 'framer-motion';
import {
  LayoutDashboard,
  FileText,
  FileCheck2,
  Award,
  CreditCard,
  Compass,
  ShieldCheck,
  BarChart3,
  Settings,
  ScrollText,
  LogOut,
  LogIn,
  Menu,
  X,
  GraduationCap,
  ClipboardCheck,
  CalendarClock,
  LifeBuoy,
  FileSpreadsheet,
  Search,
  QrCode,
  ListOrdered,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { clearAuthSession, getStoredUser, apiFetch } from '../lib/api.ts';
import type { EligibilityMatrixResponseModel } from '../common/models.ts';
import { AiAssistantWidget } from './AiAssistantWidget.tsx';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const user = getStoredUser();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [mobileOpen, setMobileOpen] = useState(false);
  const { data: cycleInfo } = useQuery({
    queryKey: ['public-programs'],
    queryFn: () => apiFetch<EligibilityMatrixResponseModel>('/api/v1/programs/eligibility'),
    staleTime: 60_000,
  });
  const activeYearLabel = cycleInfo?.cycle?.year_label ?? 'AY 2027-28';
  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 260, damping: 32, restDelta: 0.001 });

  const navItems: NavItem[] = React.useMemo(() => {
    if (!user) {
      return [
        { to: '/', label: 'Admission Portal', icon: Compass },
        { to: '/eligibility', label: 'Eligibility & Seat Matrix', icon: GraduationCap },
        { to: '/schedule', label: 'Admission Schedule', icon: CalendarClock },
        { to: '/verify-letter', label: 'Verify Letter QR', icon: QrCode },
        { to: '/login', label: 'Sign In / Register', icon: LogIn },
      ];
    }

    switch (user.role) {
      case 'APPLICANT':
        return [
          { to: '/applicant/dashboard', label: 'My Dashboard', icon: LayoutDashboard },
          { to: '/eligibility', label: 'Eligibility Checker', icon: Compass },
          { to: '/schedule', label: 'Admission Schedule', icon: CalendarClock },
          { to: '/applicant/apply', label: '4-Step Application', icon: FileText },
          { to: '/applicant/completeness', label: 'Completeness Check', icon: ClipboardCheck },
          { to: '/applicant/payments', label: 'Fee & Offer Letter', icon: CreditCard },
          { to: '/helpdesk', label: 'Helpdesk & Support', icon: LifeBuoy },
          { to: '/verify-letter', label: 'Verify Letter QR', icon: QrCode },
          { to: '/', label: 'Public Portal', icon: GraduationCap },
        ];
      case 'DOC_VERIFIER':
        return [
          { to: '/verifier/workbench', label: 'Verification Workbench', icon: FileCheck2 },
          { to: '/officer/search', label: 'Applicant Search', icon: Search },
          { to: '/helpdesk', label: 'Support Tickets', icon: LifeBuoy },
          { to: '/schedule', label: 'Admission Schedule', icon: CalendarClock },
          { to: '/eligibility', label: 'Seat Matrix', icon: Compass },
        ];
      case 'ADMISSION_OFFICER':
        return [
          { to: '/officer/analytics', label: 'Executive Dashboard', icon: BarChart3 },
          { to: '/officer/merit', label: 'Merit & Seat Engine', icon: Award },
          { to: '/officer/waitlist', label: 'Waiting List', icon: ListOrdered },
          { to: '/officer/search', label: 'Applicant Search', icon: Search },
          { to: '/officer/reports', label: 'Reports & Export', icon: FileSpreadsheet },
          { to: '/helpdesk', label: 'Helpdesk Desk', icon: LifeBuoy },
          { to: '/schedule', label: 'Schedule & Notices', icon: CalendarClock },
          { to: '/verifier/workbench', label: 'Doc Queue View', icon: FileCheck2 },
          { to: '/verify-letter', label: 'Verify Letter QR', icon: QrCode },
          { to: '/admin/audit', label: 'Audit Logs', icon: ScrollText },
        ];
      case 'SUPER_ADMIN':
        return [
          { to: '/officer/analytics', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/officer/merit', label: 'Admissions & Merit', icon: Award },
          { to: '/officer/waitlist', label: 'Waiting List', icon: ListOrdered },
          { to: '/officer/search', label: 'Applicant Search', icon: Search },
          { to: '/officer/reports', label: 'Reports & Export', icon: FileSpreadsheet },
          { to: '/helpdesk', label: 'Helpdesk Desk', icon: LifeBuoy },
          { to: '/admin/cycles', label: 'Quota & Cycle Setup', icon: Settings },
          { to: '/schedule', label: 'Schedule & Notices', icon: CalendarClock },
          { to: '/verifier/workbench', label: 'Document Queue', icon: FileCheck2 },
          { to: '/verify-letter', label: 'Verify Letter QR', icon: QrCode },
          { to: '/admin/audit', label: 'Security & Audit', icon: ShieldCheck },
          { to: '/eligibility', label: 'Eligibility Matrix', icon: Compass },
        ];
    }
  }, [user]);

  const handleLogout = () => {
    clearAuthSession();
    queryClient.clear();
    toast.info('Signed out safely.');
    navigate({ to: '/login' });
  };

  const roleLabels: Record<string, string> = {
    APPLICANT: 'APPLICANT WORKSPACE',
    DOC_VERIFIER: 'FACULTY VERIFIER DESK',
    ADMISSION_OFFICER: 'ADMISSION OFFICER DESK',
    SUPER_ADMIN: 'SUPER ADMIN CONSOLE',
  };

  return (
    <div className="min-h-screen relative flex flex-col overflow-x-clip">
      {/* Subtle Ambient Porcelain Atmospheric Mesh */}
      <div className="no-print pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="aurora-orb-teal absolute -top-40 -left-24 w-[480px] h-[480px] rounded-full bg-teal-300/18 blur-3xl" />
        <div className="aurora-orb-gold absolute top-1/4 right-[-140px] w-[460px] h-[460px] rounded-full bg-amber-200/20 blur-3xl" />
        <div className="absolute bottom-[-160px] left-1/3 w-[520px] h-[520px] rounded-full bg-emerald-200/16 blur-3xl" />
      </div>

      {/* Top Crisp Executive Header (Always Visible on All Pages & Roles) */}
      <header className="no-print sticky top-0 z-40 h-15 bg-white/88 backdrop-blur-xl border-b border-slate-200/80 px-3 sm:px-5 lg:px-7 flex items-center justify-between gap-2 shadow-[0_8px_28px_-20px_rgba(7,26,31,0.22)]">
        {/* Top signature emerald-to-gold hairline */}
        <div className="pointer-events-none absolute inset-x-0 top-0 h-[2.5px] bg-gradient-to-r from-[#071A1F] via-teal-600 to-amber-500" />
        {/* Live reading/scroll progress bar */}
        <motion.div
          style={{ scaleX: smoothProgress, transformOrigin: '0% 50%' }}
          className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-teal-500 via-emerald-500 to-amber-400"
        />

        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden p-1.5 rounded-xl glass-pill text-slate-700 hover:text-teal-800 shrink-0"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <Link to="/" className="flex items-center gap-2.5 group min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-teal-500 via-teal-700 to-[#071A1F] flex items-center justify-center font-extrabold text-xs tracking-tight glass-sphere shrink-0 text-white ring-1 ring-amber-400/35 group-hover:scale-105 transition-transform">
              EA
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-slate-900 tracking-tight leading-none truncate">
                EduAdmit <span className="text-teal-700">Platform</span>
              </div>
              <div className="hidden sm:block text-[10px] text-slate-500 font-semibold mt-0.5 truncate">
                BPUT • Hi-Tech Institute of Technology
              </div>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <span className="hidden md:inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-teal-50/80 border border-teal-200/70 text-[11px] font-semibold text-teal-900">
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
            </span>
            EduAdmit v2.4 • {activeYearLabel}
          </span>

          {user ? (
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline-block px-3 py-1 rounded-full bg-amber-50 border border-amber-200/80 text-[11px] font-bold text-amber-900">
                {user.role.replace('_', ' ')}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold glass-pill text-slate-700 hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          ) : (
            <Link
              to="/register"
              className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full text-xs font-bold glass-btn-primary transition-transform active:scale-95"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Portal Login</span>
              <span className="sm:hidden">Login</span>
            </Link>
          )}
        </div>
      </header>

      <div className="flex flex-1">
        {/* Desktop Obsidian Forest-Teal Executive Sidebar */}
        <aside className="no-print hidden lg:flex w-64 shrink-0 glass-sidebar text-slate-200 flex-col justify-between lg:sticky lg:top-15 lg:self-start lg:h-[calc(100vh-3.75rem)] overflow-y-auto overflow-x-hidden">
          <div className="pointer-events-none absolute inset-0 overflow-hidden">
            <div className="aurora-orb-teal absolute -top-20 -right-16 w-48 h-48 rounded-full bg-teal-400/18 blur-3xl" />
            <div className="aurora-orb-gold absolute -bottom-16 -left-12 w-56 h-56 rounded-full bg-amber-400/14 blur-3xl" />
          </div>
          <div className="p-3.5 relative z-10">
            <div className="px-3 py-2 mb-1.5 flex items-center gap-2 border-b border-white/8">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shadow-[0_0_10px_rgba(251,191,36,0.9)]" />
              <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-teal-200/85">
                {user ? roleLabels[user.role] : 'PUBLIC ADMISSIONS'}
              </span>
            </div>
            <nav className="mt-2 space-y-1">
              {navItems.map((item) => {
                const isActive = pathname === item.to;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`group relative flex items-center gap-3 px-3.5 py-2 rounded-xl text-[13px] font-semibold transition-all ${
                      isActive
                        ? 'text-white'
                        : 'text-slate-300/88 hover:text-white hover:bg-white/8'
                    }`}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="sidebarActivePill"
                        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                        className="absolute inset-0 rounded-xl bg-gradient-to-r from-teal-600/95 via-emerald-700/90 to-teal-800/95 shadow-[0_10px_24px_-6px_rgba(13,148,136,0.52)] border border-teal-300/30"
                      >
                        <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.85)]" />
                      </motion.div>
                    )}
                    <Icon
                      className={`w-4 h-4 relative z-10 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 ${
                        isActive ? 'text-amber-300' : 'text-teal-300/75 group-hover:text-teal-200'
                      }`}
                    />
                    <span className="relative z-10 truncate">{item.label}</span>
                  </Link>
                );
              })}
              {user && (
                <button
                  type="button"
                  onClick={handleLogout}
                  className="w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-[13px] font-semibold text-rose-300/90 hover:text-white hover:bg-rose-500/20 transition-colors mt-1.5"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>Logout</span>
                </button>
              )}
            </nav>
          </div>

          <div className="p-3.5 relative z-10 space-y-2.5">
            {/* Floating Emerald & Burnished Gold Graduation Cap Emblem */}
            <div className="flex flex-col items-center justify-center py-1 float-slow">
              <svg viewBox="0 0 180 120" className="w-32 h-22 drop-shadow-[0_12px_22px_rgba(20,184,166,0.28)]" aria-hidden="true">
                <defs>
                  <linearGradient id="capGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#14B8A6" />
                    <stop offset="55%" stopColor="#0F766E" />
                    <stop offset="100%" stopColor="#062229" />
                  </linearGradient>
                  <linearGradient id="bookTeal" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#0F766E" />
                    <stop offset="100%" stopColor="#2DD4BF" />
                  </linearGradient>
                  <linearGradient id="bookGold" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#D97706" />
                    <stop offset="100%" stopColor="#FDE68A" />
                  </linearGradient>
                  <radialGradient id="auraGlow" cx="50%" cy="60%" r="50%">
                    <stop offset="0%" stopColor="#14B8A6" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="#14B8A6" stopOpacity="0" />
                  </radialGradient>
                </defs>
                <ellipse cx="90" cy="96" rx="75" ry="18" fill="url(#auraGlow)" />
                {/* Bottom Book */}
                <rect x="34" y="82" width="112" height="16" rx="4" fill="url(#bookTeal)" />
                <rect x="40" y="85" width="96" height="9" rx="2" fill="#F0FDFA" />
                {/* Top Book */}
                <rect x="44" y="66" width="92" height="15" rx="4" fill="url(#bookGold)" />
                <rect x="50" y="69" width="76" height="8" rx="2" fill="#FFFBEB" />
                {/* Graduation Cap Crown & Mortarboard */}
                <path d="M56 44 L124 44 L120 62 C104 68 76 68 60 62 Z" fill="url(#capGrad)" />
                <polygon points="90,14 146,35 90,54 34,35" fill="url(#capGrad)" stroke="#99F6E4" strokeWidth="1.5" />
                <circle cx="90" cy="34" r="3.5" fill="#FBBF24" />
                <path d="M90 34 Q114 42 117 62" fill="none" stroke="#FBBF24" strokeWidth="2.2" />
                <circle cx="117" cy="64" r="3.5" fill="#F59E0B" />
              </svg>
            </div>

            {user && (
              <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-2xl bg-white/8 border border-teal-200/15 backdrop-blur-md">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-teal-400 via-emerald-600 to-amber-500 flex items-center justify-center text-[11px] font-extrabold text-white shrink-0 shadow-md">
                  {user.full_name
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">{user.full_name}</div>
                  <div className="text-[10.5px] text-teal-200/80 truncate">{user.email}</div>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Mobile Drawer Backdrop + Obsidian Forest-Teal Drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileOpen(false)}
                className="no-print fixed inset-0 top-15 z-20 bg-slate-950/50 backdrop-blur-xs lg:hidden"
              />
              <motion.div
                initial={{ opacity: 0, x: -260 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -260 }}
                transition={{ type: 'spring', stiffness: 320, damping: 30 }}
                className="no-print fixed top-15 bottom-0 left-0 z-30 w-64 max-w-[85vw] glass-sidebar text-slate-200 p-4 lg:hidden shadow-2xl flex flex-col justify-between overflow-y-auto overflow-x-hidden"
              >
                <div>
                  <div className="px-3 py-2 mb-1.5 flex items-center gap-2 border-b border-white/8">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)]" />
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.16em] text-teal-200/85">
                      {user ? roleLabels[user.role] : 'PUBLIC ADMISSIONS'}
                    </span>
                  </div>
                  <nav className="mt-2 space-y-1">
                    {navItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = pathname === item.to;
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          onClick={() => setMobileOpen(false)}
                          className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-semibold transition-all ${
                            isActive
                              ? 'bg-gradient-to-r from-teal-600 via-emerald-700 to-teal-800 text-white shadow-[0_8px_20px_-6px_rgba(13,148,136,0.55)] border-l-4 border-amber-400'
                              : 'text-slate-300/90 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-amber-300' : 'text-teal-300/80'}`} />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                    {user && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileOpen(false);
                          handleLogout();
                        }}
                        className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-[13px] font-semibold text-rose-300/90 hover:bg-rose-500/20 hover:text-white transition-colors"
                      >
                        <LogOut className="w-4 h-4 shrink-0" />
                        <span>Logout</span>
                      </button>
                    )}
                  </nav>
                </div>
                {user && (
                  <div className="pt-3 mt-4 border-t border-white/12">
                    <div className="text-xs font-bold text-white truncate">{user.full_name}</div>
                    <div className="text-[11px] text-teal-200/80 truncate">{user.email}</div>
                  </div>
                )}
              </motion.div>
            </>
          )}
        </AnimatePresence>

        {/* Main Workspace Content */}
        <main className="flex-1 min-w-0 mx-auto w-full max-w-[1440px] px-3 pt-3 sm:px-5 sm:pt-5 lg:px-6 lg:pt-6 pb-20 sm:pb-24 flex flex-col justify-between">
          <div className="flex-1">{children}</div>
          <footer className="no-print mt-8 pt-4 border-t border-slate-200/70 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-slate-500">
            <span className="font-semibold text-slate-600">
              EduAdmit v2.4 • BPUT Hi-Tech Institute of Technology • {activeYearLabel}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              ACID MySQL • SHA-256 Verified • DPDP 2023 Compliant
            </span>
          </footer>
        </main>
      </div>
      <AiAssistantWidget />
    </div>
  );
}
