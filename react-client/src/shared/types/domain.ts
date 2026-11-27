export interface Category {
  id: string;
  name: string;
}

export interface ProductDetails {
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
  details: ProductDetails;
}

export type RequestStatus = 'Active' | 'Cancelled';

export interface ResourceRequest {
  id: string;
  resourceId: string;
  quantity: number;
  status: RequestStatus;
  unitPriceMinor: number;
  totalMinor: number;
  customerCode: string;
  createdAt: string;
}

export interface Summary {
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
  type: 'string' | 'integer' | 'enum' | 'date' | 'datetime';
  description: string;
  minLength?: number;
  maxLength?: number;
  unique?: boolean;
}

export interface ApiMeta {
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
  dateField: null;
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

export interface CategoriesResponse {
  items: Category[];
}

export interface PaginatedResponse<TItem> {
  items: TItem[];
  total: number;
  page: number;
  pageSize: number;
}

// Для варіанта 02 поле дати відсутнє, тому dateAsc не входить у тип сортування
export type CatalogSort = 'title' | 'priceAsc' | 'priceDesc';
export type DetailFilterField = 'sku' | 'brand';

export interface CatalogQueryParams {
  q?: string;
  categoryId?: string;
  minPriceMinor?: number;
  maxPriceMinor?: number;
  minAvailable?: number;
  field?: DetailFilterField;
  value?: string;
  sort?: CatalogSort;
  page?: number;
  pageSize?: number;
  includeInactive?: boolean;
  delayMs?: number;
  fail?: 500;
}

export type RequestsSort = 'createdDesc' | 'createdAsc';

export interface RequestsQueryParams {
  resourceId?: string;
  status?: RequestStatus;
  customerCode?: string;
  sort?: RequestsSort;
  page?: number;
  pageSize?: number;
}

export interface CreateResourceBody {
  categoryId: string;
  title: string;
  description: string;
  priceMinor: number;
  available: number;
  isActive: boolean;
  tags: string[];
  details: ProductDetails;
}

export interface UpdateResourceBody {
  id: string;
  expectedVersion: number;
  categoryId: string;
  title: string;
  description: string;
  priceMinor: number;
  available: number;
  isActive: boolean;
  tags: string[];
  details: ProductDetails;
}

export interface CreateRequestInput {
  resourceId: string;
  quantity: number;
  customerCode: string;
  idempotencyKey: string;
}

export interface CreateRequestResult {
  request: ResourceRequest;
  replayed: boolean;
}

export interface DemoResetResponse {
  reset: boolean;
  variant: number;
  categories: number;
  resources: number;
  requests: number;
}

export interface ApiErrorDetail {
  code: string;
  message: string;
  fields?: Record<string, string>;
}

export interface ApiErrorPayload {
  error: ApiErrorDetail;
}
