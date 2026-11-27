import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import {
  useCancelRequestMutation,
  useGetRequestsQuery,
  useGetResourcesQuery,
} from '../../shared/api/shopApi';
import type {
  RequestStatus,
  RequestsQueryParams,
  RequestsSort,
} from '../../shared/types/domain';
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle';
import { formatMinorToUah } from '../../shared/utils/money';
import { formatUtcTimestamp } from '../../shared/utils/date';
import { extractNormalizedApiError } from '../../shared/utils/errors';
import { FieldError } from '../../shared/ui/FieldError';
import { StatusPanel } from '../../shared/ui/StatusPanel';

function parseStatus(raw: string | null): '' | RequestStatus {
  if (raw === 'Active' || raw === 'Cancelled') return raw;
  return '';
}

function parseSort(raw: string | null): RequestsSort {
  return raw === 'createdAsc' ? 'createdAsc' : 'createdDesc';
}

function parsePage(raw: string | null): number {
  if (!raw || !/^[1-9]\d*$/.test(raw)) return 1;
  const n = Number(raw);
  return Number.isSafeInteger(n) && n >= 1 ? n : 1;
}

const CUSTOMER_FILTER_PATTERN = /^[A-Za-z0-9_-]{2,40}$/;

export function RequestsPage() {
  useDocumentTitle('Заявки на товари');

  const [searchParams, setSearchParams] = useSearchParams();
  const statusFilter = parseStatus(searchParams.get('status'));
  const resourceIdFilter = searchParams.get('resourceId') ?? '';
  const customerCodeFilter = searchParams.get('customerCode') ?? '';
  const sort = parseSort(searchParams.get('sort'));
  const page = parsePage(searchParams.get('page'));
  const pageSize = 10;

  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ isError: boolean; text: string } | null>(null);

  const [cancelRequest] = useCancelRequestMutation();
  const { data: resourcesData } = useGetResourcesQuery({
    page: 1,
    pageSize: 100,
    includeInactive: true,
  });

  const resourceMap = useMemo(
    () => new Map((resourcesData?.items ?? []).map((item) => [item.id, item])),
    [resourcesData],
  );

  const trimmedCustomer = customerCodeFilter.trim();
  const customerError =
    trimmedCustomer.length > 0 && !CUSTOMER_FILTER_PATTERN.test(trimmedCustomer)
      ? 'Код клієнта має містити 2..40 символів (A-Z, 0-9, -, _).'
      : undefined;

  const queryArgs = useMemo<RequestsQueryParams>(
    () => ({
      status: statusFilter || undefined,
      resourceId: resourceIdFilter || undefined,
      customerCode: !customerError && trimmedCustomer ? trimmedCustomer : undefined,
      sort,
      page,
      pageSize,
    }),
    [statusFilter, resourceIdFilter, customerError, trimmedCustomer, sort, page],
  );

  const {
    currentData: requestsData,
    isFetching,
    error,
    refetch,
  } = useGetRequestsQuery(queryArgs, {
    skip: Boolean(customerError),
  });

  const updateParams = (updates: Record<string, string | null>, resetPage = true) => {
    const next = new URLSearchParams(searchParams);
    for (const [k, v] of Object.entries(updates)) {
      if (!v) {
        next.delete(k);
      } else {
        next.set(k, v);
      }
    }
    if (resetPage) {
      next.delete('page');
    }
    setSearchParams(next);
  };

  const handleCancel = async (requestId: string) => {
    setCancellingId(requestId);
    setFeedback(null);
    try {
      const updated = await cancelRequest(requestId).unwrap();
      setFeedback({
        isError: false,
        text: `Заявку ${updated.id} скасовано. На склад повернено ${updated.quantity} од.`,
      });
    } catch (err) {
      const normalized = extractNormalizedApiError(err);
      setFeedback({
        isError: true,
        text: `Помилка скасування ${requestId} (${normalized.code}): ${normalized.message}`,
      });
    } finally {
      setCancellingId(null);
    }
  };

  const totalPages = Math.max(1, Math.ceil((requestsData?.total ?? 0) / pageSize));

  const renderContent = () => {
    if (customerError) {
      return (
        <StatusPanel
          variant="warning"
          title="Скоригуйте код клієнта у фільтрі"
          description={customerError}
        />
      );
    }
    if (error) {
      const normalized = extractNormalizedApiError(error);
      return (
        <StatusPanel
          variant="error"
          title="Помилка отримання списку заявок"
          description={normalized.message}
          code={normalized.code}
          onRetry={() => refetch()}
        />
      );
    }
    if (isFetching && !requestsData) {
      return <StatusPanel variant="loading" title="Завантаження заявок..." />;
    }
    if (!requestsData || requestsData.items.length === 0) {
      return (
        <StatusPanel
          variant="empty"
          title="Заявок не знайдено"
          description="Спробуйте скинути фільтри або створити нову заявку."
          actions={
            <Link to="/requests/new" className="btn btn-primary">
              Створити заявку
            </Link>
          }
        />
      );
    }

    return (
      <section className="card">
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>ID заявки</th>
                <th>Товар</th>
                <th>Кількість</th>
                <th>Ціна од. (фікс.)</th>
                <th>Сума</th>
                <th>Код клієнта</th>
                <th>Статус</th>
                <th>Створено</th>
                <th>Дії</th>
              </tr>
            </thead>
            <tbody>
              {requestsData.items.map((reqItem) => {
                const product = resourceMap.get(reqItem.resourceId);
                const isCancellingThis = cancellingId === reqItem.id;
                const badgeClass =
                  reqItem.status === 'Active' ? 'badge badge-ok' : 'badge badge-danger';

                return (
                  <tr key={reqItem.id}>
                    <td className="mono">
                      <Link to={`/requests/${reqItem.id}`}>{reqItem.id}</Link>
                    </td>
                    <td>
                      <Link to={`/resources/${reqItem.resourceId}`}>
                        {product ? product.title : reqItem.resourceId}
                      </Link>
                    </td>
                    <td>{reqItem.quantity} од.</td>
                    <td>{formatMinorToUah(reqItem.unitPriceMinor)}</td>
                    <td>
                      <strong>{formatMinorToUah(reqItem.totalMinor)}</strong>
                    </td>
                    <td className="mono">{reqItem.customerCode}</td>
                    <td>
                      <span className={badgeClass}>
                        {reqItem.status === 'Active' ? 'Активна' : 'Скасована'}
                      </span>
                    </td>
                    <td>{formatUtcTimestamp(reqItem.createdAt)}</td>
                    <td>
                      <div className="row">
                        <Link to={`/requests/${reqItem.id}`} className="btn btn-sm">
                          Деталі
                        </Link>
                        {reqItem.status === 'Active' ? (
                          <button
                            type="button"
                            className="btn btn-danger btn-sm"
                            disabled={isCancellingThis}
                            onClick={() => handleCancel(reqItem.id)}
                          >
                            {isCancellingThis ? 'Скасування...' : 'Скасувати заявку'}
                          </button>
                        ) : (
                          <span className="hint">Скасовано</span>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <nav className="pager" aria-label="Пагінація заявок">
          <button
            type="button"
            className="btn"
            disabled={page <= 1}
            onClick={() => updateParams({ page: page - 1 <= 1 ? null : String(page - 1) }, false)}
          >
            Попередня
          </button>
          <span>
            Сторінка <strong>{page}</strong> із <strong>{totalPages}</strong> (усього:{' '}
            {requestsData.total})
          </span>
          <button
            type="button"
            className="btn"
            disabled={page >= totalPages}
            onClick={() => updateParams({ page: String(page + 1) }, false)}
          >
            Наступна
          </button>
        </nav>
      </section>
    );
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Заявки на один товар</h1>
          <p className="muted">
            Перегляд історії заявок, зафіксованих цін на момент покупки та скасування резервів.
          </p>
        </div>
        <Link to="/requests/new" className="btn btn-primary">
          Оформити нову заявку
        </Link>
      </div>

      <section className="card" aria-label="Фільтри списку заявок">
        <div className="filters">
          <div className="field">
            <label htmlFor="req-status-filter">Статус заявки</label>
            <select
              id="req-status-filter"
              value={statusFilter}
              onChange={(e) => updateParams({ status: e.target.value || null })}
            >
              <option value="">Усі статуси</option>
              <option value="Active">Активні</option>
              <option value="Cancelled">Скасовані</option>
            </select>
          </div>

          <div className="field">
            <label htmlFor="req-resource-filter">Товар</label>
            <select
              id="req-resource-filter"
              value={resourceIdFilter}
              onChange={(e) => updateParams({ resourceId: e.target.value || null })}
            >
              <option value="">Усі товари</option>
              {(resourcesData?.items ?? []).map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title} ({item.id})
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="req-customer-filter">Код клієнта (точний збіг)</label>
            <input
              id="req-customer-filter"
              type="text"
              maxLength={40}
              placeholder="DEMO-001"
              value={customerCodeFilter}
              aria-invalid={Boolean(customerError)}
              aria-describedby={customerError ? 'err-req-customer' : undefined}
              onChange={(e) => updateParams({ customerCode: e.target.value || null })}
            />
            <FieldError id="err-req-customer" message={customerError} />
          </div>

          <div className="field">
            <label htmlFor="req-sort-filter">Сортування за часом</label>
            <select
              id="req-sort-filter"
              value={sort}
              onChange={(e) =>
                updateParams({
                  sort: e.target.value === 'createdDesc' ? null : e.target.value,
                })
              }
            >
              <option value="createdDesc">Спочатку найновіші</option>
              <option value="createdAsc">Спочатку найстаріші</option>
            </select>
          </div>
        </div>

        <div className="row mt-2">
          <button type="button" className="btn btn-sm" onClick={() => setSearchParams({})}>
            Скинути фільтри заявок
          </button>
        </div>
      </section>

      {feedback ? (
        <StatusPanel
          variant={feedback.isError ? 'error' : 'info'}
          title={feedback.isError ? 'Не вдалося скасувати заявку' : 'Статус заявки оновлено'}
          description={feedback.text}
        />
      ) : null}

      {renderContent()}
    </div>
  );
}
