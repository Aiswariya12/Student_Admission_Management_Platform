import React, { useEffect, useId, useState } from 'react';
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
  Bell,
  Calendar,
  Mail,
  TrendingUp,
} from 'lucide-react';
import { toast } from 'react-toastify';
import { clearAuthSession, useAuthUser, apiFetch } from '../lib/api.ts';
import { springDrawer } from '../lib/motion.ts';
import type {
  AnalyticsResponseModel,
  ApplicantDashboardModel,
  ContactListResponseModel,
  EligibilityMatrixResponseModel,
  VerifierApplicationModel,
} from '../common/models.ts';
import { AiAssistantWidget } from './AiAssistantWidget.tsx';

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
  badgeTone?: 'gold' | 'emerald' | 'dot';
  group: 'main' | 'support';
}

function CrestLogo() {
  const uid = useId().replace(/:/g, '');
  const goldId = `crestGold-${uid}`;
  const bgId = `crestBg-${uid}`;
  return (
    <Link to="/" className="flex items-center gap-2.5 group px-1">
      <div className="w-10 h-10 shrink-0 relative flex items-center justify-center">
        <svg viewBox="0 0 44 48" className="w-10 h-10 drop-shadow-[0_4px_12px_rgba(198,159,61,0.35)]" aria-hidden="true">
          <defs>
            <linearGradient id={goldId} x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#EED47C" />
              <stop offset="55%" stopColor="#C69F3D" />
              <stop offset="100%" stopColor="#926F1D" />
            </linearGradient>
            <linearGradient id={bgId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#0C3D2E" />
              <stop offset="100%" stopColor="#041914" />
            </linearGradient>
          </defs>
          <path
            d="M22 2 L40 9 V23 C40 34 32 42 22 46 C12 42 4 34 4 23 V9 Z"
            fill={`url(#${bgId})`}
            stroke={`url(#${goldId})`}
            strokeWidth="2.4"
          />
          <path
            d="M22 7 L35 12 V22.5 C35 30.8 29.2 37.3 22 40.5 C14.8 37.3 9 30.8 9 22.5 V12 Z"
            fill="none"
            stroke="rgba(16,185,129,0.35)"
            strokeWidth="1"
          />
          <text
            x="22"
            y="29"
            textAnchor="middle"
            fill={`url(#${goldId})`}
            fontSize="14"
            fontWeight="800"
            fontFamily="Plus Jakarta Sans, Inter, sans-serif"
            letterSpacing="-0.5"
          >
            EA
          </text>
        </svg>
      </div>
      <div className="min-w-0">
        <div className="text-[19px] font-extrabold tracking-tight text-white leading-none truncate">
          EduAdmit
        </div>
        <div className="text-[9px] font-bold uppercase tracking-[0.22em] text-[#D7B55B] mt-1 truncate">
          Admissions Suite
        </div>
      </div>
    </Link>
  );
}

function formatShortDate(iso?: string): string {
  if (!iso) return '';
  const d = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const user = useAuthUser();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const [mobileOpen, setMobileOpen] = useState(false);
  const [headerSearch, setHeaderSearch] = useState('');
  const [confirmLogoutOpen, setConfirmLogoutOpen] = useState(false);

  const { scrollYProgress } = useScroll();
  const smoothProgress = useSpring(scrollYProgress, { stiffness: 260, damping: 32, restDelta: 0.001 });

  const isSuperAdmin = user?.role === 'SUPER_ADMIN';
  const isStaffManager = user?.role === 'ADMISSION_OFFICER' || isSuperAdmin;
  const canVerify = isStaffManager || user?.role === 'DOC_VERIFIER';
  const isApplicant = user?.role === 'APPLICANT';

  const { data: cycleInfo } = useQuery({
    queryKey: ['public-programs'],
    queryFn: () => apiFetch<EligibilityMatrixResponseModel>('/api/v1/programs/eligibility'),
    staleTime: 60_000,
  });

  const { data: analyticsData } = useQuery({
    queryKey: ['officer-analytics'],
    queryFn: () => apiFetch<AnalyticsResponseModel>('/api/v1/officer/analytics'),
    enabled: Boolean(isStaffManager),
    staleTime: 30_000,
  });

  const { data: queueData } = useQuery({
    queryKey: ['verifier-queue'],
    queryFn: () => apiFetch<{ queue: VerifierApplicationModel[] }>('/api/v1/verifier/queue'),
    enabled: Boolean(canVerify),
    staleTime: 30_000,
  });

  const { data: appDashData } = useQuery({
    queryKey: ['applicant-dashboard'],
    queryFn: () => apiFetch<ApplicantDashboardModel>('/api/v1/applicant/dashboard'),
    enabled: Boolean(isApplicant),
    staleTime: 30_000,
  });

  const { data: contactsBadgeData } = useQuery({
    queryKey: ['admin-contacts', 'ALL'],
    queryFn: () => apiFetch<ContactListResponseModel>('/api/v1/admin/contacts?status=ALL'),
    enabled: Boolean(isSuperAdmin),
    staleTime: 30_000,
  });

  const activeCycle = cycleInfo?.cycle;
  const activeYearLabel = activeCycle?.year_label ?? 'AY 2027-28';
  const dateRangeLabel =
    activeCycle?.open_date && activeCycle?.close_date
      ? `${formatShortDate(activeCycle.open_date)} – ${formatShortDate(activeCycle.close_date)}`
      : activeYearLabel;

  const pendingQueueCount = (queueData?.queue ?? []).filter(
    (q) => q.status === 'SUBMITTED' || q.status === 'DOC_PENDING' || q.status === 'QUERY_RAISED'
  ).length;
  const submittedAppsCount = analyticsData?.funnel?.submitted_applications ?? cycleInfo?.telemetry?.total_applications ?? 0;
  const unreadContactsCount = contactsBadgeData?.summary?.unread_new ?? 0;

  // Dynamic Sidebar Target Card Metrics
  const totalSeats =
    analyticsData?.programBreakdown?.reduce((s, p) => s + p.total_intake, 0) ??
    cycleInfo?.telemetry?.total_seats ??
    0;
  const totalFilledSeats =
    analyticsData?.programBreakdown?.reduce((s, p) => s + p.filled_seats, 0) ??
    (cycleInfo?.programs ?? []).reduce(
      (sum, p) => sum + p.quotas.reduce((qs, q) => qs + Math.max(0, q.allocated_seats - q.vacant_seats), 0),
      0
    );
  const intakeFillPct = totalSeats > 0 ? Math.min(100, Math.round((totalFilledSeats / totalSeats) * 100)) : 0;

  const appStatus = appDashData?.application?.status;
  const applicantProgressPct = (() => {
    if (!appStatus) return 0;
    if (appStatus === 'ENROLLED') return 100;
    if (appStatus === 'SEAT_ALLOTTED') return 82;
    if (appStatus === 'VERIFIED') return appDashData?.application?.merit_rank ? 65 : 52;
    if (appStatus === 'SUBMITTED' || appStatus === 'DOC_PENDING' || appStatus === 'QUERY_RAISED') return 35;
    if (appStatus === 'WAITLISTED') return 72;
    return 18;
  })();

  const navItems: NavItem[] = React.useMemo(() => {
    if (!user) {
      return [
        { to: '/', label: 'Admission Portal', icon: Compass, group: 'main' },
        { to: '/eligibility', label: 'Eligibility & Matrix', icon: GraduationCap, group: 'main' },
        { to: '/schedule', label: 'Admission Schedule', icon: CalendarClock, group: 'main' },
        { to: '/verify-letter', label: 'Verify Letter QR', icon: QrCode, group: 'support' },
        { to: '/contact', label: 'Contact Us', icon: Mail, group: 'support' },
        { to: '/login', label: 'Sign In / Register', icon: LogIn, group: 'support' },
      ];
    }

    switch (user.role) {
      case 'APPLICANT':
        return [
          { to: '/applicant/dashboard', label: 'Dashboard', icon: LayoutDashboard, group: 'main' },
          { to: '/applicant/apply', label: '4-Step Application', icon: FileText, group: 'main' },
          { to: '/applicant/completeness', label: 'Completeness', icon: ClipboardCheck, group: 'main' },
          { to: '/applicant/payments', label: 'Fees & Offer Letter', icon: CreditCard, group: 'main' },
          { to: '/eligibility', label: 'Eligibility Matrix', icon: Compass, group: 'main' },
          { to: '/schedule', label: 'Admission Schedule', icon: CalendarClock, group: 'main' },
          { to: '/helpdesk', label: 'Helpdesk & Tickets', icon: LifeBuoy, group: 'support' },
          { to: '/contact', label: 'Contact Us', icon: Mail, group: 'support' },
          { to: '/verify-letter', label: 'Verify Letter QR', icon: QrCode, group: 'support' },
          { to: '/', label: 'Public Portal', icon: GraduationCap, group: 'support' },
        ];
      case 'DOC_VERIFIER':
        return [
          {
            to: '/verifier/workbench',
            label: 'Verification',
            icon: FileCheck2,
            badge: pendingQueueCount > 0 ? pendingQueueCount : undefined,
            badgeTone: 'emerald',
            group: 'main',
          },
          { to: '/officer/search', label: 'Applicant Search', icon: Search, group: 'main' },
          { to: '/eligibility', label: 'Seat Matrix', icon: Compass, group: 'main' },
          { to: '/schedule', label: 'Schedule & Notices', icon: CalendarClock, group: 'main' },
          { to: '/helpdesk', label: 'Support Tickets', icon: LifeBuoy, group: 'support' },
          { to: '/verify-letter', label: 'Verify Letter QR', icon: QrCode, group: 'support' },
        ];
      case 'ADMISSION_OFFICER':
        return [
          { to: '/officer/analytics', label: 'Analytics', icon: BarChart3, group: 'main' },
          {
            to: '/officer/merit',
            label: 'Merit & Seats',
            icon: Award,
            badge: submittedAppsCount > 0 ? submittedAppsCount : undefined,
            badgeTone: 'gold',
            group: 'main',
          },
          {
            to: '/verifier/workbench',
            label: 'Verification',
            icon: FileCheck2,
            badge: pendingQueueCount > 0 ? pendingQueueCount : undefined,
            badgeTone: 'emerald',
            group: 'main',
          },
          { to: '/officer/waitlist', label: 'Waiting List', icon: ListOrdered, group: 'main' },
          { to: '/officer/search', label: 'Applications', icon: Search, group: 'main' },
          { to: '/officer/reports', label: 'Reports', icon: FileSpreadsheet, group: 'main' },
          { to: '/schedule', label: 'Schedule & Notices', icon: CalendarClock, group: 'support' },
          { to: '/helpdesk', label: 'Messages & Tickets', icon: LifeBuoy, group: 'support' },
          { to: '/verify-letter', label: 'Verify Letter QR', icon: QrCode, group: 'support' },
          { to: '/admin/audit', label: 'Audit Logs', icon: ScrollText, group: 'support' },
        ];
      case 'SUPER_ADMIN':
        return [
          { to: '/officer/analytics', label: 'Analytics', icon: LayoutDashboard, group: 'main' },
          {
            to: '/officer/merit',
            label: 'Admissions & Merit',
            icon: Award,
            badge: submittedAppsCount > 0 ? submittedAppsCount : undefined,
            badgeTone: 'gold',
            group: 'main',
          },
          {
            to: '/verifier/workbench',
            label: 'Verification',
            icon: FileCheck2,
            badge: pendingQueueCount > 0 ? pendingQueueCount : undefined,
            badgeTone: 'emerald',
            group: 'main',
          },
          { to: '/officer/waitlist', label: 'Waiting List', icon: ListOrdered, group: 'main' },
          { to: '/officer/search', label: 'Applications', icon: Search, group: 'main' },
          { to: '/officer/reports', label: 'Reports', icon: FileSpreadsheet, group: 'main' },
          { to: '/admin/cycles', label: 'Cycle & Settings', icon: Settings, group: 'support' },
          { to: '/schedule', label: 'Schedule & Notices', icon: CalendarClock, group: 'support' },
          { to: '/helpdesk', label: 'Messages & Tickets', icon: LifeBuoy, group: 'support' },
          {
            to: '/admin/contacts',
            label: 'Public Contacts',
            icon: Mail,
            badge: unreadContactsCount > 0 ? unreadContactsCount : undefined,
            badgeTone: 'gold',
            group: 'support',
          },
          { to: '/admin/audit', label: 'Security & Audit', icon: ShieldCheck, group: 'support' },
          { to: '/eligibility', label: 'Eligibility Matrix', icon: Compass, group: 'support' },
        ];
    }
  }, [user, pendingQueueCount, submittedAppsCount, unreadContactsCount]);

  const mainNav = navItems.filter((n) => n.group === 'main');
  const supportNav = navItems.filter((n) => n.group === 'support');

  useEffect(() => {
    if (!confirmLogoutOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setConfirmLogoutOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [confirmLogoutOpen]);

  const handleLogout = () => {
    setConfirmLogoutOpen(true);
  };

  const confirmLogout = () => {
    setConfirmLogoutOpen(false);
    setMobileOpen(false);
    clearAuthSession();
    queryClient.clear();
    toast.info('Signed out safely.');
    navigate({ to: '/login' });
  };

  const handleHeaderSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = headerSearch.trim();
    if (canVerify) {
      navigate({ to: '/officer/search' });
    } else {
      navigate({ to: '/eligibility' });
    }
    if (q) setHeaderSearch('');
  };

  const roleLabels: Record<string, string> = {
    APPLICANT: 'Applicant',
    DOC_VERIFIER: 'Faculty Verifier',
    ADMISSION_OFFICER: 'Admissions Officer',
    SUPER_ADMIN: 'Super Admin',
  };

  const currentNavLabel =
    navItems.find((n) => n.to === pathname)?.label ??
    (pathname === '/login'
      ? 'Sign In'
      : pathname === '/register'
      ? 'Register'
      : 'Overview');

  const breadcrumbPrefix = user ? roleLabels[user.role] : 'Portal';

  const renderNavSection = (items: NavItem[], onClickItem?: () => void) =>
    items.map((item) => {
      const isActive = pathname === item.to;
      const Icon = item.icon;
      return (
        <Link
          key={item.to}
          to={item.to}
          onClick={onClickItem}
          className={`group relative flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-[12.5px] font-semibold transition-all ${
            isActive
              ? 'text-white'
              : 'text-[#B5CCC3] hover:text-white hover:bg-white/6'
          }`}
        >
          {isActive && (
            <motion.div
              layoutId={onClickItem ? undefined : 'sidebarActivePill'}
              transition={{ type: 'spring', stiffness: 380, damping: 32 }}
              className="absolute inset-0 rounded-xl bg-gradient-to-r from-[#137455]/95 via-[#0E5D44]/85 to-[#0A3A2B]/30 border border-emerald-400/20 shadow-[0_8px_18px_-8px_rgba(16,185,129,0.45)]"
            >
              <span className="absolute left-0 top-2 bottom-2 w-[3.5px] rounded-r-full bg-emerald-300" />
            </motion.div>
          )}
          <span className="relative z-10 flex items-center gap-2.5 min-w-0">
            <Icon
              className={`w-4 h-4 shrink-0 transition-transform duration-200 group-hover:translate-x-0.5 ${
                isActive ? 'text-emerald-200' : 'text-[#89A89B] group-hover:text-emerald-300'
              }`}
            />
            <span className="truncate">{item.label}</span>
          </span>
          {item.badge !== undefined && (
            <span
              className={`relative z-10 px-1.5 py-0.5 rounded-md text-[10px] font-extrabold font-mono leading-none shrink-0 ${
                item.badgeTone === 'emerald'
                  ? 'bg-[#0F7B58] text-emerald-50 border border-emerald-300/25'
                  : 'bg-[#2C3A32] text-[#E5C158] border border-[#C69F3D]/30'
              }`}
            >
              {item.badge}
            </span>
          )}
        </Link>
      );
    });

  const renderSidebarFooterCard = (onClickItem?: () => void) => (
    <div className="rounded-2xl bg-gradient-to-br from-[#0B392C] via-[#092F24] to-[#062019] border border-emerald-400/20 p-3.5 space-y-2 relative overflow-hidden">
      <div className="pointer-events-none absolute -top-8 -right-8 w-20 h-20 rounded-full bg-emerald-400/15 blur-xl" />
      <div className="flex items-center justify-between gap-2 relative z-10">
        <TrendingUp className="w-4 h-4 text-[#E5C158]" />
        <span className="text-[10px] font-mono font-bold text-emerald-200/80">
          {isApplicant ? 'PROGRESS' : activeYearLabel}
        </span>
      </div>
      <div className="relative z-10">
        <div className="text-xs font-extrabold text-white leading-tight">
          {isApplicant ? 'Application Journey' : `${activeYearLabel} Intake`}
        </div>
        <div className="text-[10.5px] text-[#9CBCAE] mt-0.5">
          {isApplicant
            ? `${applicantProgressPct}% of admission steps complete`
            : `${intakeFillPct}% of total seats filled`}
        </div>
      </div>
      <div className="h-1.5 rounded-full bg-white/12 overflow-hidden relative z-10">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${isApplicant ? applicantProgressPct : intakeFillPct}%` }}
          transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}
          className="h-full rounded-full bg-gradient-to-r from-[#10B981] to-[#E5C158]"
        />
      </div>
      <Link
        to={isApplicant ? '/applicant/completeness' : isStaffManager ? '/officer/merit' : '/eligibility'}
        onClick={onClickItem}
        className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#E5C158] hover:text-[#F5DF98] transition-colors relative z-10"
      >
        {isApplicant ? 'Check status →' : 'View target →'}
      </Link>
    </div>
  );

  return (
    <div className="min-h-screen flex overflow-x-clip">
      {/* Full-Height Desktop Forest Emerald Sidebar (runs y=0 to 100vh like reference) */}
      <aside className="no-print hidden lg:flex w-60 xl:w-64 shrink-0 glass-sidebar text-slate-100 flex-col justify-between lg:sticky lg:top-0 lg:self-start lg:h-screen overflow-y-auto overflow-x-hidden">
        {/* Delicate Botanical Contour Line Decor */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <svg viewBox="0 0 260 800" className="w-full h-full opacity-[0.07]" preserveAspectRatio="none" aria-hidden="true">
            <path d="M-20 120 Q90 80 180 180 T290 260" fill="none" stroke="#6EE7B7" strokeWidth="1.2" />
            <path d="M-30 220 Q110 170 210 280 T300 350" fill="none" stroke="#6EE7B7" strokeWidth="1" />
            <path d="M-10 560 Q120 480 220 600 T300 660" fill="none" stroke="#E5C158" strokeWidth="1.1" />
            <path d="M-20 660 Q100 590 210 700 T290 760" fill="none" stroke="#6EE7B7" strokeWidth="1" />
          </svg>
        </div>

        <div className="p-4 space-y-5 relative z-10">
          <CrestLogo />

          <div className="space-y-1">
            <div className="px-3 pb-1 text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#6B9182]">
              Main Menu
            </div>
            <nav className="space-y-0.5">{renderNavSection(mainNav)}</nav>
          </div>

          <div className="space-y-1 pt-1 border-t border-white/8">
            <div className="px-3 pt-2 pb-1 text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#6B9182]">
              {user ? 'Support & Tools' : 'Access'}
            </div>
            <nav className="space-y-0.5">{renderNavSection(supportNav)}</nav>
          </div>
        </div>

        <div className="p-4 space-y-3 relative z-10">
          {renderSidebarFooterCard()}

          {user ? (
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#0F7B58] to-[#C69F3D] flex items-center justify-center text-xs font-extrabold text-white shrink-0 ring-2 ring-emerald-300/25">
                  {user.full_name
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">{user.full_name}</div>
                  <div className="text-[10px] text-[#8DB0A2] truncate">{roleLabels[user.role]}</div>
                </div>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign Out"
                aria-label="Sign Out"
                className="p-1.5 rounded-lg text-[#9CBCAE] hover:text-white hover:bg-rose-500/20 transition-colors shrink-0"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <Link
              to="/register"
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl glass-btn-gold text-xs font-extrabold"
            >
              <LogIn className="w-3.5 h-3.5" /> Portal Login
            </Link>
          )}
        </div>
      </aside>

      {/* Mobile Drawer Backdrop + Forest Emerald Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileOpen(false)}
              className="no-print fixed inset-0 top-15 z-30 bg-[#031410]/55 backdrop-blur-xs lg:hidden"
            />
            <motion.div
              initial={{ opacity: 0, x: -260 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -260 }}
              transition={{ type: 'spring', stiffness: 320, damping: 30 }}
              className="no-print fixed top-15 bottom-0 left-0 z-40 w-64 max-w-[85vw] glass-sidebar text-slate-100 p-4 lg:hidden shadow-2xl flex flex-col justify-between overflow-y-auto overflow-x-hidden"
            >
              <div className="space-y-4">
                <CrestLogo />
                <div className="space-y-0.5">
                  <div className="px-3 pb-1 text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#6B9182]">
                    Main Menu
                  </div>
                  <nav className="space-y-0.5">
                    {renderNavSection(mainNav, () => setMobileOpen(false))}
                  </nav>
                </div>
                <div className="space-y-0.5 pt-2 border-t border-white/10">
                  <div className="px-3 pb-1 text-[9.5px] font-bold uppercase tracking-[0.16em] text-[#6B9182]">
                    {user ? 'Support & Tools' : 'Access'}
                  </div>
                  <nav className="space-y-0.5">
                    {renderNavSection(supportNav, () => setMobileOpen(false))}
                    {user && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileOpen(false);
                          handleLogout();
                        }}
                        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-xl text-[12.5px] font-semibold text-rose-300 hover:bg-rose-500/20 hover:text-white transition-colors"
                      >
                        <LogOut className="w-4 h-4 shrink-0" />
                        <span>Logout</span>
                      </button>
                    )}
                  </nav>
                </div>
              </div>
              <div className="pt-3">{renderSidebarFooterCard(() => setMobileOpen(false))}</div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Right Column: Top Utility Bar + Workspace Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        <header className="no-print sticky top-0 z-30 h-15 bg-[#F8FBF9]/92 backdrop-blur-xl border-b border-[#DCE7E1] px-3 sm:px-5 lg:px-7 flex items-center justify-between gap-2.5">
          {/* Live Scroll Progress Hairline */}
          <motion.div
            style={{ scaleX: smoothProgress, transformOrigin: '0% 50%' }}
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-[#0B6B4F] via-[#10B981] to-[#C69F3D]"
          />

          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(!mobileOpen)}
              className="lg:hidden p-1.5 rounded-xl glass-pill text-[#0A2C22] shrink-0"
              aria-label="Toggle Menu"
            >
              {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>

            <div className="flex items-center gap-2 text-xs min-w-0">
              <span className="hidden sm:inline font-semibold text-[#647E74]">
                {breadcrumbPrefix}
              </span>
              <span className="hidden sm:inline text-[#A2B8AF]">/</span>
              <span className="w-1.5 h-1.5 rounded-full bg-[#C69F3D] shrink-0" />
              <span className="font-bold text-[#08211A] truncate">{currentNavLabel}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
            <form onSubmit={handleHeaderSearch} className="hidden md:block relative w-52 xl:w-64">
              <Search className="w-3.5 h-3.5 text-[#6C867C] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={headerSearch}
                onChange={(e) => setHeaderSearch(e.target.value)}
                placeholder="Search reports, programs..."
                className="w-full pl-8.5 pr-3 py-1.5 rounded-xl bg-white border border-[#DCE7E1] text-xs text-[#08211A] placeholder:text-[#86A096] focus:outline-none focus:border-[#0B6B4F] focus:ring-2 focus:ring-emerald-500/15 transition-all"
              />
            </form>

            <Link
              to={isApplicant ? '/applicant/dashboard' : '/schedule'}
              className="relative p-2 rounded-xl glass-pill text-[#355046] hover:text-[#0B6B4F] hidden sm:inline-flex"
              title="Notifications & Schedule"
            >
              <Bell className="w-4 h-4" />
              <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-[#C69F3D]" />
            </Link>

            {activeCycle?.open_date && activeCycle?.close_date && (
              <Link
                to="/schedule"
                className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-pill text-[11px] font-semibold text-[#2C473E] whitespace-nowrap"
                title="Active Admission Window"
              >
                <Calendar className="w-3.5 h-3.5 text-[#0B6B4F]" />
                {dateRangeLabel}
              </Link>
            )}

            <Link
              to="/schedule"
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl glass-pill text-[11px] font-bold text-[#08211A] whitespace-nowrap"
            >
              {activeYearLabel}
            </Link>

            {user ? (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold glass-pill text-[#2C473E] hover:bg-rose-50 hover:text-rose-700 hover:border-rose-200 transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign Out</span>
              </button>
            ) : (
              <Link
                to="/register"
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-bold glass-btn-primary"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Portal Login</span>
                <span className="sm:hidden">Login</span>
              </Link>
            )}
          </div>
        </header>

        <main className="flex-1 min-w-0 mx-auto w-full max-w-[1440px] px-3 pt-4 sm:px-5 sm:pt-5 lg:px-7 lg:pt-6 pb-20 sm:pb-24 flex flex-col justify-between">
          <div className="flex-1">{children}</div>
          <footer className="no-print mt-8 pt-4 border-t border-[#DCE7E1] flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#647E74]">
            <span className="font-semibold text-[#3C564D]">
              EduAdmit Admissions Suite v2.4 • BPUT Hi-Tech Institute of Technology • {activeYearLabel}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
              ACID MySQL • SHA-256 Verified • DPDP 2023 Compliant
            </span>
          </footer>
        </main>
      </div>
      {pathname !== '/login' && pathname !== '/register' && <AiAssistantWidget />}

      <AnimatePresence>
        {confirmLogoutOpen && user && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="logout-confirm-title"
            onClick={() => setConfirmLogoutOpen(false)}
            className="no-print fixed inset-0 z-50 bg-[#031410]/65 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              variants={springDrawer}
              initial="initial"
              animate="animate"
              exit="exit"
              onClick={(e) => e.stopPropagation()}
              className="bg-white rounded-3xl max-w-md w-full shadow-2xl border border-[#DCE7E1] overflow-hidden"
            >
              <div className="h-1.5 w-full bg-gradient-to-r from-[#063B2C] via-[#0B7A57] to-[#D4A429]" />
              <div className="p-5 sm:p-6 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-[#FAF0CE] border border-[#E7CE82] text-[#9A7214] flex items-center justify-center shrink-0">
                      <LogOut className="w-5 h-5" />
                    </div>
                    <div>
                      <h2
                        id="logout-confirm-title"
                        className="text-lg font-bold text-[#08211A] leading-tight"
                        style={{ fontFamily: "'Playfair Display', Georgia, serif" }}
                      >
                        Confirm Sign Out
                      </h2>
                      <p className="text-[11.5px] text-[#647E74] mt-0.5">
                        End your active EduAdmit session?
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setConfirmLogoutOpen(false)}
                    aria-label="Close sign out confirmation"
                    className="w-8 h-8 rounded-full bg-[#F1F6F3] hover:bg-[#E1ECE6] flex items-center justify-center text-[#3D5E51] transition-colors shrink-0"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="rounded-2xl bg-[#F5F9F6] border border-[#DCE7E1] p-3.5 flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#0F7B58] to-[#C69F3D] flex items-center justify-center text-xs font-extrabold text-white shrink-0">
                    {user.full_name
                      .split(' ')
                      .map((n) => n[0])
                      .slice(0, 2)
                      .join('')}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-extrabold text-[#08211A] truncate">
                      {user.full_name}
                    </div>
                    <div className="text-[11px] text-[#647E74] truncate">
                      {user.email} • {roleLabels[user.role]}
                    </div>
                  </div>
                </div>

                <p className="text-xs text-[#5E786E] leading-relaxed">
                  You will be returned to the sign-in screen and will need your credentials to access
                  your admissions workspace again.
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setConfirmLogoutOpen(false)}
                    className="py-2.5 px-4 rounded-xl bg-[#F4F9F6] hover:bg-[#E7F2EC] border border-[#CEE0D6] text-xs font-bold text-[#0B5A42] transition-colors"
                  >
                    Stay Signed In
                  </button>
                  <button
                    type="button"
                    onClick={confirmLogout}
                    className="py-2.5 px-4 rounded-xl bg-gradient-to-r from-rose-600 to-rose-700 hover:brightness-110 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 shadow-sm transition-all"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    Yes, Sign Out
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
