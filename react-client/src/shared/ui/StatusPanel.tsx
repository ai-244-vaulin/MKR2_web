import type { ReactNode } from 'react';

export type StatusPanelVariant = 'loading' | 'empty' | 'error' | 'warning' | 'info';

interface StatusPanelProps {
  variant: StatusPanelVariant;
  title: string;
  description?: string;
  code?: string;
  onRetry?: () => void;
  retryLabel?: string;
  actions?: ReactNode;
}

export function StatusPanel({
  variant,
  title,
  description,
  code,
  onRetry,
  retryLabel = 'Повторити запит',
  actions,
}: StatusPanelProps) {
  const role = variant === 'error' || variant === 'warning' ? 'alert' : 'status';
  let extraClass = '';
  if (variant === 'warning') extraClass = 'alert-warn';
  if (variant === 'error') extraClass = 'alert-error';

  return (
    <section className={`alert ${extraClass}`.trim()} role={role}>
      <div className="row-between">
        <h2>{title}</h2>
        {code ? <span className="badge badge-code mono">{code}</span> : null}
      </div>
      {description ? <p className="muted mt-2">{description}</p> : null}
      {(onRetry || actions) ? (
        <div className="row mt-2">
          {onRetry ? (
            <button type="button" className="btn btn-primary" onClick={onRetry}>
              {retryLabel}
            </button>
          ) : null}
          {actions}
        </div>
      ) : null}
    </section>
  );
}
