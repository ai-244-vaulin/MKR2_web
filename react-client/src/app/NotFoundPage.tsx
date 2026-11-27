import { Link } from 'react-router';
import { useDocumentTitle } from '../shared/hooks/useDocumentTitle';
import { StatusPanel } from '../shared/ui/StatusPanel';

export function NotFoundPage() {
  useDocumentTitle('Сторінку не знайдено (404)');

  return (
    <StatusPanel
      variant="warning"
      title="Сторінку не знайдено (404)"
      description="Запитана адреса відсутня в клієнтській маршрутизації магазину."
      code="ROUTE_NOT_FOUND"
      actions={
        <>
          <Link to="/" className="btn btn-primary">
            На головну
          </Link>
          <Link to="/catalog" className="btn">
            Перейти до каталогу товарів
          </Link>
        </>
      }
    />
  );
}
