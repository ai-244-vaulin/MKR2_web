import { Link } from 'react-router';
import type { Resource } from '../types/domain';
import { formatMinorToUah } from '../utils/money';

interface ResourceCardProps {
  resource: Resource;
  categoryName: string;
  isShortlisted: boolean;
  onToggleShortlist: (resourceId: string) => void;
}

function renderStockBadge(resource: Resource) {
  if (!resource.isActive) {
    return <span className="badge badge-muted">Архівований</span>;
  }
  if (resource.available === 0) {
    return <span className="badge badge-warn">Немає в наявності</span>;
  }
  return <span className="badge badge-ok">В наявності: {resource.available} од.</span>;
}

export function ResourceCard({
  resource,
  categoryName,
  isShortlisted,
  onToggleShortlist,
}: ResourceCardProps) {
  const canOrder = resource.isActive && resource.available > 0;
  const cardClass = resource.isActive ? 'card product-card' : 'card product-card card-archived';

  return (
    <article className={cardClass} data-testid={`resource-card-${resource.id}`}>
      <div className="row-between">
        <span className="badge">{categoryName}</span>
        {renderStockBadge(resource)}
      </div>

      <h3>
        <Link to={`/resources/${resource.id}`}>{resource.title}</Link>
      </h3>

      <dl className="kv-grid">
        <div className="kv-item">
          <dt>Артикул (SKU)</dt>
          <dd className="mono">{resource.details.sku}</dd>
        </div>
        <div className="kv-item">
          <dt>Бренд</dt>
          <dd>{resource.details.brand}</dd>
        </div>
      </dl>

      {resource.description ? <p className="muted">{resource.description}</p> : null}

      {resource.tags.length > 0 ? (
        <ul className="tags" aria-label="Теги товару">
          {resource.tags.map((tag) => (
            <li key={tag} className="tag">
              #{tag}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="product-footer">
        <div className="row-between">
          <span className="hint">Ціна за одиницю товару</span>
          <strong>{formatMinorToUah(resource.priceMinor)}</strong>
        </div>

        <div className="row">
          <button
            type="button"
            className={isShortlisted ? 'btn btn-active btn-sm' : 'btn btn-sm'}
            aria-pressed={isShortlisted}
            onClick={() => onToggleShortlist(resource.id)}
          >
            {isShortlisted ? 'В обраному' : 'В обране'}
          </button>

          <Link to={`/resources/${resource.id}`} className="btn btn-sm">
            Детальніше
          </Link>

          {canOrder ? (
            <Link
              to={`/requests/new?resourceId=${encodeURIComponent(resource.id)}`}
              className="btn btn-primary btn-sm"
            >
              Замовити
            </Link>
          ) : null}
        </div>
      </div>
    </article>
  );
}
