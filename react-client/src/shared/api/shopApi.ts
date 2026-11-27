import { createApi, fetchBaseQuery } from '@reduxjs/toolkit/query/react';
import { API_BASE_URL } from '../config/apiConfig';
import { getStoredDemoRole } from '../config/demoRoleStorage';
import type {
  ApiMeta,
  CatalogQueryParams,
  CategoriesResponse,
  CreateRequestInput,
  CreateRequestResult,
  CreateResourceBody,
  DemoResetResponse,
  PaginatedResponse,
  RequestsQueryParams,
  Resource,
  ResourceRequest,
  Summary,
  UpdateResourceBody,
} from '../types/domain';

// Збираємо тільки непорожні параметри; field і value додаються виключно парою
export function buildCatalogQueryUrl(params: CatalogQueryParams = {}): string {
  const sp = new URLSearchParams();

  if (params.q && params.q.trim().length > 0) {
    sp.set('q', params.q.trim().slice(0, 120));
  }
  if (params.categoryId && params.categoryId.trim().length > 0) {
    sp.set('categoryId', params.categoryId.trim());
  }
  if (params.minPriceMinor !== undefined && Number.isSafeInteger(params.minPriceMinor)) {
    sp.set('minPriceMinor', String(params.minPriceMinor));
  }
  if (params.maxPriceMinor !== undefined && Number.isSafeInteger(params.maxPriceMinor)) {
    sp.set('maxPriceMinor', String(params.maxPriceMinor));
  }
  if (params.minAvailable !== undefined && Number.isSafeInteger(params.minAvailable) && params.minAvailable > 0) {
    sp.set('minAvailable', String(params.minAvailable));
  }
  if (params.field && params.value && params.value.trim().length > 0) {
    sp.set('field', params.field);
    sp.set('value', params.value.trim().slice(0, 120));
  }
  if (params.sort) {
    sp.set('sort', params.sort);
  }
  if (params.page !== undefined && Number.isSafeInteger(params.page)) {
    sp.set('page', String(params.page));
  }
  if (params.pageSize !== undefined && Number.isSafeInteger(params.pageSize)) {
    sp.set('pageSize', String(params.pageSize));
  }
  if (params.includeInactive === true) {
    sp.set('includeInactive', 'true');
  }
  if (params.delayMs !== undefined && Number.isSafeInteger(params.delayMs) && params.delayMs > 0) {
    sp.set('delayMs', String(params.delayMs));
  }
  if (params.fail === 500) {
    sp.set('fail', '500');
  }

  const query = sp.toString();
  return query ? `/resources?${query}` : '/resources';
}

export function buildRequestsQueryUrl(params: RequestsQueryParams = {}): string {
  const sp = new URLSearchParams();

  if (params.resourceId && params.resourceId.trim().length > 0) {
    sp.set('resourceId', params.resourceId.trim());
  }
  if (params.status === 'Active' || params.status === 'Cancelled') {
    sp.set('status', params.status);
  }
  if (params.customerCode && params.customerCode.trim().length > 0) {
    sp.set('customerCode', params.customerCode.trim());
  }
  if (params.sort) {
    sp.set('sort', params.sort);
  }
  if (params.page !== undefined && Number.isSafeInteger(params.page)) {
    sp.set('page', String(params.page));
  }
  if (params.pageSize !== undefined && Number.isSafeInteger(params.pageSize)) {
    sp.set('pageSize', String(params.pageSize));
  }

  const query = sp.toString();
  return query ? `/requests?${query}` : '/requests';
}

export const shopApi = createApi({
  reducerPath: 'shopApi',
  baseQuery: fetchBaseQuery({
    baseUrl: API_BASE_URL,
    fetchFn: (input, init) => globalThis.fetch(input, init),
    prepareHeaders: (headers) => {
      if (getStoredDemoRole() === 'editor') {
        headers.set('X-Demo-Role', 'editor');
      }
      return headers;
    },
  }),
  tagTypes: ['Resource', 'Request', 'Summary', 'Category', 'Meta'],
  endpoints: (builder) => ({
    getMeta: builder.query<ApiMeta, void>({
      query: () => '/meta',
      providesTags: ['Meta'],
    }),

    getCategories: builder.query<CategoriesResponse, void>({
      query: () => '/categories',
      providesTags: ['Category'],
    }),

    getSummary: builder.query<Summary, void>({
      query: () => '/summary',
      providesTags: ['Summary'],
    }),

    getResources: builder.query<PaginatedResponse<Resource>, CatalogQueryParams | void>({
      query: (params) => buildCatalogQueryUrl(params ?? {}),
      providesTags: (result) => {
        if (!result) {
          return [{ type: 'Resource', id: 'LIST' }];
        }
        return [
          ...result.items.map(({ id }) => ({ type: 'Resource' as const, id })),
          { type: 'Resource' as const, id: 'LIST' },
        ];
      },
    }),

    getResourceById: builder.query<Resource, string>({
      query: (id) => `/resources/${encodeURIComponent(id)}`,
      providesTags: (_result, _error, id) => [{ type: 'Resource', id }],
    }),

    getRequests: builder.query<PaginatedResponse<ResourceRequest>, RequestsQueryParams | void>({
      query: (params) => buildRequestsQueryUrl(params ?? {}),
      providesTags: (result) => {
        if (!result) {
          return [{ type: 'Request', id: 'LIST' }];
        }
        return [
          ...result.items.map(({ id }) => ({ type: 'Request' as const, id })),
          { type: 'Request' as const, id: 'LIST' },
        ];
      },
    }),

    getRequestById: builder.query<ResourceRequest, string>({
      query: (id) => `/requests/${encodeURIComponent(id)}`,
      providesTags: (_result, _error, id) => [{ type: 'Request', id }],
    }),

    createResource: builder.mutation<Resource, CreateResourceBody>({
      query: (body) => ({
        url: '/resources',
        method: 'POST',
        body,
      }),
      invalidatesTags: (_result, error) =>
        error ? [] : [{ type: 'Resource', id: 'LIST' }, 'Summary'],
    }),

    updateResource: builder.mutation<Resource, UpdateResourceBody>({
      query: ({ id, ...patchBody }) => ({
        url: `/resources/${encodeURIComponent(id)}`,
        method: 'PATCH',
        body: patchBody,
      }),
      invalidatesTags: (_result, error, { id }) =>
        error ? [] : [{ type: 'Resource', id }, { type: 'Resource', id: 'LIST' }, 'Summary'],
    }),

    archiveResource: builder.mutation<Resource, string>({
      query: (id) => ({
        url: `/resources/${encodeURIComponent(id)}`,
        method: 'DELETE',
      }),
      invalidatesTags: (_result, error, id) =>
        error ? [] : [{ type: 'Resource', id }, { type: 'Resource', id: 'LIST' }, 'Summary'],
    }),

    createRequest: builder.mutation<CreateRequestResult, CreateRequestInput>({
      query: ({ idempotencyKey, resourceId, quantity, customerCode }) => ({
        url: '/requests',
        method: 'POST',
        headers: { 'Idempotency-Key': idempotencyKey },
        body: { resourceId, quantity, customerCode },
      }),
      transformResponse: (response: ResourceRequest, meta): CreateRequestResult => ({
        request: response,
        replayed: meta?.response?.headers.get('Idempotency-Replayed') === 'true',
      }),
      invalidatesTags: (_result, error, { resourceId }) =>
        error
          ? []
          : [
              { type: 'Resource', id: resourceId },
              { type: 'Resource', id: 'LIST' },
              { type: 'Request', id: 'LIST' },
              'Summary',
            ],
    }),

    cancelRequest: builder.mutation<ResourceRequest, string>({
      query: (id) => ({
        url: `/requests/${encodeURIComponent(id)}/cancel`,
        method: 'POST',
      }),
      invalidatesTags: (result, error, id) => {
        if (error) {
          return [];
        }
        const tags: Array<{ type: 'Request' | 'Resource'; id: string } | 'Summary'> = [
          { type: 'Request', id },
          { type: 'Request', id: 'LIST' },
          { type: 'Resource', id: 'LIST' },
          'Summary',
        ];
        if (result) {
          tags.push({ type: 'Resource', id: result.resourceId });
        }
        return tags;
      },
    }),

    resetDemoData: builder.mutation<DemoResetResponse, void>({
      query: () => ({
        url: '/_demo/reset',
        method: 'POST',
      }),
      invalidatesTags: (_result, error) =>
        error ? [] : ['Resource', 'Request', 'Summary', 'Category', 'Meta'],
    }),
  }),
});

export const {
  useGetMetaQuery,
  useGetCategoriesQuery,
  useGetSummaryQuery,
  useGetResourcesQuery,
  useGetResourceByIdQuery,
  useLazyGetResourceByIdQuery,
  useGetRequestsQuery,
  useGetRequestByIdQuery,
  useCreateResourceMutation,
  useUpdateResourceMutation,
  useArchiveResourceMutation,
  useCreateRequestMutation,
  useCancelRequestMutation,
  useResetDemoDataMutation,
} = shopApi;
