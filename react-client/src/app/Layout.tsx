import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { useAppSelector } from './hooks';
import { useUiPreferences } from './UiPreferencesContext';
import {
  selectShortlistCount,
  selectShortlistIds,
  writeStoredShortlistIds,
} from '../features/shortlist/shortlistSlice';
import { useResetDemoDataMutation } from '../shared/api/shopApi';
import { VARIANT_CONFIG } from '../shared/config/apiConfig';
import type { DemoRole } from '../shared/config/demoRoleStorage';
import { extractNormalizedApiError } from '../shared/utils/errors';

export function Layout() {
  const { density, toggleDensity, demoRole, setDemoRole } = useUiPreferences();
  const shortlistIds = useAppSelector(selectShortlistIds);
  const shortlistCount = useAppSelector(selectShortlistCount);
  const [resetDemoData, { isLoading: isResetting }] = useResetDemoDataMutation();
  const [resetMessage, setResetMessage] = useState<{ isError: boolean; text: string } | null>(null);

  useEffect(() => {
    writeStoredShortlistIds(shortlistIds);
  }, [shortlistIds]);

  const handleRoleChange = (nextRole: DemoRole) => {
    setDemoRole(nextRole);
    setResetMessage(null);
  };

  const handleResetDemo = async () => {
    setResetMessage(null);
    try {
      const result = await resetDemoData().unwrap();
      setResetMessage({
        isError: false,
        text: `Демо-дані відновлено (${result.resources} товарів, ${result.requests} заявок).`,
      });
    } catch (err) {
      const normalized = extractNormalizedApiError(err);
      setResetMessage({
        isError: true,
        text: `Не вдалося скинути демо-дані (${normalized.code}): ${normalized.message}`,
      });
    }
  };

  return (
    <div className="app" data-density={density}>
      <a href="#main-content" className="skip-link">
        Перейти до основного вмісту
      </a>

      <header className="header">
        <div className="container header-inner">
          <div className="row-between">
            <Link to="/" className="brand">
              {VARIANT_CONFIG.systemTitle}
            </Link>

            <nav className="nav" aria-label="Основна навігація">
              <NavLink to="/" end className="nav-link">
                Огляд
              </NavLink>
              <NavLink to="/catalog" className="nav-link">
                Каталог товарів
              </NavLink>
              <NavLink to="/requests" end className="nav-link">
                Заявки
              </NavLink>
              <NavLink to="/requests/new" className="nav-link">
                Нова заявка
              </NavLink>
              <NavLink to="/admin/resources/new" className="nav-link">
                Додати товар
              </NavLink>
              <Link to="/#shortlist-section" className="btn btn-sm">
                Добірка ({shortlistCount})
              </Link>
            </nav>
          </div>

          <div className="toolbar row-between">
            <p className="hint">
              Заголовок <code className="mono">X-Demo-Role</code> використовується лише як клієнтська
              демо-роль для перевірки 403 і не є серверною авторизацією.
            </p>

            <div className="row">
              <button
                type="button"
                className="btn btn-sm"
                onClick={toggleDensity}
                aria-label="Перемкнути щільність інтерфейсу"
              >
                Щільність: {density === 'comfortable' ? 'Звичайний' : 'Компактний'}
              </button>

              <label htmlFor="demo-role-select">Роль:</label>
              <select
                id="demo-role-select"
                value={demoRole}
                aria-label="Навчальна роль X-Demo-Role"
                onChange={(e) =>
                  handleRoleChange(e.target.value === 'editor' ? 'editor' : 'viewer')
                }
              >
                <option value="viewer">Переглядач</option>
                <option value="editor">Редактор (X-Demo-Role: editor)</option>
              </select>

              <button
                type="button"
                className="btn btn-sm"
                disabled={demoRole !== 'editor' || isResetting}
                onClick={handleResetDemo}
              >
                {isResetting ? 'Скидання...' : 'Скинути демо-дані'}
              </button>
            </div>
          </div>

          {resetMessage ? (
            <div
              role="status"
              className={resetMessage.isError ? 'alert alert-error' : 'alert'}
            >
              <div className="row-between">
                <span>{resetMessage.text}</span>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => setResetMessage(null)}
                >
                  Закрити
                </button>
              </div>
            </div>
          ) : null}
        </div>
      </header>

      <main id="main-content" className="container main">
        <Outlet />
      </main>

      <footer className="footer">
        {VARIANT_CONFIG.systemTitle} · Локальний навчальний стенд. Не вводьте справжні персональні
        дані (використовуйте коди на кшталт <code className="mono">DEMO-001</code>).
      </footer>
    </div>
  );
}
