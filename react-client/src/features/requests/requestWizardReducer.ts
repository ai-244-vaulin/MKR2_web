import { VARIANT_CONFIG } from '../../shared/config/apiConfig';
import type { Resource } from '../../shared/types/domain';
import { calculateEstimatedTotalMinor } from '../../shared/utils/money';

export type WizardStep = 'select' | 'confirm' | 'done';

// Ціну та доступний залишок не копіюємо в стан редьюсера — вони обчислюються з поточного Resource під час рендеру
export interface RequestWizardState {
  step: WizardStep;
  resourceId: string;
  quantityInput: string;
  customerCode: string;
  attemptKey: string;
  createdRequestId: string | null;
  replayedFromIdempotency: boolean;
}

export type RequestWizardAction =
  | { type: 'SET_RESOURCE'; resourceId: string }
  | { type: 'SET_QUANTITY'; quantityInput: string }
  | { type: 'SET_CUSTOMER_CODE'; customerCode: string }
  | { type: 'PROCEED_TO_CONFIRM' }
  | { type: 'GO_BACK_TO_SELECT' }
  | { type: 'COMPLETE_REQUEST'; requestId: string; replayed: boolean }
  | { type: 'RESET_WIZARD'; initialResourceId?: string };

export function generateAttemptKey(): string {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  const randomSuffix = Math.random().toString(36).slice(2, 12);
  return `req-${Date.now()}-${randomSuffix}`;
}

export function createInitialWizardState(initialResourceId = ''): RequestWizardState {
  return {
    step: 'select',
    resourceId: initialResourceId.trim(),
    quantityInput: '1',
    customerCode: VARIANT_CONFIG.defaultCustomerCode,
    attemptKey: generateAttemptKey(),
    createdRequestId: null,
    replayedFromIdempotency: false,
  };
}

export function requestWizardReducer(
  state: RequestWizardState,
  action: RequestWizardAction,
): RequestWizardState {
  switch (action.type) {
    case 'SET_RESOURCE': {
      const nextResourceId = action.resourceId.trim();
      if (nextResourceId === state.resourceId) {
        return state;
      }
      return {
        ...state,
        resourceId: nextResourceId,
        attemptKey: generateAttemptKey(),
        createdRequestId: null,
        replayedFromIdempotency: false,
      };
    }

    case 'SET_QUANTITY': {
      if (action.quantityInput === state.quantityInput) {
        return state;
      }
      return {
        ...state,
        quantityInput: action.quantityInput,
        attemptKey: generateAttemptKey(),
        createdRequestId: null,
        replayedFromIdempotency: false,
      };
    }

    case 'SET_CUSTOMER_CODE': {
      if (action.customerCode === state.customerCode) {
        return state;
      }
      return {
        ...state,
        customerCode: action.customerCode,
        attemptKey: generateAttemptKey(),
        createdRequestId: null,
        replayedFromIdempotency: false,
      };
    }

    case 'PROCEED_TO_CONFIRM':
      return { ...state, step: 'confirm' };

    case 'GO_BACK_TO_SELECT':
      return { ...state, step: 'select' };

    case 'COMPLETE_REQUEST':
      return {
        ...state,
        step: 'done',
        createdRequestId: action.requestId,
        replayedFromIdempotency: action.replayed,
      };

    case 'RESET_WIZARD':
      return createInitialWizardState(action.initialResourceId ?? '');
  }
}

export interface DerivedBookingPreview {
  parsedQuantity: number | null;
  unitPriceMinor: number | null;
  maxAvailable: number | null;
  estimatedTotalMinor: number;
  resourceError?: string;
  quantityError?: string;
  customerCodeError?: string;
  canConfirm: boolean;
}

const CUSTOMER_CODE_PATTERN = /^[A-Za-z0-9_-]{2,40}$/;

export function deriveBookingPreview(
  selectedResource: Resource | undefined,
  state: Pick<RequestWizardState, 'resourceId' | 'quantityInput' | 'customerCode'>,
): DerivedBookingPreview {
  let resourceError: string | undefined;
  if (!state.resourceId) {
    resourceError = 'Оберіть активний товар зі списку.';
  } else if (!selectedResource) {
    resourceError = 'Обраний товар не знайдено в каталозі.';
  } else if (!selectedResource.isActive) {
    resourceError = 'Обраний товар архівовано — оформлення заявки неможливе.';
  } else if (selectedResource.available <= 0) {
    resourceError = 'Цього товару немає в наявності (0 одиниць).';
  }

  let parsedQuantity: number | null = null;
  let quantityError: string | undefined;
  const trimmedQty = state.quantityInput.trim();

  if (!/^[1-9]\d*$/.test(trimmedQty)) {
    quantityError = 'Кількість має бути цілим додатним числом (від 1 одиниці товару).';
  } else {
    const num = Number(trimmedQty);
    if (!Number.isSafeInteger(num) || num < 1 || num > VARIANT_CONFIG.limits.maxQuantity) {
      quantityError = `Кількість має бути в межах 1..${VARIANT_CONFIG.limits.maxQuantity}.`;
    } else {
      parsedQuantity = num;
      if (selectedResource && num > selectedResource.available) {
        quantityError = `Недостатньо вільних одиниць: обрано ${num} од., а доступно лише ${selectedResource.available} од.`;
      }
    }
  }

  let customerCodeError: string | undefined;
  if (!CUSTOMER_CODE_PATTERN.test(state.customerCode.trim())) {
    customerCodeError =
      'Код клієнта має містити від 2 до 40 латинських літер, цифр, дефісів або підкреслень (наприклад, DEMO-001).';
  }

  const unitPriceMinor = selectedResource ? selectedResource.priceMinor : null;
  const maxAvailable = selectedResource ? selectedResource.available : null;
  const estimatedTotalMinor =
    unitPriceMinor !== null && parsedQuantity !== null
      ? calculateEstimatedTotalMinor(unitPriceMinor, parsedQuantity)
      : 0;

  const canConfirm = Boolean(
    !resourceError && !quantityError && !customerCodeError && selectedResource && parsedQuantity,
  );

  return {
    parsedQuantity,
    unitPriceMinor,
    maxAvailable,
    estimatedTotalMinor,
    resourceError,
    quantityError,
    customerCodeError,
    canConfirm,
  };
}
