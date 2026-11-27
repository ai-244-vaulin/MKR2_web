import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, map, merge, Observable, of, Subject, switchMap, tap } from 'rxjs';
import {
  CategoriesResponse,
  NormalizedApiError,
  PaginatedResponse,
  Resource,
  ShopRequest,
  SummaryResponse,
} from '../../core/models/shop.models';
import { CatalogStateService } from '../../core/services/catalog-state.service';
import { DemoRoleService } from '../../core/services/demo-role.service';
import { ShopApiService } from '../../core/services/shop-api.service';
import { ShortlistService } from '../../core/services/shortlist.service';
import { formatUtcTimestamp, uahStringToMinor } from '../../core/utils/money-time.utils';
import { ResourceCardComponent } from '../../shared/components/resource-card/resource-card.component';
import { SectionPanelComponent } from '../../shared/components/section-panel/section-panel.component';
import { StatusStateComponent } from '../../shared/components/status-state/status-state.component';
import { MoneyMinorPipe } from '../../shared/pipes/money-minor.pipe';

interface DashboardData {
  summary: SummaryResponse;
  categoriesRes: CategoriesResponse;
  resourcesRes: PaginatedResponse<Resource>;
  requestsRes: PaginatedResponse<ShopRequest>;
}

type DashboardOutcome =
  | { ok: true; data: DashboardData }
  | { ok: false; error: NormalizedApiError };

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    SectionPanelComponent,
    StatusStateComponent,
    ResourceCardComponent,
    MoneyMinorPipe,
  ],
  templateUrl: './dashboard.component.html',
})
export class DashboardComponent {
  readonly catalogState = inject(CatalogStateService);
  readonly shortlist = inject(ShortlistService);
  readonly demoRole = inject(DemoRoleService);
  private readonly shopApi = inject(ShopApiService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private readonly manualReload$ = new Subject<void>();

  readonly loading = signal<boolean>(true);
  readonly error = signal<NormalizedApiError | null>(null);
  readonly recentRequests = signal<readonly ShopRequest[]>([]);

  presetCategoryId = 'cat-01';
  presetMinPriceUah = '50.00';
  presetMaxPriceUah = '600.00';
  presetMinAvailable = 5;

  constructor() {
    merge(toObservable(this.catalogState.resetCounter), this.manualReload$)
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
        }),
        switchMap((): Observable<DashboardOutcome> =>
          forkJoin({
            summary: this.shopApi.getSummary(),
            categoriesRes: this.shopApi.getCategories(),
            resourcesRes: this.shopApi.getResources({
              page: 1,
              pageSize: 100,
              includeInactive: true,
            }),
            requestsRes: this.shopApi.getRequests({
              page: 1,
              pageSize: 5,
              sort: 'createdDesc',
            }),
          }).pipe(
            map((data): DashboardOutcome => ({ ok: true, data })),
            catchError((error: NormalizedApiError): Observable<DashboardOutcome> =>
              of({ ok: false, error })
            )
          )
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((outcome) => {
        this.loading.set(false);
        if (outcome.ok) {
          this.catalogState.setSummary(outcome.data.summary);
          this.catalogState.setCategories(outcome.data.categoriesRes.items);
          this.catalogState.upsertResources(outcome.data.resourcesRes.items);
          this.recentRequests.set(outcome.data.requestsRes.items);

          const cats = outcome.data.categoriesRes.items;
          if (cats.length > 0 && !cats.some((c) => c.id === this.presetCategoryId)) {
            this.presetCategoryId = cats[0]!.id;
          }
        } else {
          this.error.set(outcome.error);
        }
      });
  }

  reload(): void {
    this.manualReload$.next();
  }

  runVariantQuery(): void {
    const minMinor = uahStringToMinor(this.presetMinPriceUah) ?? 5000;
    const maxMinor = uahStringToMinor(this.presetMaxPriceUah) ?? 60000;
    const safeMin = Math.min(minMinor, maxMinor);
    const safeMax = Math.max(minMinor, maxMinor);
    const rawN = Math.trunc(Number(this.presetMinAvailable) || 1);
    const minAvailable = Math.max(1, Math.min(10000, rawN));

    void this.router.navigate(['/catalog'], {
      queryParams: {
        categoryId: this.presetCategoryId || 'cat-01',
        minPriceMinor: safeMin,
        maxPriceMinor: safeMax,
        minAvailable,
        sort: 'priceAsc',
        page: 1,
      },
    });
  }

  removeMissingShortlistIds(): void {
    for (const missingId of this.catalogState.missingShortlistIds()) {
      this.shortlist.remove(missingId);
    }
  }

  getResourceTitle(resourceId: string): string {
    const match = this.catalogState.resources().find((item) => item.id === resourceId);
    return match ? match.title : resourceId;
  }

  formatUtc(iso: string): string {
    return formatUtcTimestamp(iso);
  }
}
