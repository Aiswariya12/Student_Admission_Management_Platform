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
          { to: '/officer/merit', label: 'Merit & Seat Engine', icon: Award },
          { to: '/officer/analytics', label: 'Funnel & Analytics', icon: BarChart3 },
          { to: '/verifier/workbench', label: 'Doc Queue View', icon: FileCheck2 },
          { to: '/admin/audit', label: 'Audit Logs', icon: ScrollText },
        ];
      case 'SUPER_ADMIN':
        return [
          { to: '/admin/cycles', label: 'Cycle & Quota Setup', icon: Settings },
          { to: '/admin/audit', label: 'Security & Audit Trail', icon: ShieldCheck },
          { to: '/officer/analytics', label: 'Executive Analytics', icon: BarChart3 },
          { to: '/eligibility', label: 'Live Seat Matrix', icon: Compass },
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
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Top Institutional Telemetry Bar */}
      <header className="no-print sticky top-0 z-40 h-14 bg-slate-950 text-white border-b border-slate-800 px-4 lg:px-6 flex items-center justify-between shadow-sm">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="lg:hidden p-1.5 rounded-lg text-slate-300 hover:bg-slate-800"
            aria-label="Toggle Menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-indigo-500 to-emerald-500 flex items-center justify-center font-extrabold text-xs tracking-tight shadow-md shadow-indigo-900/40">
              EA
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight leading-none">EduAdmit Platform</div>
              <div className="text-[10px] text-slate-400 font-medium mt-0.5">
                BPUT • Hi-Tech Institute of Technology
              </div>
            </div>
          </Link>
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-900 border border-slate-700 text-[11px] font-medium text-emerald-400">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
            EduAdmit v2.4 • Academic Cycle 2026-27
          </span>

          {user ? (
            <div className="flex items-center gap-2">
              <span className="hidden md:inline-block px-2.5 py-1 rounded-md bg-indigo-500/20 border border-indigo-400/30 text-[11px] font-semibold text-indigo-200">
                {user.role.replace('_', ' ')}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium bg-slate-800 hover:bg-rose-600/90 text-slate-200 hover:text-white transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            </div>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white transition-colors"
            >
              <LogIn className="w-3.5 h-3.5" />
              Portal Login
            </Link>
          )}
        </div>
      </header>

      <div className="flex flex-1">
        {/* Desktop Sidebar */}
        <aside className="no-print hidden lg:flex w-64 shrink-0 bg-slate-900 text-slate-200 flex-col justify-between border-r border-slate-800">
          <div className="p-4">
            <div className="px-3 py-2 text-[10px] font-bold uppercase tracking-widest text-slate-400">
              {user ? roleLabels[user.role] : 'PUBLIC ADMISSIONS'}
            </div>
            <nav className="mt-2 space-y-1">
              {navItems.map((item) => {
                const isActive = pathname === item.to;
                const Icon = item.icon;
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`relative flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                      isActive ? 'text-white' : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800/60'
                    }`}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="sidebarActivePill"
                        transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                        className="absolute inset-0 bg-indigo-600 rounded-xl shadow-md shadow-indigo-950/50"
                      />
                    )}
                    <Icon className="w-4 h-4 relative z-10 shrink-0" />
                    <span className="relative z-10">{item.label}</span>
                  </Link>
                );
              })}
            </nav>
          </div>

          {user && (
            <div className="p-4 border-t border-slate-800">
              <div className="flex items-center gap-3 px-2 py-2 rounded-xl bg-slate-800/60">
                <div className="w-9 h-9 rounded-full bg-indigo-500/30 border border-indigo-400/40 flex items-center justify-center text-xs font-bold text-indigo-200">
                  {user.full_name
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-white truncate">{user.full_name}</div>
                  <div className="text-[11px] text-slate-400 truncate">{user.email}</div>
                </div>
              </div>
            </div>
          )}
        </aside>

        {/* Mobile Drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={{ opacity: 0, x: -260 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -260 }}
              transition={{ type: 'spring', stiffness: 320, damping: 30 }}
              className="no-print fixed inset-y-14 left-0 z-30 w-64 bg-slate-900 text-slate-200 p-4 border-r border-slate-800 lg:hidden shadow-2xl"
            >
              <nav className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.to;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMobileOpen(false)}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium ${
                        isActive ? 'bg-indigo-600 text-white' : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                      <span>{item.label}</span>
                    </Link>
                  );
                })}
              </nav>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Workspace Content */}
        <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8 max-w-7xl mx-auto w-full">
          {children}
        </main>
      </div>
    </div>
  );
}
