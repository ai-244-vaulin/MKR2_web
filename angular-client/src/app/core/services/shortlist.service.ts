import { computed, Injectable, signal } from '@angular/core';

const SHORTLIST_STORAGE_KEY = 'shop_shortlist_ids';

@Injectable({ providedIn: 'root' })
export class ShortlistService {
  private readonly _shortlistIds = signal<readonly string[]>(this.readInitialIds());

  readonly shortlistIds = this._shortlistIds.asReadonly();
  readonly count = computed(() => this._shortlistIds().length);

  isShortlisted(resourceId: string): boolean {
    return this._shortlistIds().includes(resourceId);
  }

  toggle(resourceId: string): void {
    this._shortlistIds.update((current) => {
      let next: string[];
      if (current.includes(resourceId)) {
        next = current.filter((id) => id !== resourceId);
      } else {
        next = [...current, resourceId];
      }
      this.persistIds(next);
      return next;
    });
  }

  remove(resourceId: string): void {
    this._shortlistIds.update((current) => {
      if (!current.includes(resourceId)) {
        return current;
      }
      const next = current.filter((id) => id !== resourceId);
      this.persistIds(next);
      return next;
    });
  }

  clear(): void {
    this._shortlistIds.set([]);
    this.persistIds([]);
  }

  private readInitialIds(): readonly string[] {
    try {
      const raw = globalThis.localStorage?.getItem(SHORTLIST_STORAGE_KEY);
      if (!raw) {
        return [];
      }
      const parsed: unknown = JSON.parse(raw);
      if (!Array.isArray(parsed)) {
        return [];
      }
      return parsed.filter((item): item is string => typeof item === 'string' && item.length > 0);
    } catch {
      return [];
    }
  }

  private persistIds(ids: readonly string[]): void {
    try {
      globalThis.localStorage?.setItem(SHORTLIST_STORAGE_KEY, JSON.stringify(ids));
    } catch {
      // localStorage може бути заблокований
    }
  }
}
