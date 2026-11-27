import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { NormalizedApiError } from '../models/shop.models';
import { CatalogStateService } from '../services/catalog-state.service';
import { DemoRoleService } from '../services/demo-role.service';
import { ShopApiService } from '../services/shop-api.service';
import { ShortlistService } from '../services/shortlist.service';

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [RouterLink, RouterLinkActive, RouterOutlet],
  templateUrl: './layout.component.html',
})
export class LayoutComponent {
  readonly demoRole = inject(DemoRoleService);
  readonly shortlist = inject(ShortlistService);
  private readonly catalogState = inject(CatalogStateService);
  private readonly shopApi = inject(ShopApiService);
  private readonly destroyRef = inject(DestroyRef);

  readonly resetting = signal<boolean>(false);
  readonly resetMessage = signal<{ ok: boolean; text: string } | null>(null);

  onResetDemo(): void {
    if (this.resetting()) {
      return;
    }
    this.resetting.set(true);
    this.resetMessage.set(null);

    this.shopApi
      .resetDemoData()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (res) => {
          this.resetting.set(false);
          this.catalogState.notifyDemoReset();
          this.resetMessage.set({
            ok: true,
            text: `Демо-дані відновлено: категорій — ${res.categories}, товарів — ${res.resources}, заявок — ${res.requests}.`,
          });
        },
        error: (err: NormalizedApiError) => {
          this.resetting.set(false);
          this.resetMessage.set({
            ok: false,
            text: `Помилка скидання даних (${err.code}): ${err.message}`,
          });
        },
      });
  }
}
