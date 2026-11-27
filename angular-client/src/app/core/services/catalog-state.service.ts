import { computed, inject, Injectable, signal } from '@angular/core';
import { Category, MetaResponse, Resource, SummaryResponse } from '../models/shop.models';
import { ShortlistService } from './shortlist.service';

@Injectable({ providedIn: 'root' })
export class CatalogStateService {
  private readonly shortlist = inject(ShortlistService);

  private readonly _categories = signal<readonly Category[]>([]);
  private readonly _resources = signal<readonly Resource[]>([]);
  private readonly _summary = signal<SummaryResponse | null>(null);
  private readonly _meta = signal<MetaResponse | null>(null);
  private readonly _resetCounter = signal<number>(0);

  readonly categories = this._categories.asReadonly();
  readonly resources = this._resources.asReadonly();
  readonly summary = this._summary.asReadonly();
  readonly meta = this._meta.asReadonly();
  readonly resetCounter = this._resetCounter.asReadonly();

  readonly categoryNameById = computed(() => {
    const map = new Map<string, string>();
    for (const category of this._categories()) {
      map.set(category.id, category.name);
    }
    return map;
  });

  readonly shortlistedResources = computed(() => {
    const ids = new Set(this.shortlist.shortlistIds());
    return this._resources().filter((resource) => ids.has(resource.id));
  });

  readonly missingShortlistIds = computed<readonly string[]>(() => {
    const loadedIds = new Set(this._resources().map((resource) => resource.id));
    return this.shortlist.shortlistIds().filter((id) => !loadedIds.has(id));
  });

  readonly shortlistedTotalMinor = computed(() =>
    this.shortlistedResources().reduce((sum, item) => sum + item.priceMinor, 0)
  );

  readonly activeLoadedCount = computed(
    () => this._resources().filter((resource) => resource.isActive).length
  );

  readonly lowStockCount = computed(
    () =>
      this._resources().filter(
        (resource) => resource.isActive && resource.available > 0 && resource.available <= 3
      ).length
  );

  setCategories(categories: readonly Category[]): void {
    this._categories.set(categories.map((cat) => ({ ...cat })));
  }

  setMeta(meta: MetaResponse): void {
    this._meta.set({ ...meta });
  }

  setSummary(summary: SummaryResponse): void {
    this._summary.set({ ...summary });
  }

  replaceResources(items: readonly Resource[]): void {
    this._resources.set(items.map((item) => this.cloneResource(item)));
  }

  upsertResources(incoming: readonly Resource[]): void {
    this._resources.update((existing) => {
      const byId = new Map<string, Resource>();
      for (const item of existing) {
        byId.set(item.id, item);
      }
      for (const item of incoming) {
        byId.set(item.id, this.cloneResource(item));
      }
      return Array.from(byId.values());
    });
  }

  // Створюємо новий масив і копію об'єкта, щоб гарантувати перерахунок computed сигналів
  updateResourceInList(updated: Resource): void {
    const freshCopy = this.cloneResource(updated);
    this._resources.update((list) => {
      const exists = list.some((item) => item.id === freshCopy.id);
      if (!exists) {
        return [freshCopy, ...list];
      }
      return list.map((item) => (item.id === freshCopy.id ? freshCopy : item));
    });
  }

  notifyDemoReset(): void {
    this._resources.set([]);
    this._summary.set(null);
    this._resetCounter.update((n) => n + 1);
  }

  getCategoryName(categoryId: string): string {
    return this.categoryNameById().get(categoryId) ?? categoryId;
  }

  private cloneResource(resource: Resource): Resource {
    return {
      ...resource,
      tags: [...resource.tags],
      details: { ...resource.details },
    };
  }
}
