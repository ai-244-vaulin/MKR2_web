import { VARIANT_CONFIG } from '../../shared/config/apiConfig';
import type { Category } from '../../shared/types/domain';
import { FieldError } from '../../shared/ui/FieldError';
import {
  parseCatalogSort,
  type CatalogFilterValidation,
  type ParsedCatalogUrl,
} from './catalogParams';

interface CatalogFiltersPanelProps {
  parsed: ParsedCatalogUrl;
  searchInput: string;
  categories: Category[];
  validation: CatalogFilterValidation;
  diagDelayMs: number;
  diagFail500: boolean;
  onSearchInputChange: (val: string) => void;
  onUpdateUrl: (updates: Record<string, string | null | undefined>) => void;
  onResetFilters: () => void;
  onDelayChange: (ms: number) => void;
  onFailChange: (fail: boolean) => void;
  onRefetch: () => void;
}

export function CatalogFiltersPanel({
  parsed,
  searchInput,
  categories,
  validation,
  diagDelayMs,
  diagFail500,
  onSearchInputChange,
  onUpdateUrl,
  onResetFilters,
  onDelayChange,
  onFailChange,
  onRefetch,
}: CatalogFiltersPanelProps) {
  return (
    <section className="card" aria-label="Фільтри каталогу товарів">
      <div className="filters">
        <div className="field">
          <label htmlFor="catalog-search-q">Пошук за назвою або описом</label>
          <input
            id="catalog-search-q"
            type="search"
            maxLength={120}
            placeholder="Назва або ключове слово..."
            value={searchInput}
            onChange={(e) => onSearchInputChange(e.target.value)}
          />
        </div>

        <div className="field">
          <label htmlFor="catalog-category">Категорія товару</label>
          <select
            id="catalog-category"
            value={parsed.categoryId}
            onChange={(e) => onUpdateUrl({ categoryId: e.target.value || null })}
          >
            <option value="">Усі категорії</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="catalog-min-price">Ціна від (грн)</label>
          <input
            id="catalog-min-price"
            type="text"
            inputMode="decimal"
            placeholder="0.00"
            value={parsed.minPriceUah}
            aria-invalid={Boolean(validation.minPriceErr)}
            aria-describedby={validation.minPriceErr ? 'err-min-price' : undefined}
            onChange={(e) => onUpdateUrl({ minPriceUah: e.target.value || null })}
          />
          <FieldError id="err-min-price" message={validation.minPriceErr} />
        </div>

        <div className="field">
          <label htmlFor="catalog-max-price">Ціна до (грн)</label>
          <input
            id="catalog-max-price"
            type="text"
            inputMode="decimal"
            placeholder="1000.00"
            value={parsed.maxPriceUah}
            aria-invalid={Boolean(validation.maxPriceErr)}
            aria-describedby={validation.maxPriceErr ? 'err-max-price' : undefined}
            onChange={(e) => onUpdateUrl({ maxPriceUah: e.target.value || null })}
          />
          <FieldError id="err-max-price" message={validation.maxPriceErr} />
        </div>

        <div className="field">
          <label htmlFor="catalog-min-available">Мін. залишок (од.)</label>
          <input
            id="catalog-min-available"
            type="number"
            min={0}
            max={VARIANT_CONFIG.limits.maxAvailable}
            placeholder="2"
            value={parsed.minAvailableRaw}
            aria-invalid={Boolean(validation.minAvailErr)}
            aria-describedby={validation.minAvailErr ? 'err-min-avail' : undefined}
            onChange={(e) => onUpdateUrl({ minAvailable: e.target.value || null })}
          />
          <FieldError id="err-min-avail" message={validation.minAvailErr} />
        </div>

        <div className="field">
          <label htmlFor="catalog-detail-field">Поле характеристик</label>
          <select
            id="catalog-detail-field"
            value={parsed.detailField}
            onChange={(e) => {
              const nextField = e.target.value;
              onUpdateUrl({
                field: nextField || null,
                value: nextField ? parsed.detailValue || null : null,
              });
            }}
          >
            <option value="">Без фільтра за полем</option>
            <option value="brand">Бренд</option>
            <option value="sku">Артикул (SKU)</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="catalog-detail-value">Значення бренду / SKU</label>
          <input
            id="catalog-detail-value"
            type="text"
            maxLength={120}
            disabled={!parsed.detailField}
            placeholder={parsed.detailField === 'sku' ? 'SKU-V02' : 'Альфа'}
            value={parsed.detailValue}
            onChange={(e) => onUpdateUrl({ value: e.target.value || null })}
          />
        </div>

        <div className="field">
          <label htmlFor="catalog-sort">Сортування</label>
          <select
            id="catalog-sort"
            value={parsed.sort}
            onChange={(e) => {
              const nextSort = parseCatalogSort(e.target.value);
              onUpdateUrl({ sort: nextSort === 'title' ? null : nextSort });
            }}
          >
            <option value="title">За назвою (А–Я)</option>
            <option value="priceAsc">За зростанням ціни</option>
            <option value="priceDesc">За спаданням ціни</option>
          </select>
        </div>

        <div className="field">
          <label htmlFor="catalog-page-size">На сторінці</label>
          <select
            id="catalog-page-size"
            value={String(parsed.pageSize)}
            onChange={(e) => onUpdateUrl({ pageSize: e.target.value === '10' ? null : e.target.value })}
          >
            <option value="6">6</option>
            <option value="10">10</option>
            <option value="20">20</option>
          </select>
        </div>
      </div>

      <div className="row-between mt-2">
        <label className="check-label">
          <input
            type="checkbox"
            checked={parsed.includeInactive}
            onChange={(e) => onUpdateUrl({ includeInactive: e.target.checked ? 'true' : null })}
          />
          <span>Показувати архівовані товари</span>
        </label>

        <button type="button" className="btn btn-sm" onClick={onResetFilters}>
          Скинути всі фільтри
        </button>
      </div>

      <details className="net-box">
        <summary>Тестування мережі (штучна затримка / помилка 500)</summary>
        <p className="hint mt-2 mb-2">
          Додає параметри delayMs або fail=500 до GET-запиту каталогу без зміни URL сторінки.
        </p>
        <div className="row">
          <label htmlFor="diag-delay">Затримка GET:</label>
          <select
            id="diag-delay"
            aria-label="Штучна затримка GET"
            value={String(diagDelayMs)}
            onChange={(e) => onDelayChange(Number(e.target.value))}
          >
            <option value="0">0 мс (вимкнено)</option>
            <option value="600">600 мс</option>
            <option value="1200">1200 мс</option>
            <option value="2500">2500 мс</option>
          </select>

          <label className="check-label">
            <input
              type="checkbox"
              checked={diagFail500}
              onChange={(e) => onFailChange(e.target.checked)}
            />
            <span>Помилка сервера (fail=500)</span>
          </label>

          <button type="button" className="btn btn-sm" onClick={onRefetch}>
            Повторити запит
          </button>
        </div>
      </details>
    </section>
  );
}
