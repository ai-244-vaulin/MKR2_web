import { afterEach, describe, expect, test, vi } from 'vitest';
import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import {
  jsonResponse,
  makeSampleResource,
  renderAppAt,
  SAMPLE_CATEGORIES,
} from '../test/testUtils';
import type { PaginatedResponse, Resource } from '../shared/types/domain';

interface Deferred<T> {
  promise: Promise<T>;
  resolve: (value: T) => void;
}

function createDeferred<T>(): Deferred<T> {
  let resolveFn!: (value: T) => void;
  const promise = new Promise<T>((resolve) => {
    resolveFn = resolve;
  });
  return { promise, resolve: resolveFn };
}

describe('конкурентні запити пошуку в каталозі', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('пошук не перезаписується старою повільною відповіддю', async () => {
    const slowResponseA = createDeferred<PaginatedResponse<Resource>>();
    const fastResponseAlpha = createDeferred<PaginatedResponse<Resource>>();

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const urlStr =
        typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const parsedUrl = new URL(urlStr);

      if (parsedUrl.pathname.endsWith('/categories')) {
        return jsonResponse({ items: SAMPLE_CATEGORIES });
      }

      if (parsedUrl.pathname.endsWith('/resources')) {
        const q = parsedUrl.searchParams.get('q');
        if (q === 'А') {
          const payload = await slowResponseA.promise;
          return jsonResponse(payload);
        }
        if (q === 'Альфа') {
          const payload = await fastResponseAlpha.promise;
          return jsonResponse(payload);
        }
        return jsonResponse({
          items: [makeSampleResource({ id: 'res-01', title: 'Початковий товар каталогу' })],
          total: 1,
          page: 1,
          pageSize: 10,
        });
      }

      return jsonResponse({ error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    renderAppAt(['/catalog']);
    expect(await screen.findByText('Початковий товар каталогу')).toBeInTheDocument();

    const searchInput = screen.getByLabelText(/Пошук за назвою або описом/i);

    fireEvent.change(searchInput, { target: { value: 'А' } });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 300));
    });

    fireEvent.change(searchInput, { target: { value: 'Альфа' } });
    await act(async () => {
      await new Promise((r) => setTimeout(r, 300));
    });

    await act(async () => {
      fastResponseAlpha.resolve({
        items: [
          makeSampleResource({
            id: 'res-10',
            title: 'Товар Альфа Преміум',
            details: { sku: 'SKU-ALPHA-10', brand: 'Демо Альфа' },
          }),
        ],
        total: 1,
        page: 1,
        pageSize: 10,
      });
    });

    expect(await screen.findByText('Товар Альфа Преміум')).toBeInTheDocument();

    await act(async () => {
      slowResponseA.resolve({
        items: [
          makeSampleResource({
            id: 'res-99',
            title: 'Застарілий результат для А',
            details: { sku: 'SKU-OLD-99', brand: 'Старий бренд' },
          }),
        ],
        total: 1,
        page: 1,
        pageSize: 10,
      });
    });

    await waitFor(() => {
      expect(screen.getByText('Товар Альфа Преміум')).toBeInTheDocument();
      expect(screen.queryByText('Застарілий результат для А')).not.toBeInTheDocument();
    });
  });
});
