import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  catchError,
  combineLatest,
  map,
  Observable,
  of,
  startWith,
  Subject,
  switchMap,
  tap,
} from 'rxjs';
import { NormalizedApiError, Resource } from '../../core/models/shop.models';
import { CatalogStateService } from '../../core/services/catalog-state.service';
import { DemoRoleService } from '../../core/services/demo-role.service';
import { ShopApiService } from '../../core/services/shop-api.service';
import { ShortlistService } from '../../core/services/shortlist.service';
import { SectionPanelComponent } from '../../shared/components/section-panel/section-panel.component';
import { StatusStateComponent } from '../../shared/components/status-state/status-state.component';
import { StockHighlightDirective } from '../../shared/directives/stock-highlight.directive';
import { MoneyMinorPipe } from '../../shared/pipes/money-minor.pipe';

type ResourceOutcome =
  | { ok: true; item: Resource }
  | { ok: false; error: NormalizedApiError };

@Component({
  selector: 'app-resource-detail',
  standalone: true,
  imports: [
    RouterLink,
    SectionPanelComponent,
    StatusStateComponent,
    MoneyMinorPipe,
    StockHighlightDirective,
  ],
  templateUrl: './resource-detail.component.html',
})
export class ResourceDetailComponent {
  readonly catalogState = inject(CatalogStateService);
  readonly shortlist = inject(ShortlistService);
  readonly demoRole = inject(DemoRoleService);
  private readonly shopApi = inject(ShopApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  private readonly reload$ = new Subject<void>();

  readonly loading = signal<boolean>(true);
  readonly error = signal<NormalizedApiError | null>(null);
  readonly resource = signal<Resource | null>(null);
  readonly archiving = signal<boolean>(false);
  readonly archiveFeedback = signal<{ ok: boolean; code?: string; message: string } | null>(null);

  constructor() {
    if (this.catalogState.categories().length === 0) {
      this.shopApi
        .getCategories()
        .pipe(
          catchError(() => of({ items: [] })),
          takeUntilDestroyed(this.destroyRef)
        )
        .subscribe((res) => {
          if (res.items.length > 0) {
            this.catalogState.setCategories(res.items);
          }
        });
    }

    combineLatest([
      this.route.paramMap.pipe(map((pm) => pm.get('id') ?? '')),
      this.reload$.pipe(startWith(undefined)),
    ])
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
          this.archiveFeedback.set(null);
        }),
        switchMap(([id]): Observable<ResourceOutcome> =>
          this.shopApi.getResourceById(id).pipe(
            map((item): ResourceOutcome => ({ ok: true, item })),
            catchError((error: NormalizedApiError): Observable<ResourceOutcome> =>
              of({ ok: false, error })
            )
          )
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((outcome) => {
        this.loading.set(false);
        if (outcome.ok) {
          this.resource.set(outcome.item);
          this.catalogState.updateResourceInList(outcome.item);
        } else {
          this.resource.set(null);
          this.error.set(outcome.error);
        }
      });
  }

  reload(): void {
    this.reload$.next();
  }

  onArchive(item: Resource): void {
    if (this.archiving()) {
      return;
    }
    this.archiving.set(true);
    this.archiveFeedback.set(null);

    this.shopApi
      .archiveResource(item.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.archiving.set(false);
          this.resource.set(updated);
          this.catalogState.updateResourceInList(updated);
          this.archiveFeedback.set({
            ok: true,
            message: `Товар «${updated.title}» архівовано (версія v${updated.version}).`,
          });
        },
        error: (err: NormalizedApiError) => {
          this.archiving.set(false);
          let explanation = `${err.message} (${err.code})`;
          if (err.code === 'ACTIVE_REQUESTS') {
            explanation =
              'Неможливо архівувати товар, поки існують активні заявки (409 ACTIVE_REQUESTS). Спочатку скасуйте активні заявки.';
          }
          this.archiveFeedback.set({
            ok: false,
            code: err.code,
            message: explanation,
          });
        },
      });
  }
}
