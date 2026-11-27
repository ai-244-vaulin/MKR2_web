import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { DemoRoleService } from '../services/demo-role.service';

export const demoRoleGuard: CanActivateFn = (_route, state) => {
  const demoRole = inject(DemoRoleService);
  const router = inject(Router);

  if (demoRole.isEditor()) {
    return true;
  }

  demoRole.setAccessNotice(
    `Маршрут «${state.url}» доступний лише в навчальному режимі «Редактор (X-Demo-Role: editor)». Перемкніть роль у верхній панелі.`
  );
  return router.createUrlTree(['/catalog']);
};
