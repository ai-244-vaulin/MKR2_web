export type DemoRole = 'viewer' | 'editor';

export interface Category {
  id: string;
  name: string;
}

export interface ResourceDetails {
  sku: string;
  brand: string;
}

export interface Resource {
  id: string;
  categoryId: string;
  title: string;
  description: string;
  priceMinor: number;
  available: number;
  isActive: boolean;
  version: number;
  tags: string[];
  details: ResourceDetails;
}

export type RequestStatus = 'Active' | 'Cancelled';

export interface ShopRequest {
  id: string;
  resourceId: string;
  quantity: number;
  status: RequestStatus;
  unitPriceMinor: number;
  totalMinor: number;
  customerCode: string;
  createdAt: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CategoriesResponse {
  items: Category[];
}

export interface SummaryResponse {
  resourceCount: number;
  activeResourceCount: number;
  availableUnits: number;
  activeRequestCount: number;
  cancelledRequestCount: number;
  reservedUnits: number;
  activeAmountMinor: number;
}

export interface MetaFieldDescriptor {
  name: string;
  type: string;
  description: string;
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  unique?: boolean;
  enum?: Array<string | number>;
}

export interface MetaResponse {
  apiVersion: string;
  variant: number;
  title: string;
  labels: {
    category: string;
    resource: string;
    request: string;
  };
  unit: string;
  fields: MetaFieldDescriptor[];
  dateField: string | null;
  limits: {
    priceMinor: number;
    capacity: number;
    quantity: number;
    resources: number;
    requests: number;
    bodyBytes: number;
    pageSize: number;
    delayMs: number;
  };
  seedBaseDate: string;
  timeZone: string;
  demoRole: string;
  filters: {
    resources: string[];
    requests: string[];
    commonGet: string[];
  };
}

export interface DemoResetResponse {
  reset: boolean;
  variant: number;
  categories: number;
  resources: number;
  requests: number;
}

// У варіанті 2 dateField = null, тому dateAsc не підтримується API
export type ResourceSort = 'title' | 'priceAsc' | 'priceDesc';

export type ResourceFieldFilterName = 'sku' | 'brand';

export type RequestSort = 'createdDesc' | 'createdAsc';

export interface FaultInjectionParams {
  delayMs?: number;
  fail?: 500;
}

export interface ResourceListQuery extends FaultInjectionParams {
  q?: string;
  categoryId?: string;
  minPriceMinor?: number;
  maxPriceMinor?: number;
  minAvailable?: number;
  extra?: string;
  field?: ResourceFieldFilterName;
  value?: string;
  sort?: ResourceSort;
  page?: number;
  pageSize?: number;
  includeInactive?: boolean;
}

export interface RequestListQuery extends FaultInjectionParams {
  resourceId?: string;
  status?: RequestStatus;
  customerCode?: string;
  sort?: RequestSort;
  page?: number;
  pageSize?: number;
}

export interface CreateResourcePayload {
  categoryId: string;
  title: string;
  description: string;
  priceMinor: number;
  available: number;
  isActive: boolean;
  tags: string[];
  details: ResourceDetails;
}

export interface PatchResourcePayload {
  expectedVersion: number;
  categoryId?: string;
  title?: string;
  description?: string;
  priceMinor?: number;
  available?: number;
  isActive?: boolean;
  tags?: string[];
  details?: ResourceDetails;
}

export interface CreateRequestPayload {
  resourceId: string;
  quantity: number;
  customerCode: string;
}

export interface CreateRequestResult {
  item: ShopRequest;
  replayed: boolean;
}

export interface ApiErrorPayload {
  code?: string;
  message?: string;
  fields?: Record<string, string>;
}

export interface ApiErrorEnvelope {
  error?: ApiErrorPayload;
}

export interface NormalizedApiError {
  status: number;
  code: string;
  message: string;
  fields: Record<string, string>;
  isNetworkError: boolean;
}
