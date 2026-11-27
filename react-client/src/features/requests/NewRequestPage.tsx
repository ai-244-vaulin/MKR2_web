import { useMemo, useReducer, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  useCreateRequestMutation,
  useGetCategoriesQuery,
  useGetRequestByIdQuery,
  useGetResourcesQuery,
} from '../../shared/api/shopApi';
import { VARIANT_CONFIG } from '../../shared/config/apiConfig';
import type { Resource } from '../../shared/types/domain';
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle';
import { formatMinorToUah } from '../../shared/utils/money';
import { formatUtcTimestamp } from '../../shared/utils/date';
import { extractNormalizedApiError } from '../../shared/utils/errors';
import { FieldError } from '../../shared/ui/FieldError';
import { StatusPanel } from '../../shared/ui/StatusPanel';
import {
  createInitialWizardState,
  deriveBookingPreview,
  requestWizardReducer,
  type WizardStep,
} from './requestWizardReducer';

function formatOptionStock(item: Resource): string {
  if (!item.isActive) return ' [АРХІВОВАНИЙ]';
  if (item.available === 0) return ' [Немає в наявності]';
  return ` [Залишок: ${item.available} од.]`;
}

function stepClass(current: WizardStep, target: WizardStep, order: number): string {
  const rank: Record<WizardStep, number> = { select: 1, confirm: 2, done: 3 };
  if (current === target) return 'step step-active';
  if (rank[current] > order) return 'step step-done';
  return 'step';
}

export function NewRequestPage() {
  useDocumentTitle('Нова заявка на товар');

  const [searchParams] = useSearchParams();
  const preselectedResourceId = searchParams.get('resourceId') ?? '';

  const [state, dispatch] = useReducer(
    requestWizardReducer,
    preselectedResourceId,
    createInitialWizardState,
  );

  const [showStep1Errors, setShowStep1Errors] = useState(false);
  const [submitError, setSubmitError] = useState<{
    code: string;
    message: string;
    isConflict: boolean;
    isNetwork: boolean;
  } | null>(null);

  const {
    data: resourcesData,
    isLoading: isResourcesLoading,
    error: resourcesError,
    refetch: refetchResources,
  } = useGetResourcesQuery({ page: 1, pageSize: 100, includeInactive: true });

  const { data: categoriesData } = useGetCategoriesQuery();
  const [createRequest, { isLoading: isSubmitting }] = useCreateRequestMutation();
  const { data: createdRequest } = useGetRequestByIdQuery(state.createdRequestId ?? '', {
    skip: !state.createdRequestId,
  });

  const allResources = resourcesData?.items ?? [];
  const selectedResource = useMemo(
    () => allResources.find((item) => item.id === state.resourceId),
    [allResources, state.resourceId],
  );

  const selectableResources = useMemo(
    () =>
      allResources.filter(
        (item) => (item.isActive && item.available > 0) || item.id === state.resourceId,
      ),
    [allResources, state.resourceId],
  );

  const categoryName = useMemo(() => {
    if (!selectedResource) return '';
    return (
      categoriesData?.items.find((c) => c.id === selectedResource.categoryId)?.name ??
      selectedResource.categoryId
    );
  }, [categoriesData, selectedResource]);

  const preview = useMemo(
    () => deriveBookingPreview(selectedResource, state),
    [selectedResource, state],
  );

  const handleProceedToConfirm = (e: React.FormEvent) => {
    e.preventDefault();
    setShowStep1Errors(true);
    setSubmitError(null);
    if (preview.canConfirm) {
      dispatch({ type: 'PROCEED_TO_CONFIRM' });
    }
  };

  const handleConfirmBooking = async () => {
    if (!preview.canConfirm || !selectedResource || preview.parsedQuantity === null || isSubmitting) {
      return;
    }
    setSubmitError(null);
    try {
      const result = await createRequest({
        resourceId: selectedResource.id,
        quantity: preview.parsedQuantity,
        customerCode: state.customerCode.trim(),
        idempotencyKey: state.attemptKey,
      }).unwrap();

      dispatch({
        type: 'COMPLETE_REQUEST',
        requestId: result.request.id,
        replayed: result.replayed,
      });
    } catch (err) {
      const normalized = extractNormalizedApiError(err);
      if (
        normalized.code === 'INSUFFICIENT_AVAILABILITY' ||
        normalized.code === 'RESOURCE_ARCHIVED'
      ) {
        void refetchResources();
      }
      const message = normalized.fields.quantity
        ? `${normalized.message} (${normalized.fields.quantity})`
        : normalized.message;

      setSubmitError({
        code: normalized.code,
        message,
        isConflict: normalized.status === 409,
        isNetwork: normalized.isNetworkError,
      });
    }
  };

  if (isResourcesLoading && !resourcesData) {
    return (
      <StatusPanel
        variant="loading"
        title="Підготовка форми оформлення заявки..."
        description="Завантажуємо перелік товарів і залишки."
      />
    );
  }

  if (resourcesError) {
    const normalized = extractNormalizedApiError(resourcesError);
    return (
      <StatusPanel
        variant="error"
        title="Не вдалося завантажити товари"
        description={normalized.message}
        code={normalized.code}
        onRetry={() => refetchResources()}
      />
    );
  }

  const showQtyError =
    Boolean(preview.quantityError) &&
    (showStep1Errors || state.quantityInput !== '1' || Boolean(selectedResource));

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Оформлення заявки на один товар</h1>
          <p className="muted">
            Оберіть активний товар, вкажіть кількість одиниць товару та перевірте дані перед
            створенням заявки.
          </p>
        </div>
        <Link to="/catalog" className="btn">
          До каталогу товарів
        </Link>
      </div>

      <ol className="steps" aria-label="Етапи оформлення заявки">
        <li className={stepClass(state.step, 'select', 1)}>1. Вибір товару та кількості</li>
        <li className={stepClass(state.step, 'confirm', 2)}>2. Перевірка та підтвердження</li>
        <li className={stepClass(state.step, 'done', 3)}>3. Заявку створено</li>
      </ol>

      {state.step === 'select' ? (
        <form className="card" onSubmit={handleProceedToConfirm} noValidate>
          <h2>Крок 1. Параметри заявки</h2>

          <div className="form-grid">
            <div className="field field-full">
              <label htmlFor="wizard-resource">Товар *</label>
              <select
                id="wizard-resource"
                value={state.resourceId}
                aria-invalid={Boolean(showStep1Errors && preview.resourceError)}
                aria-describedby={
                  showStep1Errors && preview.resourceError ? 'err-wizard-resource' : undefined
                }
                onChange={(e) => {
                  setSubmitError(null);
                  dispatch({ type: 'SET_RESOURCE', resourceId: e.target.value });
                }}
              >
                <option value="">Оберіть товар із каталогу</option>
                {selectableResources.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title} ({item.details.sku}) — {formatMinorToUah(item.priceMinor)}
                    {formatOptionStock(item)}
                  </option>
                ))}
              </select>
              <FieldError
                id="err-wizard-resource"
                message={showStep1Errors || state.resourceId ? preview.resourceError : undefined}
              />
            </div>

            <div className="field">
              <label htmlFor="wizard-quantity">Кількість ({VARIANT_CONFIG.unitLabel}) *</label>
              <input
                id="wizard-quantity"
                type="number"
                min={1}
                max={selectedResource ? Math.max(1, selectedResource.available) : 10000}
                value={state.quantityInput}
                aria-invalid={showQtyError}
                aria-describedby="err-wizard-quantity"
                onChange={(e) => {
                  setSubmitError(null);
                  dispatch({ type: 'SET_QUANTITY', quantityInput: e.target.value });
                }}
              />
              {selectedResource ? (
                <p className="hint">
                  Доступно зараз: <strong>{selectedResource.available} од.</strong>
                </p>
              ) : null}
              <FieldError
                id="err-wizard-quantity"
                message={showQtyError ? preview.quantityError : undefined}
              />
            </div>

            <div className="field">
              <label htmlFor="wizard-customer-code">Навчальний код клієнта *</label>
              <input
                id="wizard-customer-code"
                type="text"
                maxLength={40}
                placeholder={VARIANT_CONFIG.defaultCustomerCode}
                value={state.customerCode}
                aria-invalid={Boolean(showStep1Errors && preview.customerCodeError)}
                aria-describedby="hint-wizard-customer err-wizard-customer"
                onChange={(e) => {
                  setSubmitError(null);
                  dispatch({ type: 'SET_CUSTOMER_CODE', customerCode: e.target.value });
                }}
              />
              <p id="hint-wizard-customer" className="hint">
                Вигаданий код 2..40 символів (A-Z, 0-9, -, _), наприклад{' '}
                <code className="mono">DEMO-001</code>. Не вводьте справжні персональні дані.
              </p>
              <FieldError
                id="err-wizard-customer"
                message={showStep1Errors ? preview.customerCodeError : undefined}
              />
            </div>
          </div>

          {selectedResource ? (
            <div data-testid="wizard-live-preview" className="kv-item row-between mt-3">
              <div>
                <div className="hint">
                  {selectedResource.details.brand} · SKU:{' '}
                  <span className="mono">{selectedResource.details.sku}</span>
                </div>
                <strong>{selectedResource.title}</strong>
              </div>
              <div>
                <div className="hint">
                  Ціна за од.: {formatMinorToUah(selectedResource.priceMinor)} · Попередня сума:
                </div>
                <strong>{formatMinorToUah(preview.estimatedTotalMinor)}</strong>
              </div>
            </div>
          ) : null}

          <div className="row mt-3">
            <button type="submit" className="btn btn-primary" disabled={!preview.canConfirm}>
              Перейти до перевірки заявки
            </button>
          </div>
        </form>
      ) : null}

      {state.step === 'confirm' ? (
        <section className="card" aria-labelledby="confirm-step-heading">
          <h2 id="confirm-step-heading">Крок 2. Перевірка даних перед створенням</h2>

          {submitError ? (
            <StatusPanel
              variant={submitError.isConflict ? 'warning' : 'error'}
              title={
                submitError.isConflict
                  ? 'Резервування відхилено сервером'
                  : 'Не вдалося виконати запит'
              }
              description={
                submitError.isNetwork
                  ? `${submitError.message} Повторне натискання передасть той самий Idempotency-Key (${state.attemptKey}) без дублювання заявки.`
                  : submitError.message
              }
              code={submitError.code}
            />
          ) : null}

          {!preview.canConfirm ? (
            <StatusPanel
              variant="warning"
              title="Параметри заявки більше не валідні"
              description={
                preview.resourceError ??
                preview.quantityError ??
                preview.customerCodeError ??
                'Поверніться назад і скоригуйте дані.'
              }
            />
          ) : null}

          {selectedResource ? (
            <dl className="kv-grid">
              <div className="kv-item">
                <dt>Товар</dt>
                <dd>{selectedResource.title}</dd>
              </div>
              <div className="kv-item">
                <dt>Категорія / Бренд</dt>
                <dd>
                  {categoryName} · {selectedResource.details.brand}
                </dd>
              </div>
              <div className="kv-item">
                <dt>Артикул (SKU)</dt>
                <dd className="mono">{selectedResource.details.sku}</dd>
              </div>
              <div className="kv-item">
                <dt>Доступний залишок</dt>
                <dd>{selectedResource.available} од.</dd>
              </div>
              <div className="kv-item">
                <dt>Кількість до резервування</dt>
                <dd>
                  {state.quantityInput} ({VARIANT_CONFIG.unitLabel})
                </dd>
              </div>
              <div className="kv-item">
                <dt>Код клієнта</dt>
                <dd className="mono">{state.customerCode.trim()}</dd>
              </div>
              <div className="kv-item">
                <dt>Ціна за одиницю</dt>
                <dd>{formatMinorToUah(selectedResource.priceMinor)}</dd>
              </div>
              <div className="kv-item">
                <dt>Орієнтовна сума</dt>
                <dd>{formatMinorToUah(preview.estimatedTotalMinor)}</dd>
              </div>
            </dl>
          ) : null}

          <p className="hint mb-2">
            Остаточні значення <code className="mono">unitPriceMinor</code> та{' '}
            <code className="mono">totalMinor</code> фіксує API під час створення заявки. Ключ
            ідемпотентності: <code className="mono">{state.attemptKey}</code>.
          </p>

          <div className="row">
            <button
              type="button"
              className="btn"
              disabled={isSubmitting}
              onClick={() => {
                setSubmitError(null);
                dispatch({ type: 'GO_BACK_TO_SELECT' });
              }}
            >
              Назад до вибору
            </button>

            <button
              type="button"
              className="btn btn-primary"
              disabled={isSubmitting || !preview.canConfirm}
              onClick={handleConfirmBooking}
            >
              {isSubmitting ? 'Створення заявки...' : 'Підтвердити заявку'}
            </button>
          </div>
        </section>
      ) : null}

      {state.step === 'done' ? (
        <section className="card" aria-labelledby="done-step-heading">
          <StatusPanel
            variant="info"
            title="Заявку успішно зареєстровано"
            description={
              state.replayedFromIdempotency
                ? 'Відповідь повернуто повторно за Idempotency-Key без нового списання залишку.'
                : 'Резерв одиниць товару зафіксовано на сервері.'
            }
            code={state.createdRequestId ?? undefined}
          />

          <h2 id="done-step-heading">Підсумок створеної заявки</h2>

          {createdRequest ? (
            <dl className="kv-grid">
              <div className="kv-item">
                <dt>Номер заявки</dt>
                <dd className="mono">{createdRequest.id}</dd>
              </div>
              <div className="kv-item">
                <dt>Статус</dt>
                <dd>{createdRequest.status === 'Active' ? 'Активна' : 'Скасована'}</dd>
              </div>
              <div className="kv-item">
                <dt>Кількість</dt>
                <dd>{createdRequest.quantity} од.</dd>
              </div>
              <div className="kv-item">
                <dt>Зафіксована ціна за од.</dt>
                <dd>{formatMinorToUah(createdRequest.unitPriceMinor)}</dd>
              </div>
              <div className="kv-item">
                <dt>Зафіксована сума</dt>
                <dd>{formatMinorToUah(createdRequest.totalMinor)}</dd>
              </div>
              <div className="kv-item">
                <dt>Час створення</dt>
                <dd>{formatUtcTimestamp(createdRequest.createdAt)}</dd>
              </div>
            </dl>
          ) : null}

          <div className="row mt-2">
            {state.createdRequestId ? (
              <Link to={`/requests/${state.createdRequestId}`} className="btn btn-primary">
                Відкрити деталі заявки
              </Link>
            ) : null}
            <Link to="/requests" className="btn">
              Перейти до списку заявок
            </Link>
            <button
              type="button"
              className="btn"
              onClick={() => {
                setShowStep1Errors(false);
                setSubmitError(null);
                dispatch({ type: 'RESET_WIZARD' });
              }}
            >
              Оформити ще одну заявку
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
