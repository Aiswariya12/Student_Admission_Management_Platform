import React, { useState } from 'react';
import { Link, useNavigate, useRouterState } from '@tanstack/react-router';
import { useQueryClient } from '@tanstack/react-query';
import { motion, AnimatePresence } from 'framer-motion';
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
import { clearAuthSession, getStoredUser } from '../lib/api.ts';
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

  const isExecutiveDashboard = Boolean(user && pathname === '/officer/analytics');

  return (
    <div className="min-h-screen relative flex flex-col overflow-x-hidden">
      {/* Ambient Frosted Glass Background Mesh */}
      <div className="no-print pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-32 -left-24 w-[480px] h-[480px] rounded-full bg-sky-300/35 blur-3xl" />
        <div className="absolute top-1/4 right-[-120px] w-[520px] h-[520px] rounded-full bg-blue-400/25 blur-3xl" />
        <div className="absolute bottom-[-140px] left-1/3 w-[500px] h-[500px] rounded-full bg-indigo-300/25 blur-3xl" />
      </div>

      {/* Top Seamless Translucent Metallic Header (Always Visible on All Pages & Roles) */}
      <header className="no-print sticky top-0 z-40 h-15 bg-white/78 backdrop-blur-2xl border-b border-slate-200/70 px-3 sm:px-5 lg:px-7 flex items-center justify-between gap-2 shadow-[0_8px_28px_-18px_rgba(15,23,42,0.20)]">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden p-1.5 rounded-xl glass-pill text-slate-700 hover:text-blue-700 shrink-0"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <Link to="/" className="flex items-center gap-2.5 group min-w-0">
            <div className="w-9 h-9 rounded-full bg-gradient-to-b from-sky-400 via-blue-600 to-blue-800 flex items-center justify-center font-extrabold text-xs tracking-tight glass-sphere shrink-0 text-white">
              EA
            </div>
            <div className="min-w-0">
              <div className="text-sm font-extrabold text-slate-900 tracking-tight leading-none truncate">
                EduAdmit Platform
              </div>
              <div className="hidden sm:block text-[10px] text-slate-500 font-semibold mt-0.5 truncate">
                BPUT • Hi-Tech Institute of Technology
              </div>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full glass-pill text-[11px] font-semibold text-slate-700">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            EduAdmit v2.4 • Academic Cycle 2027-28
          </span>

          {user ? (
            <div className="flex items-center gap-2">
              <span className="hidden sm:inline-block px-3 py-1 rounded-full glass-pill text-[11px] font-bold text-blue-700">
                {user.role.replace('_', ' ')}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold glass-pill text-slate-700 hover:bg-rose-50 hover:text-rose-700 transition-colors"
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
        {/* Desktop Midnight Sapphire Metallic Sidebar */}
        <aside className="no-print hidden lg:flex w-64 shrink-0 glass-sidebar text-slate-200 flex-col justify-between lg:sticky lg:top-15 lg:h-[calc(100vh-3.75rem)] overflow-y-auto relative">
          <div className="pointer-events-none absolute -bottom-16 -left-12 w-60 h-60 rounded-full bg-gradient-to-tr from-cyan-400/20 via-indigo-500/20 to-transparent blur-3xl" />
          <div className="p-3.5 relative z-10">
            <div className="px-3 py-2 mb-1 flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.9)]" />
              <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-sky-300/85">
                {user ? roleLabels[user.role] : 'PUBLIC ADMISSIONS'}
              </span>
            </div>
            <nav className="mt-1 space-y-1">
              {navItems.map((item) => {
                const isActive = pathname === item.to;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`relative flex items-center gap-3 px-3.5 py-2 rounded-xl text-[13px] font-semibold transition-all ${
                      isActive
                        ? 'text-white'
                        : 'text-slate-300/90 hover:text-white hover:bg-white/10'
                    }`}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="sidebarActivePill"
                        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                        className="absolute inset-0 rounded-xl bg-gradient-to-r from-sky-500 via-blue-500 to-indigo-500 shadow-[0_10px_22px_-6px_rgba(56,189,248,0.58)] border border-sky-300/40"
                      >
                        <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-white/90" />
                      </motion.div>
                    )}
                    <Icon
                      className={`w-4 h-4 relative z-10 shrink-0 transition-colors ${
                        isActive ? 'text-white' : 'text-sky-300/80'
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
                  className="w-full flex items-center gap-3 px-3.5 py-2 rounded-xl text-[13px] font-semibold text-rose-300/90 hover:text-white hover:bg-rose-500/20 transition-colors mt-1"
                >
                  <LogOut className="w-4 h-4 shrink-0" />
                  <span>Logout</span>
                </button>
              )}
            </nav>
          </div>

          <div className="p-3.5 relative z-10 space-y-2.5">
            {/* Glowing 3D Academic Cap & Stacked Books SVG Artwork */}
            <div className="flex flex-col items-center justify-center py-1">
              <svg viewBox="0 0 180 120" className="w-32 h-22 drop-shadow-[0_10px_22px_rgba(56,189,248,0.32)]" aria-hidden="true">
                <defs>
                  <linearGradient id="capGrad" x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#60A5FA" />
                    <stop offset="100%" stopColor="#1E3A8A" />
                  </linearGradient>
                  <linearGradient id="bookBlue" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#2563EB" />
                    <stop offset="100%" stopColor="#38BDF8" />
                  </linearGradient>
                  <linearGradient id="bookSky" x1="0" y1="0" x2="1" y2="0">
                    <stop offset="0%" stopColor="#0EA5E9" />
                    <stop offset="100%" stopColor="#A5F3FC" />
                  </linearGradient>
                  <radialGradient id="auraGlow" cx="50%" cy="60%" r="50%">
                    <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.55" />
                    <stop offset="100%" stopColor="#38BDF8" stopOpacity="0" />
                  </radialGradient>
                </defs>
                <ellipse cx="90" cy="96" rx="75" ry="18" fill="url(#auraGlow)" />
                {/* Bottom Book */}
                <rect x="34" y="82" width="112" height="16" rx="4" fill="url(#bookBlue)" />
                <rect x="40" y="85" width="96" height="9" rx="2" fill="#E0F2FE" />
                {/* Top Book */}
                <rect x="44" y="66" width="92" height="15" rx="4" fill="url(#bookSky)" />
                <rect x="50" y="69" width="76" height="8" rx="2" fill="#F0F9FF" />
                {/* Graduation Cap Crown & Mortarboard */}
                <path d="M56 44 L124 44 L120 62 C104 68 76 68 60 62 Z" fill="url(#capGrad)" />
                <polygon points="90,14 146,35 90,54 34,35" fill="url(#capGrad)" stroke="#BAE6FD" strokeWidth="1.5" />
                <circle cx="90" cy="34" r="3.5" fill="#FBBF24" />
                <path d="M90 34 Q114 42 117 62" fill="none" stroke="#FBBF24" strokeWidth="2" />
                <circle cx="117" cy="64" r="3" fill="#F59E0B" />
              </svg>
            </div>

            {user && (
              <div className="flex items-center gap-2.5 px-3 py-2.5 rounded-2xl bg-white/8 border border-white/12 backdrop-blur-md">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-cyan-400 via-blue-500 to-indigo-600 flex items-center justify-center text-[11px] font-extrabold text-white shrink-0 shadow-md">
                  {user.full_name
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">{user.full_name}</div>
                  <div className="text-[10.5px] text-sky-200/80 truncate">{user.email}</div>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Mobile Drawer Backdrop + Midnight Sapphire Drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileOpen(false)}
                className="no-print fixed inset-0 top-15 z-20 bg-slate-950/45 backdrop-blur-xs lg:hidden"
              />
              <motion.div
                initial={{ opacity: 0, x: -260 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -260 }}
                transition={{ type: 'spring', stiffness: 320, damping: 30 }}
                className="no-print fixed top-15 bottom-0 left-0 z-30 w-64 max-w-[85vw] glass-sidebar text-slate-200 p-4 lg:hidden shadow-2xl flex flex-col justify-between overflow-y-auto"
              >
                <div>
                  <div className="px-3 py-2 mb-1 flex items-center gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.9)]" />
                    <span className="text-[10px] font-extrabold uppercase tracking-[0.14em] text-sky-300/85">
                      {user ? roleLabels[user.role] : 'PUBLIC ADMISSIONS'}
                    </span>
                  </div>
                  <nav className="mt-1 space-y-1">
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
                              ? 'bg-gradient-to-r from-sky-500 via-blue-500 to-indigo-500 text-white shadow-[0_8px_20px_-6px_rgba(56,189,248,0.55)] border border-sky-300/40'
                              : 'text-slate-300/90 hover:bg-white/10 hover:text-white'
                          }`}
                        >
                          <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-sky-300/80'}`} />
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
                    <div className="text-[11px] text-sky-200/80 truncate">{user.email}</div>
                  </div>
                )}
              </motion.div>
            </>
          )}
        </AnimatePresence>

        {/* Main Workspace Content */}
        <main
          className={`flex-1 min-w-0 mx-auto w-full pb-20 sm:pb-24 ${
            isExecutiveDashboard ? 'p-3 sm:p-5 lg:p-6 max-w-[1440px]' : 'p-3 sm:p-6 lg:p-8 max-w-7xl'
          }`}
        >
          {children}
        </main>
      </div>
      <AiAssistantWidget />
    </div>
  );
}
