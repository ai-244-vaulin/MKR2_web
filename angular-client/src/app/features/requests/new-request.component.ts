import { Component, computed, DestroyRef, ElementRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { catchError, forkJoin, of } from 'rxjs';
import { NormalizedApiError, Resource } from '../../core/models/shop.models';
import { CatalogStateService } from '../../core/services/catalog-state.service';
import { ShopApiService } from '../../core/services/shop-api.service';
import { generateIdempotencyKey } from '../../core/utils/money-time.utils';
import { SectionPanelComponent } from '../../shared/components/section-panel/section-panel.component';
import { StatusStateComponent } from '../../shared/components/status-state/status-state.component';
import { StockHighlightDirective } from '../../shared/directives/stock-highlight.directive';
import { MoneyMinorPipe } from '../../shared/pipes/money-minor.pipe';
import {
  customerCodeValidator,
  safeIntegerRangeValidator,
} from '../../shared/validators/shop.validators';

@Component({
  selector: 'app-new-request',
  standalone: true,
  imports: [
    ReactiveFormsModule,
    RouterLink,
    SectionPanelComponent,
    StatusStateComponent,
    MoneyMinorPipe,
    StockHighlightDirective,
  ],
  templateUrl: './new-request.component.html',
})
export class NewRequestComponent {
  readonly catalogState = inject(CatalogStateService);
  private readonly shopApi = inject(ShopApiService);
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly hostEl = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly loadingCatalog = signal<boolean>(true);
  readonly loadError = signal<NormalizedApiError | null>(null);
  readonly allResources = signal<readonly Resource[]>([]);

  readonly submitting = signal<boolean>(false);
  readonly submitError = signal<NormalizedApiError | null>(null);
  readonly idempotencyKey = signal<string>(generateIdempotencyKey());

  private lockedPayloadFingerprint: string | null = null;

  readonly bookingForm = this.fb.group({
    resourceId: this.fb.control('', [Validators.required]),
    quantity: this.fb.control(1, [safeIntegerRangeValidator(1, 10000, true)]),
    customerCode: this.fb.control('DEMO-001', [customerCodeValidator(true)]),
  });

  private readonly formValue = toSignal(this.bookingForm.valueChanges, {
    initialValue: this.bookingForm.getRawValue(),
  });

  readonly selectedResource = computed<Resource | null>(() => {
    const id = this.formValue().resourceId;
    if (!id) {
      return null;
    }
    return this.allResources().find((item) => item.id === id) ?? null;
  });

  readonly validQuantity = computed<number>(() => {
    const raw = Number(this.formValue().quantity);
    if (!Number.isSafeInteger(raw) || raw < 1) {
      return 0;
    }
    return Math.min(raw, 10_000);
  });

  readonly previewTotalMinor = computed<number>(() => {
    const res = this.selectedResource();
    if (!res) {
      return 0;
    }
    return res.priceMinor * this.validQuantity();
  });

  readonly availabilityWarning = computed<string | null>(() => {
    const res = this.selectedResource();
    if (!res) {
      return null;
    }
    if (!res.isActive) {
      return 'Обраний товар архівовано. Сервер відхилить заявку з кодом 409 RESOURCE_ARCHIVED.';
    }
    const qty = this.validQuantity();
    if (qty > res.available) {
      return `Вказана кількість (${qty} од.) перевищує вільний залишок (${res.available} од.).`;
    }
    return null;
  });

  constructor() {
    this.loadInitialData();

    this.route.queryParamMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const preselectedId = params.get('resourceId');
      if (preselectedId && preselectedId !== this.bookingForm.controls.resourceId.value) {
        this.bookingForm.controls.resourceId.setValue(preselectedId);
      }
    });

    this.bookingForm.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
      const currentFingerprint = this.computeFingerprint();
      if (
        this.lockedPayloadFingerprint !== null &&
        currentFingerprint !== this.lockedPayloadFingerprint
      ) {
        this.lockedPayloadFingerprint = null;
        this.idempotencyKey.set(generateIdempotencyKey());
      }
    });
  }

  loadInitialData(): void {
    this.loadingCatalog.set(true);
    this.loadError.set(null);

    forkJoin({
      categoriesRes: this.shopApi.getCategories(),
      resourcesRes: this.shopApi.getResources({
        page: 1,
        pageSize: 100,
        includeInactive: true,
        sort: 'title',
      }),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ categoriesRes, resourcesRes }) => {
          this.loadingCatalog.set(false);
          this.catalogState.setCategories(categoriesRes.items);
          this.catalogState.upsertResources(resourcesRes.items);
          this.allResources.set(resourcesRes.items);

          if (!this.bookingForm.controls.resourceId.value) {
            const firstAvailable = resourcesRes.items.find((r) => r.isActive && r.available > 0);
            if (firstAvailable) {
              this.bookingForm.controls.resourceId.setValue(firstAvailable.id);
            }
          }
        },
        error: (err: NormalizedApiError) => {
          this.loadingCatalog.set(false);
          this.loadError.set(err);
        },
      });
  }

  onSubmit(): void {
    if (this.submitting()) {
      return;
    }
    this.bookingForm.markAllAsTouched();
    if (this.bookingForm.invalid) {
      this.focusFirstInvalid();
      return;
    }

    const raw = this.bookingForm.getRawValue();
    const payload = {
      resourceId: raw.resourceId.trim(),
      quantity: Number(raw.quantity),
      customerCode: raw.customerCode.trim(),
    };

    this.lockedPayloadFingerprint = JSON.stringify(payload);
    this.submitting.set(true);
    this.submitError.set(null);

    this.shopApi
      .createRequest(payload, this.idempotencyKey())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (result) => {
          this.submitting.set(false);
          this.refreshResourceAfterMutation(payload.resourceId);
          const createdFlag = result.replayed ? 'replayed' : '1';
          void this.router.navigate(['/requests', result.item.id], {
            queryParams: { created: createdFlag },
          });
        },
        error: (err: NormalizedApiError) => {
          this.submitting.set(false);
          this.submitError.set(err);
          this.applyServerFieldErrors(err.fields);

          // При помилці 400/409 оновлюємо залишок товару та ключ; при 500/мережі зберігаємо ключ для безпечного повтору
          if (!err.isNetworkError && err.status > 0 && err.status < 500) {
            this.lockedPayloadFingerprint = null;
            this.idempotencyKey.set(generateIdempotencyKey());
            if (payload.resourceId) {
              this.refreshResourceAfterMutation(payload.resourceId);
            }
          }
          this.focusFirstInvalid();
        },
      });
  }

  private refreshResourceAfterMutation(resourceId: string): void {
    this.shopApi
      .getResourceById(resourceId)
      .pipe(
        catchError(() => of(null)),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((fresh) => {
        if (fresh) {
          this.catalogState.updateResourceInList(fresh);
          this.allResources.update((list) =>
            list.map((item) => (item.id === fresh.id ? fresh : item))
          );
        }
      });
  }

  private applyServerFieldErrors(fields: Record<string, string>): void {
    const resourceErr = fields['resourceId'];
    if (resourceErr) {
      const ctrl = this.bookingForm.controls.resourceId;
      ctrl.setErrors({ ...(ctrl.errors ?? {}), serverError: resourceErr });
    }
    const qtyErr = fields['quantity'];
    if (qtyErr) {
      const ctrl = this.bookingForm.controls.quantity;
      ctrl.setErrors({ ...(ctrl.errors ?? {}), serverError: qtyErr });
    }
    const codeErr = fields['customerCode'];
    if (codeErr) {
      const ctrl = this.bookingForm.controls.customerCode;
      ctrl.setErrors({ ...(ctrl.errors ?? {}), serverError: codeErr });
    }
  }

  private computeFingerprint(): string {
    const raw = this.bookingForm.getRawValue();
    return JSON.stringify({
      resourceId: raw.resourceId.trim(),
      quantity: Number(raw.quantity),
      customerCode: raw.customerCode.trim(),
    });
  }

  private focusFirstInvalid(): void {
    setTimeout(() => {
      const el = this.hostEl.nativeElement.querySelector<HTMLElement>(
        'select.ng-invalid, input.ng-invalid'
      );
      el?.focus();
    }, 0);
  }
}
