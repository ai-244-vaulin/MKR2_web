import { HttpClient, HttpHeaders, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { map, Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CategoriesResponse,
  CreateRequestPayload,
  CreateRequestResult,
  CreateResourcePayload,
  DemoResetResponse,
  FaultInjectionParams,
  MetaResponse,
  PaginatedResponse,
  PatchResourcePayload,
  RequestListQuery,
  Resource,
  ResourceListQuery,
  ShopRequest,
  SummaryResponse,
} from '../models/shop.models';

@Injectable({ providedIn: 'root' })
export class ShopApiService {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = environment.apiBaseUrl;

  getMeta(fault?: FaultInjectionParams): Observable<MetaResponse> {
    const params = this.applyFaultParams(new HttpParams(), fault);
    return this.http.get<MetaResponse>(`${this.baseUrl}/meta`, { params });
  }

  getCategories(fault?: FaultInjectionParams): Observable<CategoriesResponse> {
    const params = this.applyFaultParams(new HttpParams(), fault);
    return this.http.get<CategoriesResponse>(`${this.baseUrl}/categories`, { params });
  }

  getSummary(fault?: FaultInjectionParams): Observable<SummaryResponse> {
    const params = this.applyFaultParams(new HttpParams(), fault);
    return this.http.get<SummaryResponse>(`${this.baseUrl}/summary`, { params });
  }

  getResources(query: ResourceListQuery = {}): Observable<PaginatedResponse<Resource>> {
    let params = new HttpParams();

    const trimmedQ = query.q?.trim();
    if (trimmedQ) {
      params = params.set('q', trimmedQ);
    }
    if (query.categoryId?.trim()) {
      params = params.set('categoryId', query.categoryId.trim());
    }
    if (query.minPriceMinor !== undefined && Number.isSafeInteger(query.minPriceMinor)) {
      params = params.set('minPriceMinor', String(query.minPriceMinor));
    }
    if (query.maxPriceMinor !== undefined && Number.isSafeInteger(query.maxPriceMinor)) {
      params = params.set('maxPriceMinor', String(query.maxPriceMinor));
    }
    if (query.minAvailable !== undefined && Number.isSafeInteger(query.minAvailable)) {
      params = params.set('minAvailable', String(query.minAvailable));
    }
    const trimmedExtra = query.extra?.trim();
    if (trimmedExtra) {
      params = params.set('extra', trimmedExtra);
    }

    // field та value за контрактом API завжди передаються парою
    const trimmedFieldValue = query.value?.trim();
    if (query.field && trimmedFieldValue) {
      params = params.set('field', query.field).set('value', trimmedFieldValue);
    }

    if (query.sort) {
      params = params.set('sort', query.sort);
    }
    if (query.page !== undefined && Number.isSafeInteger(query.page) && query.page >= 1) {
      params = params.set('page', String(query.page));
    }
    if (query.pageSize !== undefined && Number.isSafeInteger(query.pageSize) && query.pageSize >= 1) {
      params = params.set('pageSize', String(query.pageSize));
    }
    if (query.includeInactive === true) {
      params = params.set('includeInactive', 'true');
    }

    params = this.applyFaultParams(params, query);
    return this.http.get<PaginatedResponse<Resource>>(`${this.baseUrl}/resources`, { params });
  }

  getResourceById(id: string, fault?: FaultInjectionParams): Observable<Resource> {
    const params = this.applyFaultParams(new HttpParams(), fault);
    return this.http.get<Resource>(`${this.baseUrl}/resources/${encodeURIComponent(id)}`, { params });
  }

  createResource(payload: CreateResourcePayload): Observable<Resource> {
    return this.http.post<Resource>(`${this.baseUrl}/resources`, payload);
  }

  patchResource(id: string, payload: PatchResourcePayload): Observable<Resource> {
    return this.http.patch<Resource>(`${this.baseUrl}/resources/${encodeURIComponent(id)}`, payload);
  }

  archiveResource(id: string): Observable<Resource> {
    return this.http.delete<Resource>(`${this.baseUrl}/resources/${encodeURIComponent(id)}`);
  }

  getRequests(query: RequestListQuery = {}): Observable<PaginatedResponse<ShopRequest>> {
    let params = new HttpParams();

    if (query.resourceId?.trim()) {
      params = params.set('resourceId', query.resourceId.trim());
    }
    if (query.status) {
      params = params.set('status', query.status);
    }
    if (query.customerCode?.trim()) {
      params = params.set('customerCode', query.customerCode.trim());
    }
    if (query.sort) {
      params = params.set('sort', query.sort);
    }
    if (query.page !== undefined && Number.isSafeInteger(query.page) && query.page >= 1) {
      params = params.set('page', String(query.page));
    }
    if (query.pageSize !== undefined && Number.isSafeInteger(query.pageSize) && query.pageSize >= 1) {
      params = params.set('pageSize', String(query.pageSize));
    }

    params = this.applyFaultParams(params, query);
    return this.http.get<PaginatedResponse<ShopRequest>>(`${this.baseUrl}/requests`, { params });
  }

  getRequestById(id: string, fault?: FaultInjectionParams): Observable<ShopRequest> {
    const params = this.applyFaultParams(new HttpParams(), fault);
    return this.http.get<ShopRequest>(`${this.baseUrl}/requests/${encodeURIComponent(id)}`, { params });
  }

  createRequest(payload: CreateRequestPayload, idempotencyKey: string): Observable<CreateRequestResult> {
    const headers = new HttpHeaders({ 'Idempotency-Key': idempotencyKey });
    return this.http
      .post<ShopRequest>(`${this.baseUrl}/requests`, payload, {
        headers,
        observe: 'response',
      })
      .pipe(
        map((response) => ({
          item: response.body as ShopRequest,
          replayed: response.headers.get('Idempotency-Replayed') === 'true',
        }))
      );
  }

  cancelRequest(id: string): Observable<ShopRequest> {
    return this.http.post<ShopRequest>(`${this.baseUrl}/requests/${encodeURIComponent(id)}/cancel`, {});
  }

  resetDemoData(): Observable<DemoResetResponse> {
    return this.http.post<DemoResetResponse>(`${this.baseUrl}/_demo/reset`, {});
  }

  private applyFaultParams(params: HttpParams, fault?: FaultInjectionParams): HttpParams {
    let next = params;
    if (fault?.delayMs !== undefined && Number.isSafeInteger(fault.delayMs) && fault.delayMs > 0) {
      next = next.set('delayMs', String(fault.delayMs));
    }
    if (fault?.fail === 500) {
      next = next.set('fail', '500');
    }
    return next;
  }
}
