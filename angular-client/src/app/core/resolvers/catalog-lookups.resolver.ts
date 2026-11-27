import { inject } from '@angular/core';
import { ResolveFn } from '@angular/router';
import { catchError, forkJoin, map, of } from 'rxjs';
import { normalizeHttpError } from '../http/api.interceptor';
import { Category, MetaResponse, NormalizedApiError } from '../models/shop.models';
import { CatalogStateService } from '../services/catalog-state.service';
import { ShopApiService } from '../services/shop-api.service';

export interface CatalogLookupsResolved {
  categories: Category[];
  meta: MetaResponse | null;
  error: NormalizedApiError | null;
}

export const catalogLookupsResolver: ResolveFn<CatalogLookupsResolved> = () => {
  const api = inject(ShopApiService);
  const catalogState = inject(CatalogStateService);

  return forkJoin({
    categoriesRes: api.getCategories(),
    meta: api.getMeta(),
  }).pipe(
    map(({ categoriesRes, meta }) => {
      catalogState.setCategories(categoriesRes.items);
      catalogState.setMeta(meta);
      return {
        categories: categoriesRes.items,
        meta,
        error: null,
      };
    }),
    catchError((err: unknown) => {
      // Повертаємо об'єкт із помилкою, щоб навігація не зависала при недоступному API
      return of({
        categories: [...catalogState.categories()],
        meta: catalogState.meta(),
        error: normalizeHttpError(err),
      });
    })
  );
};
