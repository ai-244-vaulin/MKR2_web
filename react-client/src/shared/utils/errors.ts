import type { ApiErrorPayload } from '../types/domain';

export interface NormalizedApiError {
  status: number | null;
  code: string;
  message: string;
  fields: Record<string, string>;
  isNetworkError: boolean;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function isApiErrorPayload(value: unknown): value is ApiErrorPayload {
  if (!isRecord(value) || !isRecord(value.error)) {
    return false;
  }
  return typeof value.error.code === 'string' && typeof value.error.message === 'string';
}

export function extractNormalizedApiError(error: unknown): NormalizedApiError {
  if (!isRecord(error)) {
    return {
      status: null,
      code: 'UNKNOWN_ERROR',
      message: 'Сталася непередбачена помилка під час звернення до сервера.',
      fields: {},
      isNetworkError: false,
    };
  }

  const rawStatus = error.status;
  if (rawStatus === 'FETCH_ERROR' || rawStatus === 'TIMEOUT_ERROR') {
    return {
      status: null,
      code: String(rawStatus),
      message: 'Не вдалося з’єднатися з локальним API (перевірте, чи запущено сервер на 127.0.0.1:4000).',
      fields: {},
      isNetworkError: true,
    };
  }

  const numericStatus = typeof rawStatus === 'number' ? rawStatus : null;
  const data = error.data;

  if (isApiErrorPayload(data)) {
    const rawFields = data.error.fields;
    const cleanFields: Record<string, string> = {};
    if (isRecord(rawFields)) {
      for (const [key, val] of Object.entries(rawFields)) {
        if (typeof val === 'string') {
          cleanFields[key] = val;
        }
      }
    }
    return {
      status: numericStatus,
      code: data.error.code,
      message: data.error.message,
      fields: cleanFields,
      isNetworkError: numericStatus !== null && numericStatus >= 500,
    };
  }

  if (typeof error.message === 'string' && error.message.trim().length > 0) {
    return {
      status: numericStatus,
      code: 'CLIENT_ERROR',
      message: error.message,
      fields: {},
      isNetworkError: numericStatus !== null && numericStatus >= 500,
    };
  }

  return {
    status: numericStatus,
    code: numericStatus === 500 ? 'SERVER_ERROR' : 'HTTP_ERROR',
    message:
      numericStatus === 500
        ? 'Сервер повернув помилку 500. Спробуйте повторити запит.'
        : 'Не вдалося виконати запит до API.',
    fields: {},
    isNetworkError: numericStatus !== null && numericStatus >= 500,
  };
}
