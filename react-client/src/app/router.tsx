import { lazy, Suspense } from 'react';
import {
  createBrowserRouter,
  createMemoryRouter,
  type RouteObject,
} from 'react-router';
import { Layout } from './Layout';
import { NotFoundPage } from './NotFoundPage';
import { DashboardPage } from '../features/catalog/DashboardPage';
import { CatalogPage } from '../features/catalog/CatalogPage';
import { ResourceDetailPage } from '../features/catalog/ResourceDetailPage';
import { RequestsPage } from '../features/requests/RequestsPage';
import { NewRequestPage } from '../features/requests/NewRequestPage';
import { RequestDetailPage } from '../features/requests/RequestDetailPage';
import { StatusPanel } from '../shared/ui/StatusPanel';

const LazyResourceFormPage = lazy(() => import('../features/admin/ResourceFormPage'));

function AdminFormSuspenseWrapper() {
  return (
    <Suspense
      fallback={
        <StatusPanel
          variant="loading"
          title="Завантаження форми редактора..."
        />
      }
    >
      <LazyResourceFormPage />
    </Suspense>
  );
}

export const appRoutes: RouteObject[] = [
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <DashboardPage /> },
      { path: 'catalog', element: <CatalogPage /> },
      { path: 'resources/:id', element: <ResourceDetailPage /> },
      { path: 'requests', element: <RequestsPage /> },
      { path: 'requests/new', element: <NewRequestPage /> },
      { path: 'requests/:id', element: <RequestDetailPage /> },
      { path: 'admin/resources/new', element: <AdminFormSuspenseWrapper /> },
      { path: 'admin/resources/:id/edit', element: <AdminFormSuspenseWrapper /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];

export function createAppBrowserRouter() {
  return createBrowserRouter(appRoutes);
}

export function createAppMemoryRouter(initialEntries: string[] = ['/']) {
  return createMemoryRouter(appRoutes, { initialEntries });
}
