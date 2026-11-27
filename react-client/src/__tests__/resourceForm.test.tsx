import { afterEach, describe, expect, test, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  jsonResponse,
  makeSampleResource,
  renderAppAt,
  SAMPLE_CATEGORIES,
} from '../test/testUtils';

describe('форма створення та редагування товару', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('помилка details.sku фокусує поле SKU і зберігає інші введені поля', async () => {
    const user = userEvent.setup();

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const req = input instanceof Request ? input : null;
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const method = req?.method ?? init?.method ?? 'GET';

      if (method === 'GET' && url.includes('/categories')) {
        return jsonResponse({ items: SAMPLE_CATEGORIES });
      }

      if (method === 'POST' && url.endsWith('/resources')) {
        return jsonResponse(
          {
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Перевірте поля запиту.',
              fields: {
                'details.sku': 'Значення має бути унікальним у всьому каталозі.',
              },
            },
          },
          400,
        );
      }

      return jsonResponse({ error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    renderAppAt(['/admin/resources/new'], { initialRole: 'editor' });

    const titleInput = await screen.findByLabelText(/Назва товару \*/i);
    const priceInput = screen.getByLabelText(/Ціна за одиницю \(грн\) \*/i);
    const skuInput = screen.getByLabelText(/Артикул \(SKU\) \*/i);
    const brandInput = screen.getByLabelText(/Бренд \*/i);
    const descriptionInput = screen.getByLabelText(/Опис товару/i);

    await user.clear(titleInput);
    await user.type(titleInput, 'Настільна лампа Ультра');
    await user.clear(priceInput);
    await user.type(priceInput, '450.50');
    await user.type(skuInput, 'AB');
    await user.type(brandInput, 'Демо Люкс');
    await user.type(descriptionInput, 'Енергоощадна лампа для навчання');

    await user.click(screen.getByRole('button', { name: /Створити товар/i }));

    expect(skuInput).toHaveAttribute('aria-invalid', 'true');
    expect(skuInput).toHaveAttribute('aria-describedby', 'err-field-sku');
    expect(document.getElementById('err-field-sku')).toHaveTextContent(/від 3 до 30 символів/i);
    expect(document.activeElement).toBe(skuInput);

    expect(titleInput).toHaveValue('Настільна лампа Ультра');
    expect(priceInput).toHaveValue('450.50');
    expect(brandInput).toHaveValue('Демо Люкс');
    expect(descriptionInput).toHaveValue('Енергоощадна лампа для навчання');

    await user.clear(skuInput);
    await user.type(skuInput, 'SKU-V02-001');
    brandInput.focus();
    expect(document.activeElement).toBe(brandInput);

    await user.click(screen.getByRole('button', { name: /Створити товар/i }));

    await waitFor(() => {
      expect(document.getElementById('err-field-sku')).toHaveTextContent(
        /Значення має бути унікальним у всьому каталозі/i,
      );
    });
    expect(document.activeElement).toBe(skuInput);
    expect(titleInput).toHaveValue('Настільна лампа Ультра');
    expect(brandInput).toHaveValue('Демо Люкс');
  });

  test('конфлікт 409 дозволяє перечитати версію товару без втрати правок', async () => {
    const user = userEvent.setup();
    let serverVersion = 1;
    const patchedVersions: number[] = [];

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const req = input instanceof Request ? input : null;
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      const method = req?.method ?? init?.method ?? 'GET';

      if (method === 'GET' && url.includes('/categories')) {
        return jsonResponse({ items: SAMPLE_CATEGORIES });
      }

      if (method === 'GET' && url.endsWith('/resources/res-03')) {
        return jsonResponse(
          makeSampleResource({
            id: 'res-03',
            title: 'Початкова назва',
            version: serverVersion,
            available: serverVersion === 1 ? 8 : 6,
          }),
        );
      }

      if (method === 'PATCH' && url.endsWith('/resources/res-03')) {
        const rawText = req ? await req.text() : String(init?.body ?? '{}');
        const body = JSON.parse(rawText) as { expectedVersion: number; title: string };
        patchedVersions.push(body.expectedVersion);

        if (body.expectedVersion !== 2) {
          serverVersion = 2;
          return jsonResponse(
            {
              error: {
                code: 'VERSION_CONFLICT',
                message: 'Ресурс уже змінено. Перечитайте його перед збереженням.',
                fields: { expectedVersion: 'Поточна версія: 2.' },
              },
            },
            409,
          );
        }

        return jsonResponse(
          makeSampleResource({
            id: 'res-03',
            title: body.title,
            version: 3,
            available: 6,
          }),
        );
      }

      return jsonResponse({ error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    const { router } = renderAppAt(['/admin/resources/res-03/edit'], { initialRole: 'editor' });

    const titleInput = await screen.findByLabelText(/Назва товару \*/i);
    await waitFor(() => {
      expect(titleInput).toHaveValue('Початкова назва');
    });

    await user.clear(titleInput);
    await user.type(titleInput, 'Оновлена назва користувача');

    // Незбережена форма попереджає при спробі внутрішньої навігації
    await user.click(screen.getByRole('link', { name: /Скасувати та вийти/i }));
    expect(
      await screen.findByRole('heading', { name: /У формі є незбережені зміни/i }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Залишитися у формі/i }));
    expect(router.state.location.pathname).toBe('/admin/resources/res-03/edit');

    await user.click(screen.getByRole('button', { name: /Зберегти зміни/i }));

    expect(
      await screen.findByRole('heading', { name: /Конфлікт версій запису \(409 VERSION_CONFLICT\)/i }),
    ).toBeInTheDocument();
    expect(titleInput).toHaveValue('Оновлена назва користувача');

    await user.click(screen.getByRole('button', { name: /Перечитати актуальні дані товару/i }));

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: /Зберегти зміни \(expectedVersion: v2\)/i }),
      ).toBeInTheDocument();
    });
    expect(titleInput).toHaveValue('Оновлена назва користувача');

    await user.click(screen.getByRole('button', { name: /Зберегти зміни \(expectedVersion: v2\)/i }));

    await waitFor(() => {
      expect(patchedVersions).toEqual([1, 2]);
      expect(router.state.location.pathname).toBe('/resources/res-03');
    });
    expect(
      screen.queryByRole('heading', { name: /У формі є незбережені зміни/i }),
    ).not.toBeInTheDocument();
  });
});
