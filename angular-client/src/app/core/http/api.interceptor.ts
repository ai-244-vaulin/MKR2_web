import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { ApiErrorEnvelope, NormalizedApiError } from '../models/shop.models';
import { DemoRoleService } from '../services/demo-role.service';

export function isNormalizedApiError(value: unknown): value is NormalizedApiError {
  if (!value || typeof value !== 'object') {
    return false;
  }
  const candidate = value as Partial<NormalizedApiError>;
  return (
    typeof candidate.status === 'number' &&
    typeof candidate.code === 'string' &&
    typeof candidate.message === 'string' &&
    typeof candidate.fields === 'object' &&
    candidate.fields !== null
  );
}

export function normalizeHttpError(err: unknown): NormalizedApiError {
  if (isNormalizedApiError(err)) {
    return err;
  }

  if (err instanceof HttpErrorResponse) {
    const isNetworkError = err.status === 0;
    let envelope: ApiErrorEnvelope | null = null;
    if (err.error && typeof err.error === 'object') {
      envelope = err.error as ApiErrorEnvelope;
    }
    const apiError = envelope?.error;

    const fields: Record<string, string> = {};
    if (apiError?.fields && typeof apiError.fields === 'object') {
      for (const [key, val] of Object.entries(apiError.fields)) {
        if (typeof val === 'string') {
          fields[key] = val;
        }
      }
    }

    let code = `HTTP_${err.status}`;
    if (typeof apiError?.code === 'string' && apiError.code.length > 0) {
      code = apiError.code;
    } else if (isNetworkError) {
      code = 'NETWORK_ERROR';
    }

    let message = fallbackStatusMessage(err.status);
    if (typeof apiError?.message === 'string' && apiError.message.length > 0) {
      message = apiError.message;
    }

    return {
      status: err.status,
      code,
      message,
      fields,
      isNetworkError,
    };
  }

  return {
    status: -1,
    code: 'UNKNOWN_CLIENT_ERROR',
    message: err instanceof Error ? err.message : 'Непередбачена помилка клієнта.',
    fields: {},
    isNetworkError: false,
  };
}

function fallbackStatusMessage(status: number): string {
  switch (status) {
    case 0:
      return 'Не вдалося з’єднатися з локальним API (127.0.0.1:4000). Перевірте, чи запущено сервер.';
    case 400:
      return 'Некоректні параметри або поля запиту (400).';
    case 403:
      return 'Потрібна демонстраційна роль «Редактор (X-Demo-Role: editor)» (403).';
    case 404:
      return 'Запис або маршрут не знайдено (404).';
    case 409:
      return 'Операцію відхилено через бізнес-конфлікт стану (409).';
    case 500:
      return 'Внутрішня або демонстраційна помилка сервера (500).';
    default:
      return `Помилка HTTP (${status}).`;
  }
}

export const apiInterceptor: HttpInterceptorFn = (req, next) => {
  const demoRole = inject(DemoRoleService);
  const outgoing = demoRole.isEditor()
    ? req.clone({ setHeaders: { 'X-Demo-Role': 'editor' } })
    : req;

  return next(outgoing).pipe(
    catchError((err: unknown) => {
      // Перекидаємо нормалізовану помилку далі через throwError, не підміняючи її на 200 OK
      return throwError(() => normalizeHttpError(err));
    })
  );
};
