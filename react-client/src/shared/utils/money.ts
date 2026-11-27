import { VARIANT_CONFIG } from '../config/apiConfig';

export type ParseMoneyResult =
  | { ok: true; valueMinor: number }
  | { ok: false; error: string };

const UAH_INPUT_PATTERN = /^(\d+)(?:[.,](\d{1,2}))?$/;

// Розбираємо гривні як цілі частини рядка, щоб уникнути похибок float на кшталт 19.99 * 100
export function parseUahToMinor(rawInput: string): ParseMoneyResult {
  const trimmed = rawInput.trim();
  if (trimmed.length === 0) {
    return { ok: false, error: 'Вкажіть ціну у гривнях (наприклад, 0 або 125.50).' };
  }

  const match = UAH_INPUT_PATTERN.exec(trimmed);
  if (!match) {
    return {
      ok: false,
      error: 'Введіть невід’ємне число до двох знаків після коми або крапки.',
    };
  }

  const wholeUah = Number(match[1]);
  const kopecks = Number((match[2] ?? '').padEnd(2, '0'));

  if (!Number.isSafeInteger(wholeUah) || !Number.isSafeInteger(kopecks)) {
    return { ok: false, error: 'Некоректне числове значення ціни.' };
  }

  const valueMinor = wholeUah * 100 + kopecks;
  if (!Number.isSafeInteger(valueMinor) || valueMinor < 0 || valueMinor > VARIANT_CONFIG.limits.maxPriceMinor) {
    return {
      ok: false,
      error: 'Ціна має бути в межах від 0,00 до 1 000 000,00 грн.',
    };
  }

  return { ok: true, valueMinor };
}

export function formatMinorToUah(amountMinor: number): string {
  if (!Number.isFinite(amountMinor)) {
    return '0,00 грн';
  }
  const normalized = Math.trunc(amountMinor);
  const sign = normalized < 0 ? '-' : '';
  const absMinor = Math.abs(normalized);
  const whole = Math.floor(absMinor / 100);
  const kopecks = String(absMinor % 100).padStart(2, '0');
  const formattedWhole = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  return `${sign}${formattedWhole},${kopecks} грн`;
}

export function minorToUahInput(amountMinor: number): string {
  if (!Number.isSafeInteger(amountMinor) || amountMinor < 0) {
    return '0.00';
  }
  const whole = Math.floor(amountMinor / 100);
  const kopecks = String(amountMinor % 100).padStart(2, '0');
  return `${whole}.${kopecks}`;
}

export function calculateEstimatedTotalMinor(unitPriceMinor: number, quantity: number): number {
  if (
    !Number.isSafeInteger(unitPriceMinor) ||
    !Number.isSafeInteger(quantity) ||
    unitPriceMinor < 0 ||
    quantity <= 0
  ) {
    return 0;
  }
  return unitPriceMinor * quantity;
}
