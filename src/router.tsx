import {
  createRootRoute,
  createRoute,
  createRouter,
  Link,
  Outlet,
  redirect,
} from '@tanstack/react-router';
import { AnimatePresence } from 'framer-motion';
import { toast } from 'react-toastify';
import { AppShell } from './components/Layout.tsx';
import { PublicPortalPage } from './pages/PublicPortalPage.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { EligibilityCheckerPage } from './pages/EligibilityCheckerPage.tsx';
import { ApplicantDashboardPage } from './pages/ApplicantDashboardPage.tsx';
import { ApplicationFormPage } from './pages/ApplicationFormPage.tsx';
import { PaymentAndOfferPage } from './pages/PaymentAndOfferPage.tsx';
import { VerifierWorkbenchPage } from './pages/VerifierWorkbenchPage.tsx';
import { OfficerMeritPage } from './pages/OfficerMeritPage.tsx';
import { OfficerAnalyticsPage } from './pages/OfficerAnalyticsPage.tsx';
import { AdminCyclesPage, AuditLogsPage } from './pages/AdminConsolePage.tsx';
import { CompletenessCheckerPage } from './pages/CompletenessCheckerPage.tsx';
import { SchedulePage } from './pages/SchedulePage.tsx';
import { HelpdeskPage } from './pages/HelpdeskPage.tsx';
import { ReportsPage } from './pages/ReportsPage.tsx';
import { ApplicationSearchPage } from './pages/ApplicationSearchPage.tsx';
import { VerifyLetterPage } from './pages/VerifyLetterPage.tsx';
import { WaitlistPage } from './pages/WaitlistPage.tsx';
import { clearAuthSession, getRoleHomePath, getStoredUser } from './lib/api.ts';
import type { UserRoleType } from '../shared/types.ts';

function requireAuthRole(...roles: UserRoleType[]) {
  const user = getStoredUser();
  if (!user) {
    clearAuthSession();
    toast.warning('Please sign in to access that workspace.', { toastId: 'auth-required' });
    throw redirect({ to: '/login' });
  }
  if (roles.length > 0 && !roles.includes(user.role)) {
    toast.error(`Access denied for ${user.role.replace('_', ' ')} role.`, { toastId: 'rbac-denied' });
    throw redirect({ to: getRoleHomePath(user.role) });
  }
}

function redirectIfAuthenticated() {
  const user = getStoredUser();
  if (user) {
    throw redirect({ to: getRoleHomePath(user.role) });
  }
}

const rootRoute = createRootRoute({
  component: () => (
    <AppShell>
      <AnimatePresence mode="wait">
        <Outlet />
      </AnimatePresence>
    </AppShell>
  ),
  notFoundComponent: () => (
    <div className="max-w-md mx-auto my-12 glass-panel rounded-2xl p-8 text-center space-y-4">
      <div className="text-3xl font-extrabold text-slate-900">404</div>
      <div className="text-sm text-slate-600">The requested admission portal page was not found.</div>
      <Link
        to="/"
        className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl glass-btn-primary text-xs font-bold"
      >
        Return to Admission Portal
      </Link>
    </div>
  ),
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: PublicPortalPage,
});

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  beforeLoad: () => redirectIfAuthenticated(),
  component: () => <LoginPage initialMode="login" />,
});

const registerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/register',
  beforeLoad: () => redirectIfAuthenticated(),
  component: () => <LoginPage initialMode="register" />,
});

const eligibilityRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/eligibility',
  component: EligibilityCheckerPage,
});

const scheduleRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/schedule',
  component: SchedulePage,
});

const verifyLetterRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/verify-letter',
  validateSearch: (search: Record<string, unknown>): { code?: string } => ({
    code: typeof search.code === 'string' ? search.code : undefined,
  }),
  component: VerifyLetterPage,
});

const helpdeskRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/helpdesk',
  beforeLoad: () => requireAuthRole('APPLICANT', 'DOC_VERIFIER', 'ADMISSION_OFFICER', 'SUPER_ADMIN'),
  component: HelpdeskPage,
});

const officerReportsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/officer/reports',
  beforeLoad: () => requireAuthRole('ADMISSION_OFFICER', 'SUPER_ADMIN'),
  component: ReportsPage,
});

const officerSearchRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/officer/search',
  beforeLoad: () => requireAuthRole('ADMISSION_OFFICER', 'SUPER_ADMIN', 'DOC_VERIFIER'),
  component: ApplicationSearchPage,
});

const officerWaitlistRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/officer/waitlist',
  beforeLoad: () => requireAuthRole('ADMISSION_OFFICER', 'SUPER_ADMIN'),
  component: WaitlistPage,
});

const applicantDashboardRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/applicant/dashboard',
  beforeLoad: () => requireAuthRole('APPLICANT'),
  component: ApplicantDashboardPage,
});

const applicantApplyRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/applicant/apply',
  beforeLoad: () => requireAuthRole('APPLICANT'),
  component: ApplicationFormPage,
});

const applicantCompletenessRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/applicant/completeness',
  beforeLoad: () => requireAuthRole('APPLICANT'),
  component: CompletenessCheckerPage,
});

const applicantPaymentsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/applicant/payments',
  beforeLoad: () => requireAuthRole('APPLICANT'),
  component: PaymentAndOfferPage,
});

const verifierWorkbenchRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/verifier/workbench',
  beforeLoad: () => requireAuthRole('DOC_VERIFIER', 'ADMISSION_OFFICER', 'SUPER_ADMIN'),
  component: VerifierWorkbenchPage,
});

const officerMeritRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/officer/merit',
  beforeLoad: () => requireAuthRole('ADMISSION_OFFICER', 'SUPER_ADMIN'),
  component: OfficerMeritPage,
});

const officerAnalyticsRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/officer/analytics',
  beforeLoad: () => requireAuthRole('ADMISSION_OFFICER', 'SUPER_ADMIN'),
  component: OfficerAnalyticsPage,
});

const adminCyclesRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/admin/cycles',
  beforeLoad: () => requireAuthRole('SUPER_ADMIN'),
  component: AdminCyclesPage,
});

const adminAuditRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/admin/audit',
  beforeLoad: () => requireAuthRole('SUPER_ADMIN', 'ADMISSION_OFFICER'),
  component: AuditLogsPage,
});

const routeTree = rootRoute.addChildren([
  indexRoute,
  loginRoute,
  registerRoute,
  eligibilityRoute,
  scheduleRoute,
  verifyLetterRoute,
  helpdeskRoute,
  applicantDashboardRoute,
  applicantApplyRoute,
  applicantCompletenessRoute,
  applicantPaymentsRoute,
  verifierWorkbenchRoute,
  officerMeritRoute,
  officerAnalyticsRoute,
  officerReportsRoute,
  officerSearchRoute,
  officerWaitlistRoute,
  adminCyclesRoute,
  adminAuditRoute,
]);

export const router = createRouter({ routeTree });

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
