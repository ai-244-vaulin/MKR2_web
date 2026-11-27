import { Routes } from '@angular/router';
import { demoRoleGuard } from './core/guards/demo-role.guard';
import { LayoutComponent } from './core/layout/layout.component';
import { CatalogPageComponent } from './features/catalog/catalog-page.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { NotFoundComponent } from './features/not-found/not-found.component';
import { NewRequestComponent } from './features/requests/new-request.component';
import { RequestDetailComponent } from './features/requests/request-detail.component';
import { RequestsPageComponent } from './features/requests/requests-page.component';
import { ResourceDetailComponent } from './features/resources/resource-detail.component';

export const routes: Routes = [
  {
    path: '',
    component: LayoutComponent,
    children: [
      {
        path: '',
        pathMatch: 'full',
        component: DashboardComponent,
        title: 'Огляд — Онлайн магазин (Варіант 02)',
      },
      {
        path: 'catalog',
        component: CatalogPageComponent,
        title: 'Каталог товарів — Онлайн магазин (Варіант 02)',
      },
      {
        path: 'resources/:id',
        component: ResourceDetailComponent,
        title: 'Картка товару — Онлайн магазин (Варіант 02)',
      },
      {
        path: 'requests/new',
        component: NewRequestComponent,
        title: 'Нова заявка — Онлайн магазин (Варіант 02)',
      },
      {
        path: 'requests',
        component: RequestsPageComponent,
        title: 'Заявки на товари — Онлайн магазин (Варіант 02)',
      },
      {
        path: 'requests/:id',
        component: RequestDetailComponent,
        title: 'Деталі заявки — Онлайн магазин (Варіант 02)',
      },
      {
        path: 'admin',
        canActivate: [demoRoleGuard],
        loadChildren: () =>
          import('./features/admin/admin.routes').then((m) => m.ADMIN_ROUTES),
      },
      {
        path: '**',
        component: NotFoundComponent,
        title: '404 Сторінку не знайдено — Онлайн магазин (Варіант 02)',
      },
    ],
  },
];
