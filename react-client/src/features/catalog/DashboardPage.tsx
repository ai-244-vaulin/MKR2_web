import { useMemo } from 'react';
import { Link } from 'react-router';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import {
  clearShortlist,
  removeFromShortlist,
  selectShortlistIds,
  toggleShortlist,
} from '../shortlist/shortlistSlice';
import {
  useGetCategoriesQuery,
  useGetRequestsQuery,
  useGetResourcesQuery,
  useGetSummaryQuery,
} from '../../shared/api/shopApi';
import type { Resource } from '../../shared/types/domain';
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle';
import { formatMinorToUah } from '../../shared/utils/money';
import { formatUtcTimestamp } from '../../shared/utils/date';
import { extractNormalizedApiError } from '../../shared/utils/errors';
import { ResourceCard } from '../../shared/ui/ResourceCard';
import { StatusPanel } from '../../shared/ui/StatusPanel';

export function DashboardPage() {
  useDocumentTitle('Огляд магазину');

  const dispatch = useAppDispatch();
  const shortlistIds = useAppSelector(selectShortlistIds);

  const {
    data: summary,
    isLoading: isSummaryLoading,
    error: summaryError,
    refetch: refetchSummary,
  } = useGetSummaryQuery();

  const { data: categoriesData } = useGetCategoriesQuery();
  const { data: allResourcesData, isLoading: isResourcesLoading } = useGetResourcesQuery({
    page: 1,
    pageSize: 100,
    includeInactive: true,
  });

  const {
    data: recentRequestsData,
    isLoading: isRequestsLoading,
    error: requestsError,
    refetch: refetchRequests,
  } = useGetRequestsQuery({ page: 1, pageSize: 5, sort: 'createdDesc' });

  const categoryMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const cat of categoriesData?.items ?? []) {
      map.set(cat.id, cat.name);
    }
    return map;
  }, [categoriesData]);

  const resourceMap = useMemo(() => {
    return new Map((allResourcesData?.items ?? []).map((item) => [item.id, item]));
  }, [allResourcesData]);

  const resolvedShortlist = useMemo(() => {
    const found: Resource[] = [];
    const missingIds: string[] = [];
    for (const id of shortlistIds) {
      const resource = resourceMap.get(id);
      if (resource) {
        found.push(resource);
      } else if (allResourcesData) {
        missingIds.push(id);
      }
    }
    return { found, missingIds };
  }, [shortlistIds, resourceMap, allResourcesData]);

  const renderSummarySection = () => {
    if (isSummaryLoading) {
      return (
        <StatusPanel
          variant="loading"
          title="Завантаження зведеної статистики..."
          description="Отримуємо показники складу та заявок."
        />
      );
    }
    if (summaryError) {
      const err = extractNormalizedApiError(summaryError);
      return (
        <StatusPanel
          variant="error"
          title="Не вдалося завантажити зведення магазину"
          description={err.message}
          code={err.code}
          onRetry={refetchSummary}
        />
      );
    }
    if (!summary) {
      return null;
    }

    return (
      <section aria-label="Зведені показники магазину" className="grid-stats">
        <div className="stat-box">
          <span className="stat-label">Усього товарів у каталозі</span>
          <strong className="stat-val">{summary.resourceCount}</strong>
        </div>
        <div className="stat-box">
          <span className="stat-label">Активних товарів</span>
          <strong className="stat-val">{summary.activeResourceCount}</strong>
        </div>
        <div className="stat-box">
          <span className="stat-label">Вільний залишок (одиниць товару)</span>
          <strong className="stat-val">{summary.availableUnits} од.</strong>
        </div>
        <div className="stat-box">
          <span className="stat-label">Активних заявок</span>
          <strong className="stat-val">{summary.activeRequestCount}</strong>
        </div>
        <div className="stat-box">
          <span className="stat-label">Скасованих заявок</span>
          <strong className="stat-val">{summary.cancelledRequestCount}</strong>
        </div>
        <div className="stat-box">
          <span className="stat-label">Зарезервовано одиниць товару</span>
          <strong className="stat-val">{summary.reservedUnits} од.</strong>
        </div>
        <div className="stat-box">
          <span className="stat-label">Сума активних заявок</span>
          <strong className="stat-val">{formatMinorToUah(summary.activeAmountMinor)}</strong>
        </div>
      </section>
    );
  };

  const renderShortlistBody = () => {
    if (shortlistIds.length === 0) {
      return (
        <StatusPanel
          variant="empty"
          title="Добірка обраних товарів порожня"
          description="Додавайте товари кнопкою «В обране» в каталозі або на сторінці товару."
          actions={
            <Link to="/catalog" className="btn">
              Відкрити каталог товарів
            </Link>
          }
        />
      );
    }
    if (isResourcesLoading && !allResourcesData) {
      return <StatusPanel variant="loading" title="Завантаження обраних товарів..." />;
    }

    return (
      <>
        {resolvedShortlist.missingIds.length > 0 ? (
          <div role="status" className="alert alert-warn row-between">
            <span>
              Деякі збережені ID ({resolvedShortlist.missingIds.join(', ')}) відсутні в каталозі
              після скидання демо-даних.
            </span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                for (const missingId of resolvedShortlist.missingIds) {
                  dispatch(removeFromShortlist(missingId));
                }
              }}
            >
              Прибрати відсутні ID
            </button>
          </div>
        ) : null}

        <div className="grid-cards">
          {resolvedShortlist.found.map((resource) => (
            <ResourceCard
              key={resource.id}
              resource={resource}
              categoryName={categoryMap.get(resource.categoryId) ?? resource.categoryId}
              isShortlisted={true}
              onToggleShortlist={(id) => dispatch(toggleShortlist(id))}
            />
          ))}
        </div>
      </>
    );
  };

  const renderRecentRequests = () => {
    if (isRequestsLoading) {
      return <StatusPanel variant="loading" title="Завантаження останніх заявок..." />;
    }
    if (requestsError) {
      return (
        <StatusPanel
          variant="error"
          title="Не вдалося отримати список заявок"
          description={extractNormalizedApiError(requestsError).message}
          onRetry={refetchRequests}
        />
      );
    }
    if (!recentRequestsData || recentRequestsData.items.length === 0) {
      return (
        <StatusPanel
          variant="empty"
          title="Заявок ще немає"
          description="Створіть першу заявку через форму бронювання товару."
        />
      );
    }

    return (
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>ID заявки</th>
              <th>Товар</th>
              <th>Кількість</th>
              <th>Сума</th>
              <th>Код клієнта</th>
              <th>Статус</th>
              <th>Створено</th>
            </tr>
          </thead>
          <tbody>
            {recentRequestsData.items.map((reqItem) => {
              const product = resourceMap.get(reqItem.resourceId);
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
                  <td>{formatMinorToUah(reqItem.totalMinor)}</td>
                  <td className="mono">{reqItem.customerCode}</td>
                  <td>
                    <span className={badgeClass}>
                      {reqItem.status === 'Active' ? 'Активна' : 'Скасована'}
                    </span>
                  </td>
                  <td>{formatUtcTimestamp(reqItem.createdAt)}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Огляд онлайн-магазину</h1>
          <p className="muted">
            Зведена статистика каталогу товарів, активних заявок і збереженої добірки.
          </p>
        </div>
        <div className="row">
          <Link to="/catalog" className="btn">
            Перейти до каталогу
          </Link>
          <Link to="/requests/new" className="btn btn-primary">
            Оформити заявку на товар
          </Link>
        </div>
      </div>

      {renderSummarySection()}

      <section className="card" aria-labelledby="variant-query-heading">
        <h2 id="variant-query-heading">Предметний запит Варіанта 02</h2>
        <p className="muted mb-2">
          Товари вибраної категорії в діапазоні цін із залишком не менше N одиниць товару; за
          зростанням ціни.
        </p>
        <div className="row">
          <Link
            to="/catalog?categoryId=cat-01&minPriceUah=50&maxPriceUah=500&minAvailable=2&sort=priceAsc"
            className="btn btn-primary"
          >
            Побут: 50–500 грн, залишок від 2 од. (за зростанням ціни)
          </Link>
          <Link
            to="/catalog?categoryId=cat-02&minPriceUah=100&maxPriceUah=700&minAvailable=5&sort=priceAsc"
            className="btn"
          >
            Навчання: 100–700 грн, залишок від 5 од.
          </Link>
          <Link
            to="/catalog?categoryId=cat-03&minPriceUah=0&maxPriceUah=900&minAvailable=3&sort=priceAsc"
            className="btn"
          >
            Дозвілля: до 900 грн, залишок від 3 од.
          </Link>
        </div>
      </section>

      <section id="shortlist-section" className="card" aria-labelledby="shortlist-heading">
        <div className="row-between mb-2">
          <h2 id="shortlist-heading">Добірка обраних товарів ({shortlistIds.length})</h2>
          {shortlistIds.length > 0 ? (
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => dispatch(clearShortlist())}
            >
              Очистити добірку
            </button>
          ) : null}
        </div>

        {renderShortlistBody()}
      </section>

      <section className="card" aria-labelledby="recent-requests-heading">
        <div className="row-between mb-2">
          <h2 id="recent-requests-heading">Останні заявки на один товар</h2>
          <Link to="/requests" className="btn btn-sm">
            Усі заявки
          </Link>
        </div>

        {renderRecentRequests()}
      </section>
    </div>
  );
}
