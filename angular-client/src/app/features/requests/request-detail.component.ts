import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  catchError,
  combineLatest,
  forkJoin,
  map,
  Observable,
  of,
  startWith,
  Subject,
  switchMap,
  tap,
} from 'rxjs';
import { NormalizedApiError, Resource, ShopRequest } from '../../core/models/shop.models';
import { CatalogStateService } from '../../core/services/catalog-state.service';
import { ShopApiService } from '../../core/services/shop-api.service';
import { formatUtcTimestamp } from '../../core/utils/money-time.utils';
import { SectionPanelComponent } from '../../shared/components/section-panel/section-panel.component';
import { StatusStateComponent } from '../../shared/components/status-state/status-state.component';
import { MoneyMinorPipe } from '../../shared/pipes/money-minor.pipe';

type RequestDetailOutcome =
  | { ok: true; reqItem: ShopRequest; resItem: Resource | null }
  | { ok: false; error: NormalizedApiError };

@Component({
  selector: 'app-request-detail',
  standalone: true,
  imports: [RouterLink, SectionPanelComponent, StatusStateComponent, MoneyMinorPipe],
  templateUrl: './request-detail.component.html',
})
export class RequestDetailComponent {
  private readonly shopApi = inject(ShopApiService);
  private readonly catalogState = inject(CatalogStateService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);

  private readonly reload$ = new Subject<void>();

  readonly loading = signal<boolean>(true);
  readonly error = signal<NormalizedApiError | null>(null);
  readonly request = signal<ShopRequest | null>(null);
  readonly linkedResource = signal<Resource | null>(null);
  readonly cancelling = signal<boolean>(false);
  readonly cancelFeedback = signal<{ ok: boolean; text: string } | null>(null);
  readonly createdBanner = signal<string | null>(null);

  constructor() {
    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((qp) => {
      const created = qp.get('created');
      if (created === '1') {
        this.createdBanner.set('Заявку на один товар створено.');
      } else if (created === 'replayed') {
        this.createdBanner.set(
          'Відповідь повернуто за збереженим Idempotency-Key (Idempotency-Replayed: true) без повторного списання залишку.'
        );
      }
    });

    combineLatest([
      this.route.paramMap.pipe(map((pm) => pm.get('id') ?? '')),
      this.reload$.pipe(startWith(undefined)),
    ])
      .pipe(
        tap(() => {
          this.loading.set(true);
          this.error.set(null);
        }),
        switchMap(([id]): Observable<RequestDetailOutcome> =>
          this.shopApi.getRequestById(id).pipe(
            switchMap((reqItem): Observable<RequestDetailOutcome> =>
              this.shopApi.getResourceById(reqItem.resourceId).pipe(
                catchError(() => of(null)),
                map((resItem): RequestDetailOutcome => ({ ok: true, reqItem, resItem }))
              )
            ),
            catchError((error: NormalizedApiError): Observable<RequestDetailOutcome> =>
              of({ ok: false, error })
            )
          )
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((outcome) => {
        this.loading.set(false);
        if (outcome.ok) {
          this.request.set(outcome.reqItem);
          this.linkedResource.set(outcome.resItem);
          if (outcome.resItem) {
            this.catalogState.updateResourceInList(outcome.resItem);
          }
        } else {
          this.request.set(null);
          this.error.set(outcome.error);
        }
      });
  }

  reload(): void {
    this.reload$.next();
  }

  onCancel(req: ShopRequest): void {
    if (this.cancelling()) {
      return;
    }
    this.cancelling.set(true);
    this.cancelFeedback.set(null);

    this.shopApi
      .cancelRequest(req.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updated) => {
          this.cancelling.set(false);
          this.request.set(updated);
          this.cancelFeedback.set({
            ok: true,
            text: `Заявку ${updated.id} скасовано. Вільний залишок товару збільшено на ${updated.quantity} од.`,
          });
          forkJoin({
            res: this.shopApi.getResourceById(updated.resourceId).pipe(catchError(() => of(null))),
            summary: this.shopApi.getSummary().pipe(catchError(() => of(null))),
          })
            .pipe(takeUntilDestroyed(this.destroyRef))
            .subscribe(({ res, summary }) => {
              if (res) {
                this.linkedResource.set(res);
                this.catalogState.updateResourceInList(res);
              }
              if (summary) {
                this.catalogState.setSummary(summary);
              }
            });
        },
        error: (err: NormalizedApiError) => {
          this.cancelling.set(false);
          this.cancelFeedback.set({
            ok: false,
            text: `Помилка скасування заявки (${err.code}): ${err.message}`,
          });
        },
      });
  }

  formatUtc(iso: string): string {
    return formatUtcTimestamp(iso);
  }
}
