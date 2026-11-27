import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { useAppDispatch, useAppSelector } from '../../app/hooks';
import { useUiPreferences } from '../../app/UiPreferencesContext';
import { selectIsShortlisted, toggleShortlist } from '../shortlist/shortlistSlice';
import {
  useArchiveResourceMutation,
  useGetCategoriesQuery,
  useGetResourceByIdQuery,
} from '../../shared/api/shopApi';
import { useDocumentTitle } from '../../shared/hooks/useDocumentTitle';
import { formatMinorToUah } from '../../shared/utils/money';
import { extractNormalizedApiError } from '../../shared/utils/errors';
import { StatusPanel } from '../../shared/ui/StatusPanel';
import type { StatusPanelVariant } from '../../shared/ui/StatusPanel';

export function ResourceDetailPage() {
  const { id = '' } = useParams<{ id: string }>();
  const dispatch = useAppDispatch();
  const { demoRole, setDemoRole } = useUiPreferences();

  const {
    data: resource,
    isLoading,
    error,
    refetch,
  } = useGetResourceByIdQuery(id, { skip: !id });

  const { data: categoriesData } = useGetCategoriesQuery();
  const isShortlisted = useAppSelector((state) => selectIsShortlisted(state, id));

  const [archiveResource, { isLoading: isArchiving }] = useArchiveResourceMutation();
  const [archiveNotice, setArchiveNotice] = useState<{
    variant: StatusPanelVariant;
    title: string;
    text: string;
    code?: string;
    showActiveRequestsLink?: boolean;
  } | null>(null);

  useDocumentTitle(resource ? resource.title : 'Деталі товару');

  if (isLoading) {
    return (
      <StatusPanel
        variant="loading"
        title="Завантаження картки товару..."
        description={`Отримуємо дані товару ${id}.`}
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
          title="Товар не знайдено"
          description={`Запис «${id}» відсутній у каталозі або має некоректний формат ID (${normalized.message}).`}
          code={normalized.code}
          actions={
            <>
              <Link to="/catalog" className="btn btn-primary">
                Повернутися до каталогу
              </Link>
              <Link to="/" className="btn">
                На головну
              </Link>
            </>
          }
        />
      );
    }

    return (
      <StatusPanel
        variant="error"
        title="Помилка завантаження товару"
        description={normalized.message}
        code={normalized.code}
        onRetry={() => refetch()}
      />
    );
  }

  if (!resource) {
    return null;
  }

  const categoryName =
    categoriesData?.items.find((cat) => cat.id === resource.categoryId)?.name ??
    resource.categoryId;

  const canCreateRequest = resource.isActive && resource.available > 0;

  const handleArchive = async () => {
    setArchiveNotice(null);
    try {
      await archiveResource(resource.id).unwrap();
      setArchiveNotice({
        variant: 'info',
        title: 'Стан товару оновлено',
        text: 'Товар переведено в архів. Оформлення нових заявок на нього вимкнено.',
      });
    } catch (err) {
      const normalized = extractNormalizedApiError(err);
      if (normalized.status === 409 && normalized.code === 'ACTIVE_REQUESTS') {
        setArchiveNotice({
          variant: 'warning',
          title: 'Конфлікт архівування з активними заявками',
          code: normalized.code,
          text: 'Неможливо архівувати товар: існують активні заявки з резервом. Спочатку скасуйте активні заявки на цей товар.',
          showActiveRequestsLink: true,
        });
      } else {
        setArchiveNotice({
          variant: 'error',
          title: 'Не вдалося виконати архівування',
          code: normalized.code,
          text: normalized.message,
        });
      }
    }
  };

  const renderAvailabilityNotice = () => {
    if (!resource.isActive) {
      return (
        <StatusPanel
          variant="warning"
          title="Товар перебуває в архіві"
          description="Запис доступний для перегляду історії, але оформлення нових заявок вимкнено."
        />
      );
    }
    if (resource.available === 0) {
      return (
        <StatusPanel
          variant="info"
          title="Немає в наявності (0 одиниць товару)"
          description="Оформити нову заявку можна після поповнення залишку чи скасування активного резерву."
        />
      );
    }
    return null;
  };

  return (
    <div>
      <div className="mb-2">
        <Link to="/catalog">Повернутися до каталогу товарів</Link>
      </div>

      <article className="card">
        <div className="page-head">
          <div>
            <div className="row mb-2">
              <span className="badge">{categoryName}</span>
              <span className="badge badge-code mono">{resource.id}</span>
              <span className={resource.isActive ? 'badge badge-ok' : 'badge badge-muted'}>
                {resource.isActive ? 'Активний товар' : 'Архівований товар'}
              </span>
            </div>
            <h1>{resource.title}</h1>
          </div>

          <div className="row">
            <button
              type="button"
              className={isShortlisted ? 'btn btn-active' : 'btn'}
              aria-pressed={isShortlisted}
              onClick={() => dispatch(toggleShortlist(resource.id))}
            >
              {isShortlisted ? 'В обраному' : 'В обране'}
            </button>

            {canCreateRequest ? (
              <Link
                to={`/requests/new?resourceId=${encodeURIComponent(resource.id)}`}
                className="btn btn-primary"
              >
                Оформити заявку на товар
              </Link>
            ) : (
              <button type="button" className="btn btn-primary" disabled>
                Оформити заявку недоступно
              </button>
            )}
          </div>
        </div>

        {renderAvailabilityNotice()}

        <dl className="kv-grid">
          <div className="kv-item">
            <dt>Ціна за одиницю товару</dt>
            <dd>{formatMinorToUah(resource.priceMinor)}</dd>
          </div>
          <div className="kv-item">
            <dt>Доступний залишок (одиниця товару)</dt>
            <dd>{resource.available} од.</dd>
          </div>
          <div className="kv-item">
            <dt>Артикул (SKU)</dt>
            <dd className="mono">{resource.details.sku}</dd>
          </div>
          <div className="kv-item">
            <dt>Бренд</dt>
            <dd>{resource.details.brand}</dd>
          </div>
          <div className="kv-item">
            <dt>Категорія товару</dt>
            <dd>{categoryName}</dd>
          </div>
          <div className="kv-item">
            <dt>Версія запису</dt>
            <dd className="mono">v{resource.version}</dd>
          </div>
        </dl>

        <section className="mt-2">
          <h2>Опис товару</h2>
          <p className="muted">{resource.description || 'Опис для цього товару не вказано.'}</p>
        </section>

        <section className="mt-2">
          <h2>Теги</h2>
          {resource.tags.length > 0 ? (
            <ul className="tags">
              {resource.tags.map((tag) => (
                <li key={tag} className="tag">
                  #{tag}
                </li>
              ))}
            </ul>
          ) : (
            <p className="hint">Теги відсутні.</p>
          )}
        </section>

        <div className="mt-3 divider-top">
          <Link
            to={`/requests?resourceId=${encodeURIComponent(resource.id)}`}
            className="btn btn-sm"
          >
            Переглянути заявки на цей товар
          </Link>
        </div>
      </article>

      <section className="card" aria-labelledby="editor-actions-heading">
        <h2 id="editor-actions-heading">Керування товаром (роль Редактор)</h2>

        {archiveNotice ? (
          <StatusPanel
            variant={archiveNotice.variant}
            title={archiveNotice.title}
            description={archiveNotice.text}
            code={archiveNotice.code}
            actions={
              archiveNotice.showActiveRequestsLink ? (
                <Link
                  to={`/requests?resourceId=${encodeURIComponent(resource.id)}&status=Active`}
                  className="btn btn-sm"
                >
                  Відкрити активні заявки цього товару
                </Link>
              ) : undefined
            }
          />
        ) : null}

        {demoRole === 'editor' ? (
          <div className="row">
            <Link
              to={`/admin/resources/${encodeURIComponent(resource.id)}/edit`}
              className="btn"
            >
              Редагувати товар
            </Link>

            {resource.isActive ? (
              <button
                type="button"
                className="btn btn-danger"
                disabled={isArchiving}
                onClick={handleArchive}
              >
                {isArchiving ? 'Архівування...' : 'Архівувати товар'}
              </button>
            ) : (
              <span className="hint">Товар уже перебуває в архіві.</span>
            )}
          </div>
        ) : (
          <div className="row">
            <span className="hint">
              Для редагування або архівування увімкніть роль{' '}
              <code className="mono">X-Demo-Role: editor</code>.
            </span>
            <button type="button" className="btn btn-sm" onClick={() => setDemoRole('editor')}>
              Увімкнути роль Редактор
            </button>
          </div>
        )}
      </section>
    </div>
  );
}
