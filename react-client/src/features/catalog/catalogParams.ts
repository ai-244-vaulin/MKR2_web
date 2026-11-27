import { VARIANT_CONFIG } from '../../shared/config/apiConfig';
import type { CatalogSort, DetailFilterField } from '../../shared/types/domain';
import { minorToUahInput, parseUahToMinor } from '../../shared/utils/money';

export interface ParsedCatalogUrl {
  urlQ: string;
  categoryId: string;
  minPriceUah: string;
  maxPriceUah: string;
  minAvailableRaw: string;
  detailField: '' | DetailFilterField;
  detailValue: string;
  includeInactive: boolean;
  sort: CatalogSort;
  page: number;
  pageSize: number;
}

export interface CatalogFilterValidation {
  minMinor?: number;
  maxMinor?: number;
  minAvailNum?: number;
  minPriceErr?: string;
  maxPriceErr?: string;
  minAvailErr?: string;
  hasError: boolean;
}

export function parseCatalogSort(raw: string | null): CatalogSort {
  if (raw === 'priceAsc' || raw === 'priceDesc' || raw === 'title') {
    return raw;
  }
  return 'title';
}

function parseDetailField(raw: string | null): '' | DetailFilterField {
  if (raw === 'brand' || raw === 'sku') {
    return raw;
  }
  return '';
}

function parsePositiveInt(raw: string | null, fallback: number, max = 1_000_000): number {
  if (!raw || !/^[1-9]\d*$/.test(raw)) {
    return fallback;
  }
  const num = Number(raw);
  if (!Number.isSafeInteger(num) || num < 1 || num > max) {
    return fallback;
  }
  return num;
}

function readPriceUahParam(
  searchParams: URLSearchParams,
  uahKey: string,
  minorFallbackKey: string,
): string {
  const directUah = searchParams.get(uahKey);
  if (directUah !== null) {
    return directUah;
  }
  const minorRaw = searchParams.get(minorFallbackKey);
  if (minorRaw !== null && /^(0|[1-9]\d*)$/.test(minorRaw)) {
    return minorToUahInput(Number(minorRaw));
  }
  return '';
}

export function readCatalogUrlParams(searchParams: URLSearchParams): ParsedCatalogUrl {
  return {
    urlQ: searchParams.get('q') ?? '',
    categoryId: searchParams.get('categoryId') ?? '',
    minPriceUah: readPriceUahParam(searchParams, 'minPriceUah', 'minPriceMinor'),
    maxPriceUah: readPriceUahParam(searchParams, 'maxPriceUah', 'maxPriceMinor'),
    minAvailableRaw: searchParams.get('minAvailable') ?? '',
    detailField: parseDetailField(searchParams.get('field')),
    detailValue: searchParams.get('value') ?? '',
    includeInactive: searchParams.get('includeInactive') === 'true',
    sort: parseCatalogSort(searchParams.get('sort')),
    page: parsePositiveInt(searchParams.get('page'), 1),
    pageSize: parsePositiveInt(searchParams.get('pageSize'), 10, 100),
  };
}

export function validateCatalogFilters(
  minPriceUah: string,
  maxPriceUah: string,
  minAvailableRaw: string,
): CatalogFilterValidation {
  let minMinor: number | undefined;
  let maxMinor: number | undefined;
  let minAvailNum: number | undefined;
  let minPriceErr: string | undefined;
  let maxPriceErr: string | undefined;
  let minAvailErr: string | undefined;

  if (minPriceUah.trim().length > 0) {
    const parsed = parseUahToMinor(minPriceUah);
    if (!parsed.ok) {
      minPriceErr = parsed.error;
    } else {
      minMinor = parsed.valueMinor;
    }
  }

  if (maxPriceUah.trim().length > 0) {
    const parsed = parseUahToMinor(maxPriceUah);
    if (!parsed.ok) {
      maxPriceErr = parsed.error;
    } else {
      maxMinor = parsed.valueMinor;
    }
  }

  if (!minPriceErr && !maxPriceErr && minMinor !== undefined && maxMinor !== undefined) {
    if (minMinor > maxMinor) {
      maxPriceErr = 'Максимальна ціна має бути не меншою за мінімальну.';
    }
  }

  const trimmedAvail = minAvailableRaw.trim();
  if (trimmedAvail.length > 0) {
    if (!/^(0|[1-9]\d*)$/.test(trimmedAvail)) {
      minAvailErr = 'Введіть ціле невід’ємне число одиниць товару.';
    } else {
      const parsedAvail = Number(trimmedAvail);
      if (
        !Number.isSafeInteger(parsedAvail) ||
        parsedAvail < 0 ||
        parsedAvail > VARIANT_CONFIG.limits.maxAvailable
      ) {
        minAvailErr = `Залишок має бути від 0 до ${VARIANT_CONFIG.limits.maxAvailable}.`;
      } else {
        minAvailNum = parsedAvail;
      }
    }
  }

  return {
    minMinor,
    maxMinor,
    minAvailNum,
    minPriceErr,
    maxPriceErr,
    minAvailErr,
    hasError: Boolean(minPriceErr || maxPriceErr || minAvailErr),
  };
}
