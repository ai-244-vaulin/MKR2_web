import { afterEach, describe, expect, test, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  jsonResponse,
  makeSampleResource,
  renderAppAt,
  SAMPLE_CATEGORIES,
} from '../test/testUtils';

describe('параметри URL каталогу та маршрути товару', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('читає фільтри з URL та скидає page на 1 після зміни категорії', async () => {
    const user = userEvent.setup();
    const requestedUrls: string[] = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.includes('/categories')) {
        return jsonResponse({ items: SAMPLE_CATEGORIES });
      }
      if (url.includes('/resources')) {
        requestedUrls.push(url);
        return jsonResponse({
          items: [
            makeSampleResource({ id: 'res-03', title: 'Товар Побут 03', priceMinor: 9500 }),
          ],
          total: 15,
          page: url.includes('page=2') ? 2 : 1,
          pageSize: 10,
        });
      }
      return jsonResponse({ error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    const { router } = renderAppAt([
      '/catalog?categoryId=cat-01&minAvailable=2&sort=priceAsc&page=2',
    ]);

    await screen.findByText('Товар Побут 03');

    expect(screen.getByLabelText(/Категорія товару/i)).toHaveValue('cat-01');
    expect(screen.getByLabelText(/Мін\. залишок/i)).toHaveValue(2);
    expect(screen.getByLabelText(/Сортування/i)).toHaveValue('priceAsc');

    const firstResourceCall = requestedUrls[0] ?? '';
    expect(firstResourceCall).toContain('categoryId=cat-01');
    expect(firstResourceCall).toContain('minAvailable=2');
    expect(firstResourceCall).toContain('sort=priceAsc');
    expect(firstResourceCall).toContain('page=2');
    expect(firstResourceCall).not.toContain('dateFrom');
    expect(firstResourceCall).not.toContain('dateAsc');

    await user.selectOptions(screen.getByLabelText(/Категорія товару/i), 'cat-02');

    await waitFor(() => {
      const latestUrl = requestedUrls[requestedUrls.length - 1] ?? '';
      expect(latestUrl).toContain('categoryId=cat-02');
      expect(latestUrl).toContain('page=1');
    });

    expect(router.state.location.search).toContain('categoryId=cat-02');
    expect(router.state.location.search).not.toContain('page=2');
  });

  test('сторінка товару за :id коректно показує стан 404', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.includes('/categories')) {
        return jsonResponse({ items: SAMPLE_CATEGORIES });
      }
      if (url.endsWith('/resources/res-999')) {
        return jsonResponse(
          { error: { code: 'NOT_FOUND', message: 'Запис не знайдено.' } },
          404,
        );
      }
      return jsonResponse({ error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    renderAppAt(['/resources/res-999']);

    expect(await screen.findByRole('heading', { name: /Товар не знайдено/i })).toBeInTheDocument();
    expect(screen.getByText(/res-999/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Повернутися до каталогу/i })).toHaveAttribute(
      'href',
      '/catalog',
    );
  });
});
