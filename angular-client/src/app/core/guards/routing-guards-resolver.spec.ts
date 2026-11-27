import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { ResourceFormComponent } from '../../features/admin/resource-form.component';
import { apiInterceptor } from '../http/api.interceptor';
import { MetaResponse } from '../models/shop.models';
import { DemoRoleService } from '../services/demo-role.service';

const mockMeta: MetaResponse = {
  apiVersion: '1.0',
  variant: 2,
  title: 'Онлайн магазин',
  labels: {
    category: 'Категорія товару',
    resource: 'Товар',
    request: 'Заявка на один товар',
  },
  unit: 'одиниця товару',
  fields: [
    { name: 'sku', type: 'string', description: 'Артикул', minLength: 3, maxLength: 30, unique: true },
    { name: 'brand', type: 'string', description: 'Бренд', minLength: 1, maxLength: 60 },
  ],
  dateField: null,
  limits: {
    priceMinor: 100000000,
    capacity: 10000,
    quantity: 10000,
    resources: 1000,
    requests: 10000,
    bodyBytes: 32768,
    pageSize: 100,
    delayMs: 3000,
  },
  seedBaseDate: '2026-12-01',
  timeZone: 'UTC',
  demoRole: 'X-Demo-Role: editor',
  filters: { resources: [], requests: [], commonGet: ['delayMs', 'fail'] },
};

describe('Admin route guards, resolver, and ResourceFormComponent', () => {
  let httpMock: HttpTestingController;
  let demoRole: DemoRoleService;
  let router: Router;

  beforeEach(() => {
    globalThis.sessionStorage?.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    httpMock = TestBed.inject(HttpTestingController);
    demoRole = TestBed.inject(DemoRoleService);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    httpMock.verify();
  });

  function flushCatalogRequests(): void {
    for (const r of httpMock.match('http://127.0.0.1:4000/api/categories')) {
      r.flush({ items: [{ id: 'cat-01', name: 'Побут' }] });
    }
    for (const r of httpMock.match((req) => req.url === 'http://127.0.0.1:4000/api/resources')) {
      r.flush({ items: [], total: 0, page: 1, pageSize: 8 });
    }
  }

  it('redirects viewer from /admin/resources/new to /catalog and sets access notice', async () => {
    demoRole.setRole('viewer');
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/admin/resources/new');
    flushCatalogRequests();

    expect(router.url.startsWith('/catalog')).toBe(true);
    expect(demoRole.accessNotice()).toContain('Редактор');
  });

  it('preloads categories and meta once via resolver and guards dirty form on exit', async () => {
    demoRole.setRole('editor');
    const harness = await RouterTestingHarness.create();

    const navPromise = harness.navigateByUrl('/admin/resources/new');

    await vi.waitFor(() => {
      const hasCat = httpMock.match('http://127.0.0.1:4000/api/categories');
      if (hasCat.length === 0) {
        throw new Error('Waiting for resolver requests');
      }
      expect(hasCat.length).toBe(1);
      hasCat[0]!.flush({
        items: [
          { id: 'cat-01', name: 'Побут' },
          { id: 'cat-02', name: 'Навчання' },
        ],
      });

      const hasMeta = httpMock.match('http://127.0.0.1:4000/api/meta');
      expect(hasMeta.length).toBe(1);
      hasMeta[0]!.flush(mockMeta);
    });

    await navPromise;
    harness.detectChanges();
    const formComp = harness.fixture.debugElement.query(By.directive(ResourceFormComponent))
      .componentInstance as ResourceFormComponent;

    httpMock.expectNone('http://127.0.0.1:4000/api/categories');
    httpMock.expectNone('http://127.0.0.1:4000/api/meta');
    expect(formComp.categories().length).toBe(2);
    expect(formComp.hasUnsavedChanges()).toBe(false);

    formComp.form.controls.title.setValue('Нова настільна лампа');
    formComp.form.markAsDirty();
    expect(formComp.hasUnsavedChanges()).toBe(true);

    const confirmSpy = vi.spyOn(globalThis, 'confirm').mockReturnValueOnce(false);
    const blockedResult = await router.navigateByUrl('/catalog');
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(blockedResult).toBe(false);
    expect(router.url).toBe('/admin/resources/new');

    confirmSpy.mockReturnValueOnce(true);
    const allowedResult = await router.navigateByUrl('/catalog');
    flushCatalogRequests();

    expect(allowedResult).toBe(true);
    expect(router.url.startsWith('/catalog')).toBe(true);
  });

  it('maps server error.fields onto controls without wiping input and allows navigation after save', async () => {
    demoRole.setRole('editor');
    const harness = await RouterTestingHarness.create();

    const navPromise = harness.navigateByUrl('/admin/resources/new');
    await vi.waitFor(() => {
      const hasCat = httpMock.match('http://127.0.0.1:4000/api/categories');
      if (hasCat.length === 0) {
        throw new Error('Waiting for resolver');
      }
      hasCat[0]!.flush({ items: [{ id: 'cat-01', name: 'Побут' }] });
      httpMock.expectOne('http://127.0.0.1:4000/api/meta').flush(mockMeta);
    });

    await navPromise;
    harness.detectChanges();
    const formComp = harness.fixture.debugElement.query(By.directive(ResourceFormComponent))
      .componentInstance as ResourceFormComponent;

    formComp.form.setValue({
      title: 'Настільний світильник',
      description: 'Перевірка збереження',
      categoryId: 'cat-01',
      priceUah: '249.90',
      available: 4,
      isActive: true,
      details: { sku: 'SKU-V02-001', brand: 'Демо Альфа' },
      tags: [],
    });
    formComp.form.markAsDirty();

    formComp.onSubmit();
    const failedPost = httpMock.expectOne('http://127.0.0.1:4000/api/resources');
    expect(failedPost.request.body.priceMinor).toBe(24990);
    failedPost.flush(
      {
        error: {
          code: 'VALIDATION_ERROR',
          message: 'Перевірте поля запиту.',
          fields: { 'details.sku': 'Значення має бути унікальним у всьому каталозі.' },
        },
      },
      { status: 400, statusText: 'Bad Request' }
    );

    expect(formComp.form.controls.title.value).toBe('Настільний світильник');
    expect(formComp.form.controls.details.controls.sku.errors?.['serverError']).toContain(
      'унікальним'
    );

    const confirmSpy = vi.spyOn(globalThis, 'confirm');
    formComp.form.controls.details.controls.sku.setValue('SKU-V02-999');
    formComp.onSubmit();

    const okPost = httpMock.expectOne('http://127.0.0.1:4000/api/resources');
    okPost.flush(
      {
        id: 'res-25',
        categoryId: 'cat-01',
        title: 'Настільний світильник',
        description: 'Перевірка збереження',
        priceMinor: 24990,
        available: 4,
        isActive: true,
        version: 1,
        tags: [],
        details: { sku: 'SKU-V02-999', brand: 'Демо Альфа' },
      },
      { status: 201, statusText: 'Created' }
    );

    await vi.waitFor(() => {
      expect(router.url).toBe('/resources/res-25');
    });

    for (const req of httpMock.match('http://127.0.0.1:4000/api/resources/res-25')) {
      req.flush({
        id: 'res-25',
        categoryId: 'cat-01',
        title: 'Настільний світильник',
        description: 'Перевірка збереження',
        priceMinor: 24990,
        available: 4,
        isActive: true,
        version: 1,
        tags: [],
        details: { sku: 'SKU-V02-999', brand: 'Демо Альфа' },
      });
    }

    expect(confirmSpy).not.toHaveBeenCalled();
  });
});
