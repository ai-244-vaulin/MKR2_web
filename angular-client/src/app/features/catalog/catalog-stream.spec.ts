import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { apiInterceptor } from '../../core/http/api.interceptor';
import { NormalizedApiError, Resource } from '../../core/models/shop.models';
import { CatalogStateService } from '../../core/services/catalog-state.service';
import { ShopApiService } from '../../core/services/shop-api.service';
import { CatalogPageComponent } from './catalog-page.component';

describe('CatalogPageComponent search stream & error propagation', () => {
  let httpMock: HttpTestingController;
  let api: ShopApiService;
  let catalogState: CatalogStateService;

  const mockItem: Resource = {
    id: 'res-05',
    categoryId: 'cat-02',
    title: 'Набір для навчання',
    description: 'Навчальний товар',
    priceMinor: 18000,
    available: 6,
    isActive: true,
    version: 1,
    tags: ['навчальний'],
    details: { sku: 'SKU-V02-005', brand: 'Демо Бета' },
  };

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'catalog', component: CatalogPageComponent }]),
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    httpMock = TestBed.inject(HttpTestingController);
    api = TestBed.inject(ShopApiService);
    catalogState = TestBed.inject(CatalogStateService);
    catalogState.setCategories([
      { id: 'cat-01', name: 'Побут' },
      { id: 'cat-02', name: 'Навчання' },
    ]);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('propagates 409 VERSION_CONFLICT as NormalizedApiError instead of masking it as success', () => {
    let emittedSuccess = false;
    let caughtError: NormalizedApiError | undefined;

    api.patchResource('res-05', { expectedVersion: 1, priceMinor: 20000 }).subscribe({
      next: () => {
        emittedSuccess = true;
      },
      error: (err: NormalizedApiError) => {
        caughtError = err;
      },
    });

    const req = httpMock.expectOne('http://127.0.0.1:4000/api/resources/res-05');
    req.flush(
      {
        error: {
          code: 'VERSION_CONFLICT',
          message: 'Ресурс уже змінено. Перечитайте його перед збереженням.',
          fields: { expectedVersion: 'Поточна версія: 2.' },
        },
      },
      { status: 409, statusText: 'Conflict' }
    );

    expect(emittedSuccess).toBe(false);
    expect(caughtError).toEqual({
      status: 409,
      code: 'VERSION_CONFLICT',
      message: 'Ресурс уже змінено. Перечитайте його перед збереженням.',
      fields: { expectedVersion: 'Поточна версія: 2.' },
      isNetworkError: false,
    });
  });

  it('restores filters from URL, cancels stale requests on rapid search, and recovers after HTTP 500', async () => {
    const router = TestBed.inject(Router);
    const harness = await RouterTestingHarness.create();

    const component = await harness.navigateByUrl(
      '/catalog?categoryId=cat-02&minPriceMinor=12550&minAvailable=4&sort=priceAsc&page=1',
      CatalogPageComponent
    );

    const firstReq = httpMock.expectOne(
      (r) =>
        r.url === 'http://127.0.0.1:4000/api/resources' &&
        r.params.get('categoryId') === 'cat-02' &&
        r.params.get('minPriceMinor') === '12550' &&
        r.params.get('minAvailable') === '4' &&
        r.params.get('sort') === 'priceAsc'
    );

    firstReq.flush(
      {
        error: {
          code: 'DEMO_FAILURE',
          message: 'Запитаний демонстраційний збій GET; стан не змінено.',
        },
      },
      { status: 500, statusText: 'Internal Server Error' }
    );
    harness.detectChanges();

    expect(component.filterForm.controls.categoryId.value).toBe('cat-02');
    expect(component.filterForm.controls.minPriceUah.value).toBe('125.50');
    expect(component.filterForm.controls.minAvailable.value).toBe('4');
    expect(component.filterForm.controls.sort.value).toBe('priceAsc');
    expect(component.error()?.code).toBe('DEMO_FAILURE');

    await router.navigate(['/catalog'], { queryParams: { q: 'перший', page: 1 } });

    const slowStaleReq = httpMock.expectOne(
      (r) => r.url === 'http://127.0.0.1:4000/api/resources' && r.params.get('q') === 'перший'
    );
    expect(slowStaleReq.cancelled).toBe(false);

    await router.navigate(['/catalog'], { queryParams: { q: 'другий', page: 1 } });
    expect(slowStaleReq.cancelled).toBe(true);

    const latestReq = httpMock.expectOne(
      (r) => r.url === 'http://127.0.0.1:4000/api/resources' && r.params.get('q') === 'другий'
    );
    latestReq.flush({ items: [mockItem], total: 1, page: 1, pageSize: 8 });
    harness.detectChanges();

    expect(component.error()).toBeNull();
    expect(component.pageResult().items.map((i) => i.id)).toEqual(['res-05']);
  });
});
