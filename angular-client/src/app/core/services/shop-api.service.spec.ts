import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { apiInterceptor } from '../http/api.interceptor';
import { PaginatedResponse, Resource, ShopRequest } from '../models/shop.models';
import { DemoRoleService } from './demo-role.service';
import { ShopApiService } from './shop-api.service';

describe('ShopApiService & apiInterceptor', () => {
  let api: ShopApiService;
  let demoRole: DemoRoleService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    globalThis.sessionStorage?.clear();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([apiInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    api = TestBed.inject(ShopApiService);
    demoRole = TestBed.inject(DemoRoleService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('sends non-empty GET /resources query params without X-Demo-Role in viewer mode', () => {
    demoRole.setRole('viewer');

    let result: PaginatedResponse<Resource> | undefined;
    api
      .getResources({
        q: '   ',
        categoryId: 'cat-01',
        minPriceMinor: 5000,
        maxPriceMinor: 60000,
        minAvailable: 5,
        field: 'brand',
        value: 'Демо Альфа',
        sort: 'priceAsc',
        page: 1,
        pageSize: 8,
      })
      .subscribe((res) => {
        result = res;
      });

    const req = httpMock.expectOne((r) => r.url === 'http://127.0.0.1:4000/api/resources');
    expect(req.request.method).toBe('GET');
    expect(req.request.headers.has('X-Demo-Role')).toBe(false);
    expect(req.request.params.has('q')).toBe(false);
    expect(req.request.params.has('dateFrom')).toBe(false);
    expect(req.request.params.has('dateTo')).toBe(false);
    expect(req.request.params.get('categoryId')).toBe('cat-01');
    expect(req.request.params.get('minPriceMinor')).toBe('5000');
    expect(req.request.params.get('maxPriceMinor')).toBe('60000');
    expect(req.request.params.get('minAvailable')).toBe('5');
    expect(req.request.params.get('field')).toBe('brand');
    expect(req.request.params.get('value')).toBe('Демо Альфа');
    expect(req.request.params.get('sort')).toBe('priceAsc');

    req.flush({ items: [], total: 0, page: 1, pageSize: 8 });
    expect(result?.total).toBe(0);
  });

  it('attaches X-Demo-Role and expectedVersion on PATCH and Idempotency-Key on POST /requests', () => {
    demoRole.setRole('editor');

    api
      .patchResource('res-03', {
        expectedVersion: 4,
        priceMinor: 19900,
        details: { sku: 'SKU-V02-003', brand: 'Демо Гамма' },
      })
      .subscribe();

    const patchReq = httpMock.expectOne('http://127.0.0.1:4000/api/resources/res-03');
    expect(patchReq.request.method).toBe('PATCH');
    expect(patchReq.request.headers.get('X-Demo-Role')).toBe('editor');
    expect(patchReq.request.body).toEqual({
      expectedVersion: 4,
      priceMinor: 19900,
      details: { sku: 'SKU-V02-003', brand: 'Демо Гамма' },
    });

    const patchedResource: Resource = {
      id: 'res-03',
      categoryId: 'cat-03',
      title: 'Товар 03',
      description: '',
      priceMinor: 19900,
      available: 7,
      isActive: true,
      version: 5,
      tags: [],
      details: { sku: 'SKU-V02-003', brand: 'Демо Гамма' },
    };
    patchReq.flush(patchedResource);

    let replayedFlag: boolean | undefined;
    api
      .createRequest(
        { resourceId: 'res-03', quantity: 2, customerCode: 'DEMO-001' },
        '550e8400-e29b-41d4-a716-446655440000'
      )
      .subscribe((res) => {
        replayedFlag = res.replayed;
      });

    const postReq = httpMock.expectOne('http://127.0.0.1:4000/api/requests');
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.headers.get('Idempotency-Key')).toBe(
      '550e8400-e29b-41d4-a716-446655440000'
    );
    expect(postReq.request.body).toEqual({
      resourceId: 'res-03',
      quantity: 2,
      customerCode: 'DEMO-001',
    });

    const createdRequest: ShopRequest = {
      id: 'req-000010',
      resourceId: 'res-03',
      quantity: 2,
      status: 'Active',
      unitPriceMinor: 19900,
      totalMinor: 39800,
      customerCode: 'DEMO-001',
      createdAt: '2026-12-01T10:00:00.000Z',
    };
    postReq.flush(createdRequest, {
      status: 200,
      statusText: 'OK',
      headers: { 'Idempotency-Replayed': 'true' },
    });

    expect(replayedFlag).toBe(true);
  });
});
