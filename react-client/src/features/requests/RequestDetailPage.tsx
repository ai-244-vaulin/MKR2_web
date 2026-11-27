import { useState } from 'react';
import { Link, useParams } from 'react-router';
import {
  useCancelRequestMutation,
  useGetRequestByIdQuery,
  useGetResourceByIdQuery,
} from '../../shared/api/shopApi';
import { VARIANT_CONFIG } from '../../shared/config/apiConfig';
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle';
import { formatMinorToUah } from '../../shared/utils/money';
import { formatUtcTimestamp } from '../../shared/utils/date';
import { extractNormalizedApiError } from '../../shared/utils/errors';
import { StatusPanel } from '../../shared/ui/StatusPanel';

export function RequestDetailPage() {
  const { id = '' } = useParams<{ id: string }>();

  const {
    data: requestItem,
    isLoading,
    error,
    refetch,
  } = useGetRequestByIdQuery(id, { skip: !id });

  const { data: relatedResource } = useGetResourceByIdQuery(requestItem?.resourceId ?? '', {
    skip: !requestItem?.resourceId,
  });

  const [cancelRequest, { isLoading: isCancelling }] = useCancelRequestMutation();
  const [feedback, setFeedback] = useState<{ isError: boolean; text: string } | null>(null);

  useDocumentTitle(requestItem ? `Заявка ${requestItem.id}` : 'Деталі заявки');

  if (isLoading) {
    return (
      <StatusPanel
        variant="loading"
        title="Завантаження деталей заявки..."
        description={`Отримуємо запис ${id}.`}
      />
    );
  }

  if (error) {
    const normalized = extractNormalizedApiError(error);
    if (
      normalized.status === 404 ||
      normalized.code === 'INVALID_ID' ||
      normalized.code === 'NOT_FOUND'
    ) {
      return (
        <StatusPanel
          variant="warning"
          title="Заявку не знайдено"
          description={`Заявки «${id}» не існує або формат ID некоректний (${normalized.message}).`}
          code={normalized.code}
          actions={
            <Link to="/requests" className="btn btn-primary">
              Повернутися до списку заявок
            </Link>
          }
        />
      );
    }

    return (
      <StatusPanel
        variant="error"
        title="Помилка читання заявки"
        description={normalized.message}
        code={normalized.code}
        onRetry={() => refetch()}
      />
    );
  }

  if (!requestItem) {
    return null;
  }

  const handleCancel = async () => {
    setFeedback(null);
    try {
      const updated = await cancelRequest(requestItem.id).unwrap();
      setFeedback({
        isError: false,
        text: `Заявку ${updated.id} скасовано. ${updated.quantity} од. товару повернено до вільного залишку.`,
      });
    } catch (err) {
      const normalized = extractNormalizedApiError(err);
      setFeedback({
        isError: true,
        text: normalized.message,
      });
    }
  };

  const renderPriceComparisonNote = () => {
    if (!relatedResource) {
      return null;
    }
    if (relatedResource.priceMinor !== requestItem.unitPriceMinor) {
      return (
        <span>
          {' '}
          Поточна ціна цього товару в каталозі вже становить{' '}
          <strong>{formatMinorToUah(relatedResource.priceMinor)}</strong>, але сума цієї заявки
          залишається незмінною.
        </span>
      );
    }
    return (
      <span>
        {' '}
        Поточна ціна товару в каталозі збігається ({formatMinorToUah(relatedResource.priceMinor)}),
        залишок зараз: <strong>{relatedResource.available} од.</strong>
      </span>
    );
  };

  return (
    <div>
      <div className="mb-2">
        <Link to="/requests">До списку всіх заявок</Link>
      </div>

      <article className="card">
        <div className="page-head">
          <div>
            <div className="row mb-2">
              <span className="badge badge-code mono">{requestItem.id}</span>
              <span
                className={
                  requestItem.status === 'Active' ? 'badge badge-ok' : 'badge badge-danger'
                }
              >
                {requestItem.status === 'Active' ? 'Активна заявка' : 'Скасована заявка'}
              </span>
            </div>
            <h1>Заявка на один товар {requestItem.id}</h1>
          </div>

          {requestItem.status === 'Active' ? (
            <button
              type="button"
              className="btn btn-danger"
              disabled={isCancelling}
              onClick={handleCancel}
            >
              {isCancelling ? 'Скасування...' : 'Скасувати заявку'}
            </button>
          ) : null}
        </div>

        {feedback ? (
          <StatusPanel
            variant={feedback.isError ? 'error' : 'info'}
            title={feedback.isError ? 'Помилка скасування' : 'Операцію виконано'}
            description={feedback.text}
          />
        ) : null}

        <dl className="kv-grid">
          <div className="kv-item">
            <dt>Товар</dt>
            <dd>
              <Link to={`/resources/${requestItem.resourceId}`}>
                {relatedResource ? relatedResource.title : requestItem.resourceId}
              </Link>
            </dd>
          </div>

          <div className="kv-item">
            <dt>Кількість ({VARIANT_CONFIG.unitLabel})</dt>
            <dd>{requestItem.quantity} од.</dd>
          </div>

          <div className="kv-item">
            <dt>Зафіксована ціна одиниці</dt>
            <dd>{formatMinorToUah(requestItem.unitPriceMinor)}</dd>
          </div>

          <div className="kv-item">
            <dt>Загальна сума заявки</dt>
            <dd>{formatMinorToUah(requestItem.totalMinor)}</dd>
          </div>

          <div className="kv-item">
            <dt>Навчальний код клієнта</dt>
            <dd className="mono">{requestItem.customerCode}</dd>
          </div>

          <div className="kv-item">
            <dt>Дата і час створення</dt>
            <dd>{formatUtcTimestamp(requestItem.createdAt)}</dd>
          </div>
        </dl>

        <div className="kv-item mt-2">
          <strong>Історичний знімок ціни:</strong> Ціна{' '}
          <strong>{formatMinorToUah(requestItem.unitPriceMinor)}</strong> зафіксована при створенні
          заявки.
          {renderPriceComparisonNote()}
        </div>
      </article>
    </div>
  );
}
