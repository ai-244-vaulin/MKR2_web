import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, ParamMap, Params, Router, RouterLink } from '@angular/router';
import {
  BehaviorSubject,
  catchError,
  combineLatest,
  debounceTime,
  distinctUntilChanged,
  forkJoin,
  map,
  Observable,
  of,
  switchMap,
  tap,
} from 'rxjs';
import {
  NormalizedApiError,
  PaginatedResponse,
  RequestListQuery,
  RequestSort,
  RequestStatus,
  ShopRequest,
} from '../../core/models/shop.models';
import { CatalogStateService } from '../../core/services/catalog-state.service';
import { ShopApiService } from '../../core/services/shop-api.service';
import { formatUtcTimestamp } from '../../core/utils/money-time.utils';
import { SectionPanelComponent } from '../../shared/components/section-panel/section-panel.component';
import { StatusStateComponent } from '../../shared/components/status-state/status-state.component';
import { MoneyMinorPipe } from '../../shared/pipes/money-minor.pipe';
import { customerCodeValidator } from '../../shared/validators/shop.validators';

type RequestsOutcome =
  | { ok: true; data: PaginatedResponse<ShopRequest> }
  | { ok: false; error: NormalizedApiError };

@Component({
  selector: 'app-requests-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    SectionPanelComponent,
    StatusStateComponent,
    MoneyMinorPipe,
  ],
  templateUrl: './requests-page.component.html',
})
export class RequestsPageComponent {
  readonly catalogState = inject(CatalogStateService);
  private readonly shopApi = inject(ShopApiService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private readonly retryTrigger$ = new BehaviorSubject<number>(0);

  readonly loading = signal<boolean>(true);
  readonly error = signal<NormalizedApiError | null>(null);
  readonly currentPage = signal<number>(1);
  readonly cancellingId = signal<string | null>(null);
  readonly actionBanner = signal<{ ok: boolean; text: string } | null>(null);

  readonly pageResult = signal<PaginatedResponse<ShopRequest>>({
    items: [],
    total: 0,
    page: 1,
    pageSize: 10,
  });

  readonly totalPages = computed(() => {
    const res = this.pageResult();
    return Math.max(1, Math.ceil(res.total / Math.max(1, res.pageSize)));
  });

  readonly filterForm = this.fb.group({
    status: this.fb.control<'' | RequestStatus>(''),
    resourceId: this.fb.control(''),
    customerCode: this.fb.control('', [customerCodeValidator(false)]),
    sort: this.fb.control<RequestSort>('createdDesc'),
  });

  constructor() {
    if (this.catalogState.resources().length === 0) {
      this.shopApi
        .getResources({ page: 1, pageSize: 100, includeInactive: true })
        .pipe(
          catchError(() => of(null)),
          takeUntilDestroyed(this.destroyRef)
        )
        .subscribe((res) => {
          if (res) {
            this.catalogState.upsertResources(res.items);
          }
        });
    }

    this.filterForm.valueChanges
      .pipe(
        debounceTime(250),
        map(() => {
          if (!this.filterForm.valid) {
            return null;
          }
          return this.buildRouteParams(1);
        }),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((params) => {
        if (params !== null) {
          void this.router.navigate([], {
            relativeTo: this.route,
            queryParams: params,
          });
        }
      });

    combineLatest([
      this.route.queryParamMap.pipe(
        map((pm) => this.restoreFormAndBuildQuery(pm)),
        distinctUntilChanged((a, b) => JSON.stringify(a) === JSON.stringify(b))
      ),
      this.retryTrigger$,
      toObservable(this.catalogState.resetCounter),
    ])
      .pipe(
        tap(([query]) => {
          this.currentPage.set(query.page ?? 1);
          this.loading.set(true);
          this.error.set(null);
        }),
        switchMap(([query]): Observable<RequestsOutcome> =>
          this.shopApi.getRequests(query).pipe(
            map((data): RequestsOutcome => ({ ok: true, data })),
            catchError((error: NormalizedApiError): Observable<RequestsOutcome> =>
              of({ ok: false, error })
            )
          )
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((outcome) => {
        this.loading.set(false);
        if (outcome.ok) {
          this.pageResult.set(outcome.data);
        } else {
          this.error.set(outcome.error);
        }
      });
  }

  retry(): void {
    this.retryTrigger$.next(this.retryTrigger$.value + 1);
  }

  resetFilters(): void {
    this.filterForm.reset(
      {
        status: '',
        resourceId: '',
        customerCode: '',
        sort: 'createdDesc',
      },
      { emitEvent: false }
    );
    void this.router.navigate([], { relativeTo: this.route, queryParams: {} });
  }

  goToPage(page: number): void {
    if (!this.filterForm.valid) {
      return;
    }
    const safePage = Math.max(1, Math.min(this.totalPages(), page));
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: this.buildRouteParams(safePage),
    });
  }

  onCancelRequest(req: ShopRequest): void {
    if (this.cancellingId()) {
      return;
    }
    this.cancellingId.set(req.id);
    this.actionBanner.set(null);

    this.shopApi
      .cancelRequest(req.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (updatedReq) => {
          this.cancellingId.set(null);
          this.pageResult.update((current) => ({
            ...current,
            items: current.items.map((item) => (item.id === updatedReq.id ? updatedReq : item)),
          }));
          this.syncResourceAndSummary(updatedReq.resourceId);
          this.actionBanner.set({
            ok: true,
            text: `Заявку ${updatedReq.id} скасовано. Повернено ${updatedReq.quantity} од. товару на склад.`,
          });
        },
        error: (err: NormalizedApiError) => {
          this.cancellingId.set(null);
          this.actionBanner.set({
            ok: false,
            text: `Помилка скасування заявки ${req.id} (${err.code}): ${err.message}`,
          });
        },
      });
  }

  getResourceTitle(resourceId: string): string {
    const found = this.catalogState.resources().find((r) => r.id === resourceId);
    return found ? found.title : resourceId;
  }

  formatUtc(iso: string): string {
    return formatUtcTimestamp(iso);
  }

  private syncResourceAndSummary(resourceId: string): void {
    forkJoin({
      resource: this.shopApi.getResourceById(resourceId).pipe(catchError(() => of(null))),
      summary: this.shopApi.getSummary().pipe(catchError(() => of(null))),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(({ resource, summary }) => {
        if (resource) {
          this.catalogState.updateResourceInList(resource);
        }
        if (summary) {
          this.catalogState.setSummary(summary);
        }
      });
  }

  private buildRouteParams(page: number): Params {
    const raw = this.filterForm.getRawValue();
    const params: Params = {};
    if (raw.status) {
      params['status'] = raw.status;
    }
    if (raw.resourceId) {
      params['resourceId'] = raw.resourceId;
    }
    const code = raw.customerCode.trim();
    if (code) {
      params['customerCode'] = code;
    }
    if (raw.sort !== 'createdDesc') {
      params['sort'] = raw.sort;
    }
    if (page >= 1) {
      params['page'] = page;
    }
    return params;
  }

  private restoreFormAndBuildQuery(pm: ParamMap): RequestListQuery {
    const rawStatus = pm.get('status') ?? '';
    let status: '' | RequestStatus = '';
    if (rawStatus === 'Active' || rawStatus === 'Cancelled') {
      status = rawStatus;
    }

    const resourceId = (pm.get('resourceId') ?? '').trim();
    const customerCode = (pm.get('customerCode') ?? '').trim();

    const rawSort = pm.get('sort') ?? 'createdDesc';
    let sort: RequestSort = 'createdDesc';
    if (rawSort === 'createdAsc') {
      sort = 'createdAsc';
    }

    const pageText = pm.get('page') ?? '1';
    let page = 1;
    if (/^(0|[1-9]\d*)$/.test(pageText)) {
      page = Math.max(1, Number(pageText));
    }

    this.filterForm.patchValue(
      {
        status,
        resourceId,
        customerCode,
        sort,
      },
      { emitEvent: false }
    );

    const query: RequestListQuery = {
      sort,
      page,
      pageSize: 10,
    };
    if (status) {
      query.status = status;
    }
    if (resourceId) {
      query.resourceId = resourceId;
    }
    if (customerCode && /^[A-Za-z0-9_-]{2,40}$/.test(customerCode)) {
      query.customerCode = customerCode;
    }
    return query;
  }
}
