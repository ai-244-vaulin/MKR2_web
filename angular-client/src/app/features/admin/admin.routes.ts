import { Routes } from '@angular/router';
import { unsavedChangesGuard } from '../../core/guards/unsaved-changes.guard';
import { catalogLookupsResolver } from '../../core/resolvers/catalog-lookups.resolver';
import { ResourceFormComponent } from './resource-form.component';

export const ADMIN_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    redirectTo: 'resources/new',
  },
  {
    path: 'resources/new',
    component: ResourceFormComponent,
    resolve: { lookups: catalogLookupsResolver },
    canDeactivate: [unsavedChangesGuard],
    title: 'Новий товар — Онлайн магазин (Варіант 02)',
  },
  {
    path: 'resources/:id/edit',
    component: ResourceFormComponent,
    resolve: { lookups: catalogLookupsResolver },
    canDeactivate: [unsavedChangesGuard],
    title: 'Редагування товару — Онлайн магазин (Варіант 02)',
  },
];
