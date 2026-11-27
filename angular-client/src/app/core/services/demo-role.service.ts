import { computed, Injectable, signal } from '@angular/core';
import { DemoRole } from '../models/shop.models';

const STORAGE_KEY = 'shop_demo_role';

// X-Demo-Role використовується лише для навчальної демонстрації guard/403 і не є авторизацією
@Injectable({ providedIn: 'root' })
export class DemoRoleService {
  private readonly _role = signal<DemoRole>(this.readInitialRole());
  private readonly _accessNotice = signal<string | null>(null);

  readonly role = this._role.asReadonly();
  readonly isEditor = computed(() => this._role() === 'editor');
  readonly accessNotice = this._accessNotice.asReadonly();

  setRole(nextRole: DemoRole): void {
    this._role.set(nextRole);
    if (nextRole === 'editor') {
      this._accessNotice.set(null);
    }
    this.persistRole(nextRole);
  }

  toggleRole(): void {
    if (this._role() === 'editor') {
      this.setRole('viewer');
    } else {
      this.setRole('editor');
    }
  }

  setAccessNotice(message: string | null): void {
    this._accessNotice.set(message);
  }

  clearAccessNotice(): void {
    this._accessNotice.set(null);
  }

  private readInitialRole(): DemoRole {
    try {
      const saved = globalThis.sessionStorage?.getItem(STORAGE_KEY);
      return saved === 'editor' ? 'editor' : 'viewer';
    } catch {
      return 'viewer';
    }
  }

  private persistRole(role: DemoRole): void {
    try {
      globalThis.sessionStorage?.setItem(STORAGE_KEY, role);
    } catch {
      // sessionStorage може бути недоступним у тестовому середовищі
    }
  }
}
