import { Suspense } from 'react';
import { createBrowserRouter, Navigate } from 'react-router-dom';
import { LoginRedirect } from '@/app/LoginRedirect';
import { RequireAuth } from '@/app/RequireAuth';
import { AppShell } from '@/app/AppShell';
import { AppIndexRedirect } from '@/app/AppIndexRedirect';
import { DeviceRouteGuard } from '@/app/DeviceRouteGuard';
import { TeamOnly } from '@/app/TeamOnly';
import { ToClientPage } from '@/app/ToClientPage';
import { RequirePlatformAdmin } from '@/app/RequirePlatformAdmin';
import { EmptyHiveState } from '@/components/EmptyHiveState';
import { lazyWithRetry } from '@/app/lazyWithRetry';
import {
  AccountSettingsPage, CalendarPage, ClientPage, ClientsPage, HomePage, PeoplePage, PostComposerPage, PostPageSwitch, QueuePage, ResultsPage,
} from '@/app/pages';
import { PageLoading } from '@/components/shell/PageLoading';

const LandingPage = lazyWithRetry(() => import('@/pages/LandingPage'));
const FaqPage = lazyWithRetry(() => import('@/pages/FaqPage'));
const ReviewLinkPage = lazyWithRetry(() => import('@/pages/ReviewLinkPage'));
const ReportPage = lazyWithRetry(() => import('@/pages/ReportPage'));
const ShortLinkRedirectPage = lazyWithRetry(() => import('@/pages/ShortLinkRedirectPage'));
const WaitlistPage = lazyWithRetry(() => import('@/pages/WaitlistPage'));
const PricingPage = lazyWithRetry(() => import('@/pages/PricingPage'));
const PrivacyPage = lazyWithRetry(() => import('@/pages/PrivacyPage'));
const TermsPage = lazyWithRetry(() => import('@/pages/TermsPage'));
const AcceptableUsePage = lazyWithRetry(() => import('@/pages/AcceptableUsePage'));
const LoginPage = lazyWithRetry(() => import('@/pages/LoginPage'));
const DemoStart = lazyWithRetry(() => import('@/demo/DemoStart'));
const PostImportPage = lazyWithRetry(() => import('@/pages/PostImportPage'));
const InteractionsPage = lazyWithRetry(() => import('@/pages/InteractionsPage'));
const MetaConnectionPage = lazyWithRetry(() => import('@/pages/MetaConnectionPage'));
const HelpPage = lazyWithRetry(() => import('@/pages/HelpPage'));
const AdminLayout = lazyWithRetry(() => import('@/pages/admin/AdminLayout').then((m) => ({ default: m.AdminLayout })));
const AdminDashboardPage = lazyWithRetry(() => import('@/pages/admin/AdminDashboardPage'));
const AdminWaitlistPage = lazyWithRetry(() => import('@/pages/admin/AdminWaitlistPage'));
const AdminOrganizationsPage = lazyWithRetry(() => import('@/pages/admin/AdminOrganizationsPage'));
const AdminOrganizationDetailPage = lazyWithRetry(() => import('@/pages/admin/AdminOrganizationDetailPage'));
const AdminUsersPage = lazyWithRetry(() => import('@/pages/admin/AdminUsersPage'));
const AdminUserDetailPage = lazyWithRetry(() => import('@/pages/admin/AdminUserDetailPage'));
const AdminClientMembersPage = lazyWithRetry(() => import('@/pages/admin/AdminClientMembersPage'));
const AdminUserPreviewRedirect = lazyWithRetry(() => import('@/pages/admin/AdminUserPreviewRedirect'));

function Lazy({ children, fallback = <PageLoading /> }) {
  return (
    <Suspense fallback={fallback}>
      {children}
    </Suspense>
  );
}

function Guarded({ children }) {
  return <DeviceRouteGuard>{children}</DeviceRouteGuard>;
}

function lazyElement(Component) {
  return (
    <Lazy>
      <Component />
    </Lazy>
  );
}

function publicElement(Component) {
  return (
    <Lazy fallback={<EmptyHiveState title="Loading…" compact />}>
      <Component />
    </Lazy>
  );
}

function guardedElement(Component) {
  return (
    <Lazy>
      <Guarded>
        <Component />
      </Guarded>
    </Lazy>
  );
}

function teamElement(Component) {
  return (
    <TeamOnly>
      <Lazy>
        <Component />
      </Lazy>
    </TeamOnly>
  );
}

export const router = createBrowserRouter([
  { path: '/', element: publicElement(LandingPage) },
  { path: '/faq', element: publicElement(FaqPage) },
  { path: '/waitlist', element: publicElement(WaitlistPage) },
  { path: '/pricing', element: publicElement(PricingPage) },
  { path: '/privacy', element: publicElement(PrivacyPage) },
  { path: '/terms', element: publicElement(TermsPage) },
  { path: '/acceptable-use', element: publicElement(AcceptableUsePage) },
  { path: '/demo', element: publicElement(DemoStart) },
  { path: '/login', element: <LoginRedirect /> },
  { path: '/review/:token', element: publicElement(ReviewLinkPage) },
  { path: '/report/:token', element: publicElement(ReportPage) },
  { path: '/s/:slug', element: publicElement(ShortLinkRedirectPage) },
  {
    path: '/app',
    children: [
      { path: 'login', element: publicElement(LoginPage) },
      {
        element: <RequireAuth />,
        children: [
          {
            element: <AppShell />,
            children: [
              { index: true, element: <AppIndexRedirect /> },
              { path: 'home', element: lazyElement(HomePage) },
              { path: 'queue', element: lazyElement(QueuePage) },
              { path: 'calendar', element: guardedElement(CalendarPage) },
              { path: 'interactions', element: guardedElement(InteractionsPage) },
              { path: 'posts/new', element: lazyElement(PostComposerPage) },
              { path: 'posts/import', element: guardedElement(PostImportPage) },
              { path: 'posts/:id/*', element: lazyElement(PostPageSwitch) },
              { path: 'results', element: teamElement(ResultsPage) },
              { path: 'clients', element: teamElement(ClientsPage) },
              { path: 'clients/:clientId', element: teamElement(ClientPage) },
              { path: 'people', element: teamElement(PeoplePage) },
              { path: 'clients/:clientId/members', element: <ToClientPage people /> },
              { path: 'client/:clientId/review', element: <Navigate to="/app/home" replace /> },
              { path: 'team', element: <Navigate to="/app/people?show=team" replace /> },
              { path: 'settings/account', element: lazyElement(AccountSettingsPage) },
              { path: 'settings/meta', element: guardedElement(MetaConnectionPage) },
              { path: 'settings/accounts', element: <ToClientPage /> },
              { path: 'settings/canva', element: <ToClientPage /> },
              { path: 'help', element: guardedElement(HelpPage) },
              {
                path: 'admin',
                element: <RequirePlatformAdmin />,
                children: [
                  {
                    element: lazyElement(AdminLayout),
                    children: [
                      { index: true, element: lazyElement(AdminDashboardPage) },
                      { path: 'waitlist', element: lazyElement(AdminWaitlistPage) },
                      { path: 'organizations', element: lazyElement(AdminOrganizationsPage) },
                      { path: 'organizations/:orgId', element: lazyElement(AdminOrganizationDetailPage) },
                      {
                        path: 'organizations/:orgId/clients/:clientId/members',
                        element: lazyElement(AdminClientMembersPage),
                      },
                      { path: 'users', element: lazyElement(AdminUsersPage) },
                      { path: 'users/:userId', element: lazyElement(AdminUserDetailPage) },
                      { path: 'users/:userId/preview', element: lazyElement(AdminUserPreviewRedirect) },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      { path: '*', element: <Navigate to="/app" replace /> },
    ],
  },
  { path: '*', element: <Navigate to="/" replace /> },
]);
