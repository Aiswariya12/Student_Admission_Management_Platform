import type { ComponentType } from 'react';
import {
  createRootRoute,
  createRoute,
  createRouter,
  Link,
  Outlet,
} from '@tanstack/react-router';
import { AnimatePresence } from 'framer-motion';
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
import { ContactPage } from './pages/ContactPage.tsx';
import { AdminContactsPage } from './pages/AdminContactsPage.tsx';
import {
  PRIVATE_ROUTE_ROLES,
  PrivateRoute,
  PublicOnlyRoute,
  requirePrivateRoute,
  requirePublicOnlyRoute,
  sanitizeRedirectPath,
} from './common/components/PrivateRoute.tsx';

function makePrivateRoute<const TPath extends keyof typeof PRIVATE_ROUTE_ROLES>(
  path: TPath,
  PageComponent: ComponentType
) {
  const allowedRoles = PRIVATE_ROUTE_ROLES[path];
  return createRoute({
    getParentRoute: () => rootRoute,
    path,
    beforeLoad: ({ location }) => requirePrivateRoute(allowedRoles, location.href),
    component: () => (
      <PrivateRoute allowedRoles={allowedRoles}>
        <PageComponent />
      </PrivateRoute>
    ),
  });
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
  validateSearch: (search: Record<string, unknown>): { redirect?: string } => ({
    redirect: sanitizeRedirectPath(search.redirect),
  }),
  beforeLoad: ({ search }) => requirePublicOnlyRoute(search.redirect),
  component: () => (
    <PublicOnlyRoute>
      <LoginPage initialMode="login" />
    </PublicOnlyRoute>
  ),
});

const registerRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/register',
  beforeLoad: () => requirePublicOnlyRoute(),
  component: () => (
    <PublicOnlyRoute>
      <LoginPage initialMode="register" />
    </PublicOnlyRoute>
  ),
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

const contactRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/contact',
  component: ContactPage,
});

const verifyLetterRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/verify-letter',
  validateSearch: (search: Record<string, unknown>): { code?: string } => ({
    code: typeof search.code === 'string' ? search.code : undefined,
  }),
  component: VerifyLetterPage,
});

const helpdeskRoute = makePrivateRoute('/helpdesk', HelpdeskPage);
const officerReportsRoute = makePrivateRoute('/officer/reports', ReportsPage);
const officerSearchRoute = makePrivateRoute('/officer/search', ApplicationSearchPage);
const officerWaitlistRoute = makePrivateRoute('/officer/waitlist', WaitlistPage);
const applicantDashboardRoute = makePrivateRoute('/applicant/dashboard', ApplicantDashboardPage);
const applicantApplyRoute = makePrivateRoute('/applicant/apply', ApplicationFormPage);
const applicantCompletenessRoute = makePrivateRoute('/applicant/completeness', CompletenessCheckerPage);
const applicantPaymentsRoute = makePrivateRoute('/applicant/payments', PaymentAndOfferPage);
const verifierWorkbenchRoute = makePrivateRoute('/verifier/workbench', VerifierWorkbenchPage);
const officerMeritRoute = makePrivateRoute('/officer/merit', OfficerMeritPage);
const officerAnalyticsRoute = makePrivateRoute('/officer/analytics', OfficerAnalyticsPage);
const adminCyclesRoute = makePrivateRoute('/admin/cycles', AdminCyclesPage);
const adminAuditRoute = makePrivateRoute('/admin/audit', AuditLogsPage);
const adminContactsRoute = makePrivateRoute('/admin/contacts', AdminContactsPage);

const routeTree = rootRoute.addChildren([
  indexRoute,
  loginRoute,
  registerRoute,
  eligibilityRoute,
  scheduleRoute,
  contactRoute,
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
  adminContactsRoute,
]);

export const router = createRouter({ routeTree });

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
