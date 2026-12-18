import React, { useState } from 'react';
import { Link, useNavigate, useRouterState } from '@tanstack/react-router';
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
} from 'lucide-react';
import { toast } from 'react-toastify';
import { clearAuthSession, getStoredUser } from '../lib/api.ts';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: string;
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const user = getStoredUser();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems: NavItem[] = React.useMemo(() => {
    if (!user) {
      return [
        { to: '/', label: 'Admission Portal', icon: Compass },
        { to: '/eligibility', label: 'Eligibility & Seat Matrix', icon: GraduationCap },
        { to: '/login', label: 'Sign In / Register', icon: LogIn },
      ];
    }

    switch (user.role) {
      case 'APPLICANT':
        return [
          { to: '/applicant/dashboard', label: 'My Dashboard', icon: LayoutDashboard },
          { to: '/eligibility', label: 'Eligibility Checker', icon: Compass },
          { to: '/applicant/apply', label: '4-Step Application', icon: FileText },
          { to: '/applicant/payments', label: 'Fee & Offer Letter', icon: CreditCard },
          { to: '/', label: 'Public Portal', icon: GraduationCap },
        ];
      case 'DOC_VERIFIER':
        return [
          { to: '/verifier/workbench', label: 'Verification Workbench', icon: FileCheck2 },
          { to: '/eligibility', label: 'Seat Matrix', icon: Compass },
        ];
      case 'ADMISSION_OFFICER':
        return [
          { to: '/officer/analytics', label: 'Executive Dashboard', icon: BarChart3 },
          { to: '/officer/merit', label: 'Merit & Seat Engine', icon: Award },
          { to: '/verifier/workbench', label: 'Doc Queue View', icon: FileCheck2 },
          { to: '/admin/audit', label: 'Audit Logs', icon: ScrollText },
        ];
      case 'SUPER_ADMIN':
        return [
          { to: '/officer/analytics', label: 'Dashboard', icon: LayoutDashboard },
          { to: '/officer/merit', label: 'Admissions & Merit', icon: Award },
          { to: '/admin/cycles', label: 'Quota & Cycle Setup', icon: Settings },
          { to: '/verifier/workbench', label: 'Document Queue', icon: FileCheck2 },
          { to: '/admin/audit', label: 'Security & Audit', icon: ShieldCheck },
          { to: '/eligibility', label: 'Eligibility Matrix', icon: Compass },
        ];
    }
  }, [user]);

  const handleLogout = () => {
    clearAuthSession();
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
    <div className="min-h-screen relative flex flex-col overflow-x-hidden">
      {/* Ambient Frosted Glass Background Mesh */}
      <div className="no-print pointer-events-none fixed inset-0 -z-10 overflow-hidden">
        <div className="absolute -top-32 -left-24 w-[480px] h-[480px] rounded-full bg-sky-300/35 blur-3xl" />
        <div className="absolute top-1/4 right-[-120px] w-[520px] h-[520px] rounded-full bg-blue-400/25 blur-3xl" />
        <div className="absolute bottom-[-140px] left-1/3 w-[500px] h-[500px] rounded-full bg-indigo-300/25 blur-3xl" />
      </div>

      {/* Top Frosted Crystal Glass Header */}
      <header className="no-print sticky top-0 z-40 h-15 bg-white/75 backdrop-blur-xl border-b border-blue-200/70 px-3 sm:px-5 lg:px-7 flex items-center justify-between gap-2 shadow-[0_4px_24px_-6px_rgba(37,99,235,0.12)]">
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
            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-600 via-blue-500 to-sky-400 flex items-center justify-center font-extrabold text-xs tracking-tight shadow-md shadow-blue-500/35 shrink-0 text-white border border-white/60">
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
            EduAdmit v2.4 • Academic Cycle 2026-27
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
        {/* Desktop Frosted Glass Sidebar */}
        <aside className="no-print hidden lg:flex w-64 shrink-0 bg-white/65 backdrop-blur-xl text-slate-700 flex-col justify-between border-r border-blue-200/60 relative overflow-hidden">
          <div className="pointer-events-none absolute -bottom-16 -left-16 w-64 h-64 rounded-full bg-gradient-to-tr from-blue-500/25 via-sky-400/15 to-transparent blur-2xl" />
          <div className="p-4 relative z-10">
            <div className="px-3 py-2 text-[10px] font-extrabold uppercase tracking-widest text-slate-400">
              {user ? roleLabels[user.role] : 'PUBLIC ADMISSIONS'}
            </div>
            <nav className="mt-2 space-y-1.5">
              {navItems.map((item) => {
                const isActive = pathname === item.to;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`relative flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold transition-colors ${
                      isActive ? 'text-white' : 'text-slate-600 hover:text-blue-700 hover:bg-white/75'
                    }`}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="sidebarActivePill"
                        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                        className="absolute inset-0 bg-gradient-to-r from-blue-600 via-blue-500 to-sky-500 rounded-xl shadow-[0_8px_18px_-4px_rgba(37,99,235,0.45)] border border-blue-300/40"
                      />
                    )}
                    <Icon className="w-4 h-4 relative z-10 shrink-0" />
                    <span className="relative z-10">{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="p-4 relative z-10 space-y-3">
            <div className="rounded-2xl bg-gradient-to-br from-blue-500/15 via-sky-400/10 to-white/60 border border-white/80 p-3.5 flex items-center gap-3 shadow-inner">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 text-white flex items-center justify-center shadow-sm shrink-0">
                <GraduationCap className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-slate-800 truncate">Academic Admissions</div>
                <div className="text-[10px] text-slate-500 truncate">3NF MySQL • Real-Time Sync</div>
              </div>
            </div>

            {user && (
              <div className="flex items-center gap-3 px-2.5 py-2 rounded-xl glass-pill">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center text-xs font-bold text-white shrink-0 shadow-sm">
                  {user.full_name
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-900 truncate">{user.full_name}</div>
                  <div className="text-[11px] text-slate-500 truncate">{user.email}</div>
                </div>
              </div>
            )}
          </div>
        </aside>

        {/* Mobile Drawer Backdrop + Frosted Drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setMobileOpen(false)}
                className="no-print fixed inset-0 top-15 z-20 bg-blue-950/25 backdrop-blur-xs lg:hidden"
              />
              <motion.div
                initial={{ opacity: 0, x: -260 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -260 }}
                transition={{ type: 'spring', stiffness: 320, damping: 30 }}
                className="no-print fixed inset-y-15 left-0 z-30 w-64 bg-white/85 backdrop-blur-2xl text-slate-700 p-4 border-r border-blue-200/70 lg:hidden shadow-2xl flex flex-col justify-between overflow-y-auto"
              >
                <div>
                  <div className="px-3 py-2 text-[10px] font-extrabold uppercase tracking-widest text-slate-400">
                    {user ? roleLabels[user.role] : 'PUBLIC ADMISSIONS'}
                  </div>
                  <nav className="mt-2 space-y-1.5">
                    {navItems.map((item) => {
                      const Icon = item.icon;
                      const isActive = pathname === item.to;
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          onClick={() => setMobileOpen(false)}
                          className={`flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-semibold ${
                            isActive
                              ? 'glass-btn-primary'
                              : 'text-slate-700 hover:bg-blue-50/80 hover:text-blue-700'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </nav>
                </div>
                {user && (
                  <div className="pt-4 mt-4 border-t border-blue-100">
                    <div className="text-xs font-bold text-slate-900 truncate">{user.full_name}</div>
                    <div className="text-[11px] text-slate-500 truncate">{user.email}</div>
                  </div>
                )}
              </motion.div>
            </>
          )}
        </AnimatePresence>

        {/* Main Workspace Content */}
        <main className="flex-1 min-w-0 p-3 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
          {children}
        </main>
      </div>
    </div>
  );
}
