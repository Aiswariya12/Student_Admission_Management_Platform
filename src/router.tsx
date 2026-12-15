import {
  createRootRoute,
  createRoute,
  createRouter,
  Outlet,
  redirect,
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
import { getStoredUser } from './lib/api.ts';
import type { UserRoleType } from '../shared/types.ts';

function requireAuthRole(...roles: UserRoleType[]) {
  const user = getStoredUser();
  if (!user) {
    throw redirect({ to: '/login' });
  }
  if (roles.length > 0 && !roles.includes(user.role)) {
    throw redirect({ to: '/login' });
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
});

const indexRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/',
  component: PublicPortalPage,
});

const loginRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/login',
  component: LoginPage,
});

const eligibilityRoute = createRoute({
  getParentRoute: () => rootRoute,
  path: '/eligibility',
  component: EligibilityCheckerPage,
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
  eligibilityRoute,
  applicantDashboardRoute,
  applicantApplyRoute,
  applicantPaymentsRoute,
  verifierWorkbenchRoute,
  officerMeritRoute,
  officerAnalyticsRoute,
  adminCyclesRoute,
  adminAuditRoute,
]);

export const router = createRouter({ routeTree });

declare module '@tanstack/react-router' {
  interface Register {
    router: typeof router;
  }
}
