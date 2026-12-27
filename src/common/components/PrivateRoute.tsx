import React, { useEffect } from 'react';
import { redirect, useNavigate, useRouterState, useSearch } from '@tanstack/react-router';
import { toast } from 'react-toastify';
import type { UserRoleType } from '../../../shared/types.ts';
import {
  clearAuthSession,
  getRoleHomePath,
  getStoredUser,
  useAuthUser,
  type AuthSessionUser,
} from '../../lib/api.ts';

/** Central RBAC table mapping every private route path to its permitted roles. */
export const PRIVATE_ROUTE_ROLES = {
  '/helpdesk': ['APPLICANT', 'DOC_VERIFIER', 'ADMISSION_OFFICER', 'SUPER_ADMIN'],
  '/applicant/dashboard': ['APPLICANT'],
  '/applicant/apply': ['APPLICANT'],
  '/applicant/completeness': ['APPLICANT'],
  '/applicant/payments': ['APPLICANT'],
  '/verifier/workbench': ['DOC_VERIFIER', 'ADMISSION_OFFICER', 'SUPER_ADMIN'],
  '/officer/merit': ['ADMISSION_OFFICER', 'SUPER_ADMIN'],
  '/officer/analytics': ['ADMISSION_OFFICER', 'SUPER_ADMIN'],
  '/officer/reports': ['ADMISSION_OFFICER', 'SUPER_ADMIN'],
  '/officer/search': ['ADMISSION_OFFICER', 'SUPER_ADMIN', 'DOC_VERIFIER'],
  '/officer/waitlist': ['ADMISSION_OFFICER', 'SUPER_ADMIN'],
  '/admin/cycles': ['SUPER_ADMIN'],
  '/admin/audit': ['SUPER_ADMIN', 'ADMISSION_OFFICER'],
  '/admin/contacts': ['SUPER_ADMIN'],
} as const satisfies Record<string, readonly UserRoleType[]>;

/** Ensures post-login redirect targets remain relative internal paths and avoid auth loops. */
export function sanitizeRedirectPath(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed.startsWith('/') || trimmed.startsWith('//')) return undefined;
  const pathname = trimmed.split('?')[0].split('#')[0];
  if (pathname === '/login' || pathname === '/register') return undefined;
  return trimmed;
}

/** Verifies whether the given role is permitted to visit a private path. */
export function canRoleAccessPath(role: UserRoleType, targetPath: string): boolean {
  const pathname = targetPath.split('?')[0].split('#')[0];
  const allowed = (PRIVATE_ROUTE_ROLES as Record<string, readonly UserRoleType[] | undefined>)[pathname];
  if (!allowed) return true;
  return allowed.includes(role);
}

/** Resolves the safe post-login destination honoring permitted redirect targets. */
export function resolvePostAuthPath(
  user: AuthSessionUser,
  redirectRaw?: unknown
): string {
  const safeRedirect = sanitizeRedirectPath(redirectRaw);
  if (safeRedirect && canRoleAccessPath(user.role, safeRedirect)) {
    return safeRedirect;
  }
  return getRoleHomePath(user.role);
}

/** Builds TanStack Router destination options for post-auth navigation. */
export function getPostAuthRouteTarget(
  user: AuthSessionUser,
  redirectRaw?: unknown
): { to: '/'; search?: Record<string, string> } {
  const target = resolvePostAuthPath(user, redirectRaw);
  const [toPath, qs] = target.split('?');
  const nextSearch = qs ? Object.fromEntries(new URLSearchParams(qs)) : undefined;
  return {
    to: toPath as '/',
    ...(nextSearch ? { search: nextSearch } : {}),
  };
}

/** Route-loader guard blocking unauthenticated or unauthorized navigation before rendering. */
export function requirePrivateRoute(
  allowedRoles: readonly UserRoleType[],
  attemptedHref?: string
): void {
  const user = getStoredUser();
  if (!user) {
    clearAuthSession();
    toast.warning('Please sign in to access that workspace.', { toastId: 'auth-required' });
    const safeRedirect = sanitizeRedirectPath(attemptedHref);
    throw redirect({
      to: '/login',
      search: safeRedirect ? { redirect: safeRedirect } : {},
    });
  }
  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    toast.error(`Access denied for ${user.role.replace('_', ' ')} role.`, {
      toastId: 'rbac-denied',
    });
    throw redirect({ to: getRoleHomePath(user.role) });
  }
}

/** Route-loader guard redirecting signed-in users away from public auth pages. */
export function requirePublicOnlyRoute(redirectRaw?: unknown): void {
  const user = getStoredUser();
  if (user) {
    throw redirect(getPostAuthRouteTarget(user, redirectRaw) as never);
  }
}

/** Runtime route guard component reacting immediately to 401 session clears and tab logouts. */
export function PrivateRoute({
  allowedRoles,
  children,
}: {
  allowedRoles: readonly UserRoleType[];
  children: React.ReactNode;
}) {
  const user = useAuthUser();
  const navigate = useNavigate();
  const href = useRouterState({ select: (s) => s.location.href });

  const isAuthenticated = Boolean(user);
  const isAuthorized = Boolean(
    user && (allowedRoles.length === 0 || allowedRoles.includes(user.role))
  );

  useEffect(() => {
    if (!user) {
      clearAuthSession();
      toast.warning('Please sign in to access that workspace.', { toastId: 'auth-required' });
      const safeRedirect = sanitizeRedirectPath(href);
      navigate({
        to: '/login',
        search: safeRedirect ? { redirect: safeRedirect } : {},
        replace: true,
      });
      return;
    }
    if (!isAuthorized) {
      toast.error(`Access denied for ${user.role.replace('_', ' ')} role.`, {
        toastId: 'rbac-denied',
      });
      navigate({ to: getRoleHomePath(user.role), replace: true });
    }
  }, [user, isAuthorized, href, navigate]);

  if (!isAuthenticated || !isAuthorized) {
    return null;
  }

  return <>{children}</>;
}

/** Runtime guard component keeping signed-in sessions out of login/register routes. */
export function PublicOnlyRoute({ children }: { children: React.ReactNode }) {
  const user = useAuthUser();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const searchParams = useSearch({ strict: false }) as { redirect?: string };

  useEffect(() => {
    if (user && (pathname === '/login' || pathname === '/register')) {
      navigate({ ...getPostAuthRouteTarget(user, searchParams?.redirect), replace: true } as never);
    }
  }, [user, pathname, searchParams?.redirect, navigate]);

  if (user) {
    return null;
  }

  return <>{children}</>;
}
