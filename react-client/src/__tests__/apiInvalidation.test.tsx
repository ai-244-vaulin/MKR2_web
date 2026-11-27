import { afterEach, describe, expect, test, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Provider } from 'react-redux';
import { createAppStore } from '../app/store';
import {
  useCreateRequestMutation,
  useGetResourceByIdQuery,
  useGetSummaryQuery,
} from '../shared/api/shopApi';
import { jsonResponse, makeSampleResource } from '../test/testUtils';

function CacheInvalidationHarness() {
  const { data: summary } = useGetSummaryQuery();
  const { data: resource } = useGetResourceByIdQuery('res-03');
  const [createRequest, { isLoading }] = useCreateRequestMutation();

  return (
    <div>
      <p data-testid="summary-available">
        Склад усього: {summary ? summary.availableUnits : 'loading'}
      </p>
      <p data-testid="summary-active-reqs">
        Активних заявок: {summary ? summary.activeRequestCount : 'loading'}
      </p>
      <p data-testid="resource-available">
        Залишок товару: {resource ? resource.available : 'loading'} (v
        {resource ? resource.version : 0})
      </p>
      <button
        type="button"
        disabled={isLoading}
        onClick={() => {
          void createRequest({
            resourceId: 'res-03',
            quantity: 3,
            customerCode: 'DEMO-001',
            idempotencyKey: 'uuid-test-key-12345678',
          });
        }}
      >
        Створити резерв 3 од.
      </button>
    </div>
  );
}

describe('інвалідація кешу RTK Query', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('створення заявки інвалідує кеш товару та зведеної статистики', async () => {
    const user = userEvent.setup();

    let serverAvailable = 8;
    let serverVersion = 1;
    let activeRequests = 2;
    let totalUnits = 40;
    let summaryFetches = 0;
    let resourceFetches = 0;
    let capturedIdempotencyKey: string | null = null;

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const req = input instanceof Request ? input : null;
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const method = req?.method ?? init?.method ?? 'GET';

      if (method === 'GET' && url.endsWith('/summary')) {
        summaryFetches += 1;
        return jsonResponse({
          resourceCount: 24,
          activeResourceCount: 24,
          availableUnits: totalUnits,
          activeRequestCount: activeRequests,
          cancelledRequestCount: 0,
          reservedUnits: 5,
          activeAmountMinor: 50000,
        });
      }

      if (method === 'GET' && url.endsWith('/resources/res-03')) {
        resourceFetches += 1;
        return jsonResponse(
          makeSampleResource({
            id: 'res-03',
            available: serverAvailable,
            version: serverVersion,
          }),
        );
      }

      if (method === 'POST' && url.endsWith('/requests')) {
        capturedIdempotencyKey =
          req?.headers.get('Idempotency-Key') ??
          new Headers(init?.headers).get('Idempotency-Key');
        serverAvailable -= 3;
        serverVersion += 1;
        totalUnits -= 3;
        activeRequests += 1;

        return jsonResponse(
          {
            id: 'req-000010',
            resourceId: 'res-03',
            quantity: 3,
            status: 'Active',
            unitPriceMinor: 12550,
            totalMinor: 37650,
            customerCode: 'DEMO-001',
            createdAt: '2026-12-01T10:00:00.000Z',
          },
          201,
          { 'Idempotency-Replayed': 'false' },
        );
      }

      return jsonResponse({ error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    const store = createAppStore();
    render(
      <Provider store={store}>
        <CacheInvalidationHarness />
      </Provider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId('summary-available')).toHaveTextContent('Склад усього: 40');
      expect(screen.getByTestId('resource-available')).toHaveTextContent('Залишок товару: 8 (v1)');
    });
    expect(summaryFetches).toBe(1);
    expect(resourceFetches).toBe(1);

    await user.click(screen.getByRole('button', { name: /Створити резерв 3 од\./i }));

    await waitFor(() => {
      expect(screen.getByTestId('summary-available')).toHaveTextContent('Склад усього: 37');
      expect(screen.getByTestId('summary-active-reqs')).toHaveTextContent('Активних заявок: 3');
      expect(screen.getByTestId('resource-available')).toHaveTextContent('Залишок товару: 5 (v2)');
    });

    expect(capturedIdempotencyKey).toBe('uuid-test-key-12345678');
    expect(summaryFetches).toBe(2);
    expect(resourceFetches).toBe(2);
  });
});
