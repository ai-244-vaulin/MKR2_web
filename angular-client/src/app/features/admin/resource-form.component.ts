import { Component, DestroyRef, ElementRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormArray,
  FormControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { forkJoin, Observable } from 'rxjs';
import { HasUnsavedChanges } from '../../core/guards/unsaved-changes.guard';
import {
  Category,
  CreateResourcePayload,
  NormalizedApiError,
  PatchResourcePayload,
  Resource,
} from '../../core/models/shop.models';
import { CatalogLookupsResolved } from '../../core/resolvers/catalog-lookups.resolver';
import { CatalogStateService } from '../../core/services/catalog-state.service';
import { ShopApiService } from '../../core/services/shop-api.service';
import { minorToUahInput, uahStringToMinor } from '../../core/utils/money-time.utils';
import { SectionPanelComponent } from '../../shared/components/section-panel/section-panel.component';
import { StatusStateComponent } from '../../shared/components/status-state/status-state.component';
import {
  brandValidator,
  safeIntegerRangeValidator,
  skuValidator,
  tagItemValidator,
  tagsArrayValidator,
  trimmedDescriptionValidator,
  trimmedTitleValidator,
  uahPriceValidator,
} from '../../shared/validators/shop.validators';

@Component({
  selector: 'app-resource-form',
  standalone: true,
  imports: [ReactiveFormsModule, RouterLink, SectionPanelComponent, StatusStateComponent],
  templateUrl: './resource-form.component.html',
})
export class ResourceFormComponent implements HasUnsavedChanges {
  private readonly fb = inject(NonNullableFormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly shopApi = inject(ShopApiService);
  private readonly catalogState = inject(CatalogStateService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly hostEl = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly categories = signal<readonly Category[]>([]);
  readonly lookupsError = signal<NormalizedApiError | null>(null);

  readonly editResourceId = signal<string | null>(null);
  readonly isEditMode = signal<boolean>(false);
  readonly loadedVersion = signal<number | null>(null);

  readonly loadingResource = signal<boolean>(false);
  readonly resourceLoadError = signal<NormalizedApiError | null>(null);

  readonly saving = signal<boolean>(false);
  readonly submitError = signal<NormalizedApiError | null>(null);
  readonly versionConflict = signal<boolean>(false);

  private savedSuccessfully = false;

  readonly form = this.fb.group({
    title: this.fb.control('', [trimmedTitleValidator()]),
    description: this.fb.control('', [trimmedDescriptionValidator()]),
    categoryId: this.fb.control('', [Validators.required]),
    priceUah: this.fb.control('100.00', [uahPriceValidator(true)]),
    available: this.fb.control(5, [safeIntegerRangeValidator(0, 10000, true)]),
    isActive: this.fb.control(true),
    details: this.fb.group({
      sku: this.fb.control('', [skuValidator()]),
      brand: this.fb.control('', [brandValidator()]),
    }),
    tags: this.fb.array<FormControl<string>>([], { validators: [tagsArrayValidator(5)] }),
  });

  get tagsArray(): FormArray<FormControl<string>> {
    return this.form.controls.tags;
  }

  constructor() {
    // Дані категорій і meta вже підготовлені через catalogLookupsResolver
    const resolved = this.route.snapshot.data['lookups'] as CatalogLookupsResolved | undefined;
    if (resolved) {
      this.categories.set(resolved.categories);
      this.lookupsError.set(resolved.error);
    } else {
      this.categories.set(this.catalogState.categories());
    }

    const idParam = this.route.snapshot.paramMap.get('id');
    if (idParam) {
      this.editResourceId.set(idParam);
      this.isEditMode.set(true);
      this.loadEditableResource();
    } else {
      const firstCat = this.categories()[0]?.id ?? '';
      if (firstCat) {
        this.form.controls.categoryId.setValue(firstCat, { emitEvent: false });
      }
      this.form.markAsPristine();
    }
  }

  hasUnsavedChanges(): boolean {
    return !this.savedSuccessfully && this.form.dirty;
  }

  formSubtitle(): string {
    if (this.isEditMode() && this.loadedVersion() !== null) {
      return `Поточна версія для PATCH (expectedVersion): v${this.loadedVersion()}`;
    }
    return 'Заповніть обов’язкові поля товару (Артикул SKU та Бренд)';
  }

  submitButtonLabel(): string {
    if (this.saving()) {
      return 'Збереження...';
    }
    if (this.isEditMode()) {
      return 'Зберегти зміни';
    }
    return 'Створити товар';
  }

  cancelLink(): string[] {
    const id = this.editResourceId();
    if (this.isEditMode() && id) {
      return ['/resources', id];
    }
    return ['/catalog'];
  }

  addTag(initialValue = ''): void {
    if (this.tagsArray.length >= 5) {
      return;
    }
    const ctrl = this.fb.control(initialValue, [tagItemValidator()]);
    this.tagsArray.push(ctrl);
    this.tagsArray.updateValueAndValidity();
    this.form.markAsDirty();
  }

  removeTag(index: number): void {
    if (index < 0 || index >= this.tagsArray.length) {
      return;
    }
    this.tagsArray.removeAt(index);
    this.tagsArray.updateValueAndValidity();
    this.form.markAsDirty();
  }

  reloadLookupsManually(): void {
    this.lookupsError.set(null);
    forkJoin({
      categoriesRes: this.shopApi.getCategories(),
      meta: this.shopApi.getMeta(),
    })
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: ({ categoriesRes, meta }) => {
          this.catalogState.setCategories(categoriesRes.items);
          this.catalogState.setMeta(meta);
          this.categories.set(categoriesRes.items);
          if (!this.form.controls.categoryId.value && categoriesRes.items[0]) {
            this.form.controls.categoryId.setValue(categoriesRes.items[0].id, {
              emitEvent: false,
            });
          }
        },
        error: (err: NormalizedApiError) => {
          this.lookupsError.set(err);
        },
      });
  }

  loadEditableResource(): void {
    const id = this.editResourceId();
    if (!id) {
      return;
    }
    this.loadingResource.set(true);
    this.resourceLoadError.set(null);

    this.shopApi
      .getResourceById(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (resource) => {
          this.loadingResource.set(false);
          this.applyResourceToForm(resource);
        },
        error: (err: NormalizedApiError) => {
          this.loadingResource.set(false);
          this.resourceLoadError.set(err);
        },
      });
  }

  reconcileVersionKeepDraft(): void {
    const id = this.editResourceId();
    if (!id) {
      return;
    }
    this.shopApi
      .getResourceById(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (fresh) => {
          this.loadedVersion.set(fresh.version);
          this.catalogState.updateResourceInList(fresh);
          this.versionConflict.set(false);
          this.submitError.set(null);
        },
        error: (err: NormalizedApiError) => {
          this.submitError.set(err);
        },
      });
  }

  overwriteFormWithServer(): void {
    const id = this.editResourceId();
    if (!id) {
      return;
    }
    this.shopApi
      .getResourceById(id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (fresh) => {
          this.applyResourceToForm(fresh);
          this.catalogState.updateResourceInList(fresh);
          this.versionConflict.set(false);
          this.submitError.set(null);
        },
        error: (err: NormalizedApiError) => {
          this.submitError.set(err);
        },
      });
  }

  onSubmit(): void {
    if (this.saving()) {
      return;
    }
    this.form.markAllAsTouched();
    for (const ctrl of this.tagsArray.controls) {
      ctrl.markAsTouched();
    }

    if (this.form.invalid) {
      this.focusFirstInvalidField();
      return;
    }

    const raw = this.form.getRawValue();
    const priceMinor = uahStringToMinor(raw.priceUah);
    if (priceMinor === null) {
      this.form.controls.priceUah.setErrors({ invalidPriceUah: true });
      this.focusFirstInvalidField();
      return;
    }

    const basePayload: CreateResourcePayload = {
      categoryId: raw.categoryId.trim(),
      title: raw.title.trim(),
      description: raw.description.trim(),
      priceMinor,
      available: Number(raw.available),
      isActive: Boolean(raw.isActive),
      tags: raw.tags.map((t) => t.trim()),
      details: {
        sku: raw.details.sku.trim(),
        brand: raw.details.brand.trim(),
      },
    };

    this.saving.set(true);
    this.submitError.set(null);
    this.versionConflict.set(false);

    const id = this.editResourceId();
    let request$: Observable<Resource>;
    if (this.isEditMode() && id) {
      const patchPayload: PatchResourcePayload = {
        ...basePayload,
        expectedVersion: this.loadedVersion() ?? 1,
      };
      request$ = this.shopApi.patchResource(id, patchPayload);
    } else {
      request$ = this.shopApi.createResource(basePayload);
    }

    request$.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (saved) => {
        this.saving.set(false);
        this.savedSuccessfully = true;
        this.applyResourceToForm(saved);
        this.catalogState.updateResourceInList(saved);
        void this.router.navigate(['/resources', saved.id]);
      },
      error: (err: NormalizedApiError) => {
        this.saving.set(false);
        this.submitError.set(err);
        if (err.code === 'VERSION_CONFLICT') {
          this.versionConflict.set(true);
        }
        this.mapServerFieldErrors(err.fields);
        this.focusFirstInvalidField();
      },
    });
  }

  private applyResourceToForm(resource: Resource): void {
    this.loadedVersion.set(resource.version);
    this.tagsArray.clear({ emitEvent: false });
    for (const tag of resource.tags) {
      this.tagsArray.push(this.fb.control(tag, [tagItemValidator()]), { emitEvent: false });
    }
    this.form.reset(
      {
        title: resource.title,
        description: resource.description,
        categoryId: resource.categoryId,
        priceUah: minorToUahInput(resource.priceMinor),
        available: resource.available,
        isActive: resource.isActive,
        details: {
          sku: resource.details.sku,
          brand: resource.details.brand,
        },
        tags: [...resource.tags],
      },
      { emitEvent: false }
    );
    this.tagsArray.updateValueAndValidity({ emitEvent: false });
    this.form.markAsPristine();
  }

  private mapServerFieldErrors(fields: Record<string, string>): void {
    for (const [key, msg] of Object.entries(fields)) {
      if (key === 'title') {
        this.setServerErr(this.form.controls.title, msg);
      } else if (key === 'description') {
        this.setServerErr(this.form.controls.description, msg);
      } else if (key === 'categoryId') {
        this.setServerErr(this.form.controls.categoryId, msg);
      } else if (key === 'priceMinor') {
        this.setServerErr(this.form.controls.priceUah, msg);
      } else if (key === 'available') {
        this.setServerErr(this.form.controls.available, msg);
      } else if (key === 'details.sku') {
        this.setServerErr(this.form.controls.details.controls.sku, msg);
      } else if (key === 'details.brand') {
        this.setServerErr(this.form.controls.details.controls.brand, msg);
      } else if (key === 'tags') {
        this.tagsArray.setErrors({ ...(this.tagsArray.errors ?? {}), serverError: msg });
      } else if (key.startsWith('tags.')) {
        const index = Number(key.slice(5));
        if (Number.isInteger(index) && index >= 0 && index < this.tagsArray.length) {
          this.setServerErr(this.tagsArray.at(index), msg);
        }
      }
    }
  }

  private setServerErr(ctrl: FormControl<unknown>, message: string): void {
    ctrl.markAsTouched();
    ctrl.setErrors({ ...(ctrl.errors ?? {}), serverError: message });
  }

  private focusFirstInvalidField(): void {
    setTimeout(() => {
      const invalidEl = this.hostEl.nativeElement.querySelector<HTMLElement>(
        'input.ng-invalid, select.ng-invalid, textarea.ng-invalid'
      );
      invalidEl?.focus();
    }, 0);
  }
}
