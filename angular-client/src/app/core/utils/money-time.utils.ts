export const MAX_PRICE_MINOR = 100_000_000;

// Розбираємо гривні як цілу та дробову частини рядка, щоб уникнути похибок float (напр. 19.99 * 100)
export function uahStringToMinor(raw: string | null | undefined): number | null {
  if (raw === null || raw === undefined) {
    return null;
  }
  const trimmed = String(raw).trim();
  if (!trimmed) {
    return null;
  }
  const match = trimmed.match(/^(\d+)(?:[.,](\d{1,2}))?$/);
  if (!match) {
    return null;
  }
  const wholePart = Number(match[1]);
  const fractionText = (match[2] ?? '').padEnd(2, '0');
  const fractionPart = Number(fractionText);

  if (!Number.isSafeInteger(wholePart) || !Number.isSafeInteger(fractionPart)) {
    return null;
  }
  const minor = wholePart * 100 + fractionPart;
  if (!Number.isSafeInteger(minor) || minor < 0 || minor > MAX_PRICE_MINOR) {
    return null;
  }
  return minor;
}

export function minorToUahInput(priceMinor: number): string {
  if (!Number.isSafeInteger(priceMinor) || priceMinor < 0) {
    return '0.00';
  }
  const whole = Math.floor(priceMinor / 100);
  const kopecks = String(priceMinor % 100).padStart(2, '0');
  return `${whole}.${kopecks}`;
}

const uahFormatter = new Intl.NumberFormat('uk-UA', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatMinorToUahDisplay(priceMinor: number | null | undefined): string {
  if (priceMinor === null || priceMinor === undefined || !Number.isFinite(priceMinor)) {
    return '0,00 ₴';
  }
  const safeMinor = Math.trunc(priceMinor);
  return `${uahFormatter.format(safeMinor / 100)} ₴`;
}

export function formatUtcTimestamp(isoString: string | null | undefined): string {
  if (!isoString) {
    return '—';
  }
  const parsed = new Date(isoString);
  if (!Number.isFinite(parsed.getTime())) {
    return isoString;
  }
  const yyyy = parsed.getUTCFullYear();
  const mm = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(parsed.getUTCDate()).padStart(2, '0');
  const hh = String(parsed.getUTCHours()).padStart(2, '0');
  const min = String(parsed.getUTCMinutes()).padStart(2, '0');
  const ss = String(parsed.getUTCSeconds()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd} ${hh}:${min}:${ss} (UTC)`;
}

export function generateIdempotencyKey(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  const rand = Math.random().toString(36).slice(2, 12);
  return `idem-${Date.now()}-${rand}`;
}
