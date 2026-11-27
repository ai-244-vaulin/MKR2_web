import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { selectShortlistIds, toggleShortlist } from '../shortlist/shortlistSlice';
import { useGetCategoriesQuery, useGetResourcesQuery } from '../../shared/api/shopApi';
import type { CatalogQueryParams } from '../../shared/types/domain';
import { useDebouncedValue } from '../../shared/hooks/useDebouncedValue';
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle';
import { extractNormalizedApiError } from '../../shared/utils/errors';
import { ResourceCard } from '../../shared/ui/ResourceCard';
import { StatusPanel } from '../../shared/ui/StatusPanel';
import { CatalogFiltersPanel } from './CatalogFiltersPanel';
import { readCatalogUrlParams, validateCatalogFilters } from './catalogParams';

export function CatalogPage() {
  useDocumentTitle('Каталог товарів');

  const dispatch = useAppDispatch();
  const shortlistIds = useAppSelector(selectShortlistIds);
  const shortlistSet = useMemo(() => new Set(shortlistIds), [shortlistIds]);

  const [searchParams, setSearchParams] = useSearchParams();
  const parsed = readCatalogUrlParams(searchParams);

  const [searchInput, setSearchInput] = useState<string>(parsed.urlQ);
  const debouncedSearch = useDebouncedValue(searchInput, 250);

  const [diagDelayMs, setDiagDelayMs] = useState<number>(0);
  const [diagFail500, setDiagFail500] = useState<boolean>(false);

  useEffect(() => {
    setSearchInput(parsed.urlQ);
  }, [parsed.urlQ]);

  const updateUrlParams = (
    updates: Record<string, string | null | undefined>,
    resetPage = true,
    replace = false,
  ) => {
    const next = new URLSearchParams(searchParams);
    next.delete('minPriceMinor');
    next.delete('maxPriceMinor');

    for (const [key, val] of Object.entries(updates)) {
      if (!val) {
        next.delete(key);
      } else {
        next.set(key, val);
      }
    }

    // Скидаємо сторінку на першу при зміні фільтра або сортування
    if (resetPage) {
      next.delete('page');
    }

    setSearchParams(next, { replace });
  };

  useEffect(() => {
    const trimmedDebounced = debouncedSearch.trim();
    if (trimmedDebounced !== parsed.urlQ.trim()) {
      updateUrlParams({ q: trimmedDebounced || null }, true, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debouncedSearch]);

  const filterValidation = useMemo(
    () => validateCatalogFilters(parsed.minPriceUah, parsed.maxPriceUah, parsed.minAvailableRaw),
    [parsed.minPriceUah, parsed.maxPriceUah, parsed.minAvailableRaw],
  );

  const queryArgs = useMemo<CatalogQueryParams>(() => {
    const trimmedQ = debouncedSearch.trim();
    const trimmedDetailVal = parsed.detailValue.trim();
    const hasDetailPair = Boolean(parsed.detailField && trimmedDetailVal.length > 0);

    return {
      q: trimmedQ || undefined,
      categoryId: parsed.categoryId || undefined,
      minPriceMinor: filterValidation.minMinor,
      maxPriceMinor: filterValidation.maxMinor,
      minAvailable:
        filterValidation.minAvailNum !== undefined && filterValidation.minAvailNum > 0
          ? filterValidation.minAvailNum
          : undefined,
      field: hasDetailPair && parsed.detailField ? parsed.detailField : undefined,
      value: hasDetailPair ? trimmedDetailVal : undefined,
      includeInactive: parsed.includeInactive ? true : undefined,
      sort: parsed.sort,
      page: parsed.page,
      pageSize: parsed.pageSize,
      delayMs: diagDelayMs > 0 ? diagDelayMs : undefined,
      fail: diagFail500 ? 500 : undefined,
    };
  }, [debouncedSearch, parsed, filterValidation, diagDelayMs, diagFail500]);

  const { data: categoriesData } = useGetCategoriesQuery();

  // Читаємо currentData, щоб пізня відповідь старого запиту не перетерла результати нового queryArgs
  const {
    currentData: resourcesData,
    isFetching,
    error,
    refetch,
  } = useGetResourcesQuery(queryArgs, {
    skip: filterValidation.hasError,
  });

  const categoryMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const cat of categoriesData?.items ?? []) {
      map.set(cat.id, cat.name);
    }
    return map;
  }, [categoriesData]);

  const handleApplyVariantPreset = () => {
    const firstCategoryId = categoriesData?.items[0]?.id ?? 'cat-01';
    setSearchInput('');
    setSearchParams({
      categoryId: firstCategoryId,
      minPriceUah: '50',
      maxPriceUah: '500',
      minAvailable: '2',
      sort: 'priceAsc',
    });
  };

  const handleResetAllFilters = () => {
    setSearchInput('');
    setSearchParams({});
  };

  const totalItems = resourcesData?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalItems / parsed.pageSize));

  const renderResults = () => {
    if (filterValidation.hasError) {
      return (
        <StatusPanel
          variant="warning"
          title="Виправте параметри фільтрації"
          description="Перевірте значення діапазону цін або мінімального залишку."
        />
      );
    }
    if (error) {
      const normalized = extractNormalizedApiError(error);
      return (
        <StatusPanel
          variant="error"
          title="Помилка завантаження каталогу товарів"
          description={normalized.message}
          code={normalized.code}
          onRetry={() => refetch()}
        />
      );
    }
    if (isFetching && !resourcesData) {
      return <StatusPanel variant="loading" title="Завантаження списку товарів..." />;
    }
    if (!resourcesData || resourcesData.items.length === 0) {
      return (
        <StatusPanel
          variant="empty"
          title="За заданими фільтрами товарів не знайдено"
          description="Спробуйте змінити параметри пошуку або скинути фільтри."
          actions={
            <button type="button" className="btn" onClick={handleResetAllFilters}>
              Скинути фільтри
            </button>
          }
        />
      );
    }

    return (
      <>
        <div className="row-between mb-2">
          <span className="muted">
            Знайдено товарів: <strong>{resourcesData.total}</strong> · Сторінка{' '}
            <strong>{parsed.page}</strong> з <strong>{totalPages}</strong>
          </span>
          {isFetching ? <span role="status" className="hint">Оновлення...</span> : null}
        </div>

        <section aria-label="Результати пошуку товарів" className="grid-cards">
          {resourcesData.items.map((item) => (
            <ResourceCard
              key={item.id}
              resource={item}
              categoryName={categoryMap.get(item.categoryId) ?? item.categoryId}
              isShortlisted={shortlistSet.has(item.id)}
              onToggleShortlist={(id) => dispatch(toggleShortlist(id))}
            />
          ))}
        </section>

        <nav className="pager" aria-label="Пагінація каталогу">
          <button
            type="button"
            className="btn"
            disabled={parsed.page <= 1}
            onClick={() =>
              updateUrlParams({ page: parsed.page - 1 <= 1 ? null : String(parsed.page - 1) }, false)
            }
          >
            Попередня сторінка
          </button>

          <span>
            Сторінка <strong>{parsed.page}</strong> із <strong>{totalPages}</strong>
          </span>

          <button
            type="button"
            className="btn"
            disabled={parsed.page >= totalPages}
            onClick={() => updateUrlParams({ page: String(parsed.page + 1) }, false)}
          >
            Наступна сторінка
          </button>
        </nav>
      </>
    );
  };

  return (
    <div>
      <div className="page-head">
        <div>
          <h1>Каталог товарів</h1>
          <p className="muted">
            Пошук і фільтрація за категорією товару, брендом, артикулом (SKU), ціною та залишком.
          </p>
        </div>
        <div className="row">
          <button type="button" className="btn" onClick={handleApplyVariantPreset}>
            Предметний запит Варіанта 02
          </button>
          <Link to="/admin/resources/new" className="btn btn-primary">
            Додати товар
          </Link>
        </div>
      </div>

      <CatalogFiltersPanel
        parsed={parsed}
        searchInput={searchInput}
        categories={categoriesData?.items ?? []}
        validation={filterValidation}
        diagDelayMs={diagDelayMs}
        diagFail500={diagFail500}
        onSearchInputChange={setSearchInput}
        onUpdateUrl={(updates) => updateUrlParams(updates)}
        onResetFilters={handleResetAllFilters}
        onDelayChange={setDiagDelayMs}
        onFailChange={setDiagFail500}
        onRefetch={() => refetch()}
      />

      {renderResults()}
    </div>
  );
}
