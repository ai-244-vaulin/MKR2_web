import { Component, computed, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toObservable } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, ParamMap, Params, Router, RouterLink } from '@angular/router';
import {
  BehaviorSubject,
  catchError,
  combineLatest,
  debounceTime,
  distinctUntilChanged,
  map,
  Observable,
  of,
  switchMap,
  tap,
} from 'rxjs';
import {
  NormalizedApiError,
  PaginatedResponse,
  Resource,
  ResourceFieldFilterName,
  ResourceListQuery,
  ResourceSort,
} from '../../core/models/shop.models';
import { CatalogStateService } from '../../core/services/catalog-state.service';
import { DemoRoleService } from '../../core/services/demo-role.service';
import { ShopApiService } from '../../core/services/shop-api.service';
import { ShortlistService } from '../../core/services/shortlist.service';
import { minorToUahInput, uahStringToMinor } from '../../core/utils/money-time.utils';
import { ResourceCardComponent } from '../../shared/components/resource-card/resource-card.component';
import { SectionPanelComponent } from '../../shared/components/section-panel/section-panel.component';
import { StatusStateComponent } from '../../shared/components/status-state/status-state.component';
import {
  detailPairValidator,
  priceRangeValidator,
  safeIntegerRangeValidator,
  uahPriceValidator,
} from '../../shared/validators/shop.validators';

const ALLOWED_SORTS: readonly ResourceSort[] = ['title', 'priceAsc', 'priceDesc'];
const ALLOWED_FIELDS: readonly ResourceFieldFilterName[] = ['sku', 'brand'];

type CatalogOutcome =
  | { ok: true; data: PaginatedResponse<Resource> }
  | { ok: false; error: NormalizedApiError };

@Component({
  selector: 'app-catalog-page',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    SectionPanelComponent,
    StatusStateComponent,
    ResourceCardComponent,
  ],
  templateUrl: './catalog-page.component.html',
})
export class CatalogPageComponent {
  readonly catalogState = inject(CatalogStateService);
  readonly shortlist = inject(ShortlistService);
  readonly demoRole = inject(DemoRoleService);
  private readonly shopApi = inject(ShopApiService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);

  private readonly retryTrigger$ = new BehaviorSubject<number>(0);

  readonly diagDelayMs = signal<number>(0);
  readonly diagFail500 = signal<boolean>(false);

  readonly loading = signal<boolean>(true);
  readonly error = signal<NormalizedApiError | null>(null);
  readonly currentPage = signal<number>(1);
  readonly pageResult = signal<PaginatedResponse<Resource>>({
    items: [],
    total: 0,
    page: 1,
    pageSize: 8,
  });

  readonly totalPages = computed(() => {
    const res = this.pageResult();
    return Math.max(1, Math.ceil(res.total / Math.max(1, res.pageSize)));
  });

  readonly filterForm = this.fb.group(
    {
      q: this.fb.control('', [Validators.maxLength(120)]),
      categoryId: this.fb.control(''),
      minPriceUah: this.fb.control('', [uahPriceValidator(false)]),
      maxPriceUah: this.fb.control('', [uahPriceValidator(false)]),
      minAvailable: this.fb.control('', [safeIntegerRangeValidator(0, 10000, false)]),
      detailField: this.fb.control<'' | ResourceFieldFilterName>(''),
      detailValue: this.fb.control('', [Validators.maxLength(120)]),
      includeInactive: this.fb.control(false),
      sort: this.fb.control<ResourceSort>('title'),
      pageSize: this.fb.control<number>(8),
    },
    {
      validators: [
        priceRangeValidator('minPriceUah', 'maxPriceUah'),
        detailPairValidator('detailField', 'detailValue'),
      ],
    }
  );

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

    this.filterForm.valueChanges
      .pipe(
        debounceTime(250),
        map(() => {
          if (!this.filterForm.valid) {
            return null;
          }
          return this.buildCleanRouteQueryParams(1);
        }),
        distinctUntilChanged((prev, curr) => JSON.stringify(prev) === JSON.stringify(curr)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((queryParams) => {
        if (queryParams !== null) {
          void this.router.navigate([], {
            relativeTo: this.route,
            queryParams,
          });
        }
      });

    combineLatest([
      this.route.queryParamMap.pipe(
        map((paramMap) => this.restoreFormAndBuildQuery(paramMap)),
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
        switchMap(([baseQuery]): Observable<CatalogOutcome> => {
          const effectiveQuery: ResourceListQuery = { ...baseQuery };
          if (this.diagDelayMs() > 0) {
            effectiveQuery.delayMs = this.diagDelayMs();
          }
          if (this.diagFail500()) {
            effectiveQuery.fail = 500;
          }

          return this.shopApi.getResources(effectiveQuery).pipe(
            map((data): CatalogOutcome => ({ ok: true, data })),
            // catchError всередині switchMap, щоб потік не завершувався після помилки HTTP
            catchError((error: NormalizedApiError): Observable<CatalogOutcome> =>
              of({ ok: false, error })
            )
          );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((outcome) => {
        this.loading.set(false);
        if (outcome.ok) {
          this.error.set(null);
          this.pageResult.set(outcome.data);
          this.catalogState.upsertResources(outcome.data.items);
        } else {
          this.error.set(outcome.error);
        }
      });
  }

  applyVariantPreset(): void {
    let chosenCategory = this.filterForm.controls.categoryId.value;
    if (!chosenCategory) {
      chosenCategory = this.catalogState.categories()[0]?.id ?? 'cat-01';
    }

    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {
        categoryId: chosenCategory,
        minPriceMinor: 5000,
        maxPriceMinor: 60000,
        minAvailable: 5,
        sort: 'priceAsc',
        page: 1,
      },
    });
  }

  resetFilters(): void {
    this.filterForm.reset(
      {
        q: '',
        categoryId: '',
        minPriceUah: '',
        maxPriceUah: '',
        minAvailable: '',
        detailField: '',
        detailValue: '',
        includeInactive: false,
        sort: 'title',
        pageSize: 8,
      },
      { emitEvent: false }
    );
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: {},
    });
  }

  goToPage(targetPage: number): void {
    if (!this.filterForm.valid) {
      return;
    }
    const clamped = Math.max(1, Math.min(this.totalPages(), targetPage));
    const queryParams = this.buildCleanRouteQueryParams(clamped);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams,
    });
  }

  retrySearch(): void {
    this.retryTrigger$.next(this.retryTrigger$.value + 1);
  }

  onChangeDiagDelay(event: Event): void {
    const raw = event.target instanceof HTMLSelectElement ? event.target.value : '0';
    const parsed = Number(raw);
    if (Number.isSafeInteger(parsed) && parsed >= 0) {
      this.diagDelayMs.set(parsed);
    } else {
      this.diagDelayMs.set(0);
    }
  }

  onToggleDiagFail(event: Event): void {
    const checked = event.target instanceof HTMLInputElement ? event.target.checked : false;
    this.diagFail500.set(checked);
  }

  private buildCleanRouteQueryParams(page: number): Params {
    const raw = this.filterForm.getRawValue();
    const params: Params = {};

    const trimmedQ = raw.q.trim();
    if (trimmedQ) {
      params['q'] = trimmedQ;
    }
    if (raw.categoryId) {
      params['categoryId'] = raw.categoryId;
    }

    const minMinor = uahStringToMinor(raw.minPriceUah);
    if (minMinor !== null) {
      params['minPriceMinor'] = minMinor;
    }
    const maxMinor = uahStringToMinor(raw.maxPriceUah);
    if (maxMinor !== null) {
      params['maxPriceMinor'] = maxMinor;
    }

    const minAvailText = String(raw.minAvailable ?? '').trim();
    if (minAvailText !== '' && /^(0|[1-9]\d*)$/.test(minAvailText)) {
      const minAvail = Number(minAvailText);
      if (minAvail > 0) {
        params['minAvailable'] = minAvail;
      }
    }

    const detailVal = raw.detailValue.trim();
    if (raw.detailField && detailVal) {
      params['field'] = raw.detailField;
      params['value'] = detailVal;
    }

    if (raw.includeInactive) {
      params['includeInactive'] = 'true';
    }
    if (raw.sort && raw.sort !== 'title') {
      params['sort'] = raw.sort;
    }
    if (raw.pageSize && Number(raw.pageSize) !== 8) {
      params['pageSize'] = Number(raw.pageSize);
    }
    if (page >= 1) {
      params['page'] = page;
    }

    return params;
  }

  private restoreFormAndBuildQuery(paramMap: ParamMap): ResourceListQuery {
    const q = (paramMap.get('q') ?? '').trim();
    const categoryId = (paramMap.get('categoryId') ?? '').trim();

    const minMinorParam = this.parseNonNegativeInt(paramMap.get('minPriceMinor'), 0, 100_000_000);
    const maxMinorParam = this.parseNonNegativeInt(paramMap.get('maxPriceMinor'), 0, 100_000_000);
    const minAvailParam = this.parseNonNegativeInt(paramMap.get('minAvailable'), 0, 10_000);

    const rawField = paramMap.get('field') ?? '';
    let detailField: '' | ResourceFieldFilterName = '';
    if ((ALLOWED_FIELDS as readonly string[]).includes(rawField)) {
      detailField = rawField as ResourceFieldFilterName;
    }
    const detailValue = detailField ? (paramMap.get('value') ?? '').trim() : '';

    const includeInactive = paramMap.get('includeInactive') === 'true';

    const rawSort = paramMap.get('sort') ?? 'title';
    let sort: ResourceSort = 'title';
    if ((ALLOWED_SORTS as readonly string[]).includes(rawSort)) {
      sort = rawSort as ResourceSort;
    }

    const pageSize = this.parseNonNegativeInt(paramMap.get('pageSize'), 1, 100) ?? 8;
    const page = this.parseNonNegativeInt(paramMap.get('page'), 1, 1_000_000) ?? 1;

    // Не перезаписуємо текст поля ціни, якщо поточне введене значення вже дає ті самі копійки
    let nextMinUah = '';
    if (minMinorParam !== null) {
      const currentMin = uahStringToMinor(this.filterForm.controls.minPriceUah.value);
      if (currentMin === minMinorParam) {
        nextMinUah = this.filterForm.controls.minPriceUah.value;
      } else {
        nextMinUah = minorToUahInput(minMinorParam);
      }
    }

    let nextMaxUah = '';
    if (maxMinorParam !== null) {
      const currentMax = uahStringToMinor(this.filterForm.controls.maxPriceUah.value);
      if (currentMax === maxMinorParam) {
        nextMaxUah = this.filterForm.controls.maxPriceUah.value;
      } else {
        nextMaxUah = minorToUahInput(maxMinorParam);
      }
    }

    let nextMinAvail = '';
    if (minAvailParam !== null) {
      nextMinAvail = String(minAvailParam);
    }

    this.filterForm.patchValue(
      {
        q,
        categoryId,
        minPriceUah: nextMinUah,
        maxPriceUah: nextMaxUah,
        minAvailable: nextMinAvail,
        detailField,
        detailValue,
        includeInactive,
        sort,
        pageSize,
      },
      { emitEvent: false }
    );

    const query: ResourceListQuery = {
      sort,
      page,
      pageSize,
    };

    if (q) {
      query.q = q;
    }
    if (categoryId) {
      query.categoryId = categoryId;
    }
    if (minMinorParam !== null && (maxMinorParam === null || minMinorParam <= maxMinorParam)) {
      query.minPriceMinor = minMinorParam;
    }
    if (maxMinorParam !== null && (minMinorParam === null || minMinorParam <= maxMinorParam)) {
      query.maxPriceMinor = maxMinorParam;
    }
    if (minAvailParam !== null && minAvailParam > 0) {
      query.minAvailable = minAvailParam;
    }
    if (detailField && detailValue) {
      query.field = detailField;
      query.value = detailValue;
    }
    if (includeInactive) {
      query.includeInactive = true;
    }

    return query;
  }

  private parseNonNegativeInt(raw: string | null, min: number, max: number): number | null {
    if (raw === null || !/^(0|[1-9]\d*)$/.test(raw.trim())) {
      return null;
    }
    const num = Number(raw.trim());
    if (!Number.isSafeInteger(num) || num < min || num > max) {
      return null;
    }
    return num;
  }
}
