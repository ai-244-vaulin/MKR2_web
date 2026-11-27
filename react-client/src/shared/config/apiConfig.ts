const DEFAULT_API_BASE_URL = 'http://127.0.0.1:4000/api';

function resolveApiBaseUrl(rawUrl: string | undefined): string {
  const trimmed = rawUrl?.trim();
  if (!trimmed) {
    return DEFAULT_API_BASE_URL;
  }
  return trimmed.replace(/\/+$/, '');
}

export const API_BASE_URL: string = resolveApiBaseUrl(import.meta.env.VITE_API_BASE_URL);

export const VARIANT_CONFIG = {
  variant: 2,
  systemTitle: 'Онлайн магазин (Варіант 02)',
  categoryLabel: 'Категорія товару',
  resourceLabel: 'Товар',
  requestLabel: 'Заявка на один товар',
  unitLabel: 'одиниця товару',
  defaultCustomerCode: 'DEMO-001',
  limits: {
    maxPriceMinor: 100_000_000,
    maxAvailable: 10_000,
    maxQuantity: 10_000,
    titleMin: 2,
    titleMax: 120,
    descriptionMax: 2_000,
    skuMin: 3,
    skuMax: 30,
    brandMin: 1,
    brandMax: 60,
    maxTags: 5,
    tagMin: 1,
    tagMax: 24,
    customerCodeMin: 2,
    customerCodeMax: 40,
  },
} as const;
