import { afterEach, describe, expect, test, vi } from 'vitest';
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  createInitialWizardState,
  deriveBookingPreview,
  requestWizardReducer,
} from '../features/requests/requestWizardReducer';
import {
  jsonResponse,
  makeSampleResource,
  renderAppAt,
  SAMPLE_CATEGORIES,
} from '../test/testUtils';

describe('майстер оформлення заявки', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  test('attemptKey стабільний між кроками і змінюється при виборі іншого товару', () => {
    const productA = makeSampleResource({ id: 'res-03', priceMinor: 10000, available: 6 });
    const productB = makeSampleResource({ id: 'res-04', priceMinor: 25000, available: 2 });

    let state = createInitialWizardState('res-03');
    state = requestWizardReducer(state, { type: 'SET_QUANTITY', quantityInput: '4' });
    const keyForProductA = state.attemptKey;

    const previewA = deriveBookingPreview(productA, state);
    expect(previewA.canConfirm).toBe(true);
    expect(previewA.estimatedTotalMinor).toBe(40000);

    state = requestWizardReducer(state, { type: 'PROCEED_TO_CONFIRM' });
    expect(state.attemptKey).toBe(keyForProductA);
    state = requestWizardReducer(state, { type: 'GO_BACK_TO_SELECT' });
    expect(state.attemptKey).toBe(keyForProductA);

    state = requestWizardReducer(state, { type: 'SET_RESOURCE', resourceId: 'res-04' });
    expect(state.attemptKey).not.toBe(keyForProductA);

    const previewB = deriveBookingPreview(productB, state);
    expect(previewB.unitPriceMinor).toBe(25000);
    expect(previewB.estimatedTotalMinor).toBe(100000);
    expect(previewB.maxAvailable).toBe(2);
    expect(previewB.canConfirm).toBe(false);
    expect(previewB.quantityError).toContain('доступно лише 2 од.');
  });

  test('повернення назад і зміна товару оновлює ціну та блокує надмірну кількість', async () => {
    const user = userEvent.setup();
    const productA = makeSampleResource({
      id: 'res-03',
      title: 'Товар А (великий склад)',
      priceMinor: 10000,
      available: 6,
      details: { sku: 'SKU-A03', brand: 'Бренд А' },
    });
    const productB = makeSampleResource({
      id: 'res-04',
      title: 'Товар Б (малий залишок)',
      priceMinor: 25000,
      available: 2,
      details: { sku: 'SKU-B04', brand: 'Бренд Б' },
    });

    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
      if (url.includes('/categories')) {
        return jsonResponse({ items: SAMPLE_CATEGORIES });
      }
      if (url.includes('/resources')) {
        return jsonResponse({
          items: [productA, productB],
          total: 2,
          page: 1,
          pageSize: 100,
        });
      }
      return jsonResponse({ error: { code: 'NOT_FOUND', message: 'Not found' } }, 404);
    });

    renderAppAt(['/requests/new?resourceId=res-03']);

    const qtyInput = await screen.findByLabelText(/Кількість/i);
    await user.clear(qtyInput);
    await user.type(qtyInput, '4');

    expect(screen.getByTestId('wizard-live-preview')).toHaveTextContent('400,00 грн');

    const proceedBtn = screen.getByRole('button', { name: /Перейти до перевірки заявки/i });
    expect(proceedBtn).toBeEnabled();
    await user.click(proceedBtn);

    expect(await screen.findByRole('heading', { name: /Крок 2/i })).toBeInTheDocument();
    expect(screen.getByText('Товар А (великий склад)')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Назад до вибору/i }));

    const resourceSelect = await screen.findByLabelText(/Товар \*/i);
    await user.selectOptions(resourceSelect, 'res-04');

    expect(screen.getByTestId('wizard-live-preview')).toHaveTextContent('1 000,00 грн');
    expect(screen.getByRole('alert')).toHaveTextContent(/доступно лише 2 од\./i);
    expect(screen.getByRole('button', { name: /Перейти до перевірки заявки/i })).toBeDisabled();
  });
});
