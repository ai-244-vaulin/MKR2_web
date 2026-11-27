import { render } from '@testing-library/react';
import { Provider } from 'react-redux';
import { RouterProvider } from 'react-router';
import { createAppStore } from '../app/store';
import { createAppMemoryRouter } from '../app/router';
import { UiPreferencesProvider } from '../app/UiPreferencesContext';
import type { DemoRole } from '../shared/config/demoRoleStorage';
import type { Category, Resource } from '../shared/types/domain';

export function jsonResponse(
  body: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...extraHeaders,
    },
  });
}

export const SAMPLE_CATEGORIES: Category[] = [
  { id: 'cat-01', name: 'Побут' },
  { id: 'cat-02', name: 'Навчання' },
  { id: 'cat-03', name: 'Дозвілля' },
];

export function makeSampleResource(overrides: Partial<Resource> = {}): Resource {
  return {
    id: 'res-03',
    categoryId: 'cat-01',
    title: 'Товар: Органайзер настільний',
    description: 'Навчальний опис товару для перевірки',
    priceMinor: 12550,
    available: 8,
    isActive: true,
    version: 1,
    tags: ['навчальний', 'популярний'],
    details: {
      sku: 'SKU-V02-003',
      brand: 'Демо Альфа',
    },
    ...overrides,
  };
}

interface RenderAppOptions {
  initialRole?: DemoRole;
  shortlistIds?: string[];
}

export function renderAppAt(
  initialEntries: string[] = ['/'],
  options: RenderAppOptions = {},
) {
  const store = createAppStore(options.shortlistIds);
  const router = createAppMemoryRouter(initialEntries);

  const view = render(
    <Provider store={store}>
      <UiPreferencesProvider initialRole={options.initialRole ?? 'viewer'}>
        <RouterProvider router={router} />
      </UiPreferencesProvider>
    </Provider>,
  );

  return {
    store,
    router,
    ...view,
  };
}
