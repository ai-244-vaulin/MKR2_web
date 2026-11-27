import { VARIANT_CONFIG } from '../../shared/config/apiConfig';
import type { CreateResourceBody, Resource } from '../../shared/types/domain';
import { minorToUahInput, parseUahToMinor } from '../../shared/utils/money';

export type FormFieldKey =
  | 'title'
  | 'categoryId'
  | 'priceUah'
  | 'available'
  | 'details.sku'
  | 'details.brand'
  | 'tags'
  | 'description';

export const FIELD_ORDER: readonly FormFieldKey[] = [
  'title',
  'categoryId',
  'priceUah',
  'available',
  'details.sku',
  'details.brand',
  'tags',
  'description',
];

export interface ProductFormValues {
  title: string;
  categoryId: string;
  priceUah: string;
  available: string;
  sku: string;
  brand: string;
  tagsInput: string;
  description: string;
  isActive: boolean;
}

export const EMPTY_PRODUCT_FORM: ProductFormValues = {
  title: '',
  categoryId: 'cat-01',
  priceUah: '100.00',
  available: '10',
  sku: '',
  brand: '',
  tagsInput: '',
  description: '',
  isActive: true,
};

export function resourceToFormValues(resource: Resource): ProductFormValues {
  return {
    title: resource.title,
    categoryId: resource.categoryId,
    priceUah: minorToUahInput(resource.priceMinor),
    available: String(resource.available),
    sku: resource.details.sku,
    brand: resource.details.brand,
    tagsInput: resource.tags.join(', '),
    description: resource.description,
    isActive: resource.isActive,
  };
}

export function areFormValuesEqual(a: ProductFormValues, b: ProductFormValues): boolean {
  return (
    a.title === b.title &&
    a.categoryId === b.categoryId &&
    a.priceUah === b.priceUah &&
    a.available === b.available &&
    a.sku === b.sku &&
    a.brand === b.brand &&
    a.tagsInput === b.tagsInput &&
    a.description === b.description &&
    a.isActive === b.isActive
  );
}

export function parseTagsInput(raw: string): { tags: string[]; error?: string } {
  if (raw.trim().length === 0) {
    return { tags: [] };
  }
  const parts = raw
    .split(',')
    .map((part) => part.trim())
    .filter((part) => part.length > 0);

  if (parts.length > VARIANT_CONFIG.limits.maxTags) {
    return {
      tags: parts,
      error: `Дозволено максимум ${VARIANT_CONFIG.limits.maxTags} тегів (зараз ${parts.length}).`,
    };
  }

  for (const tag of parts) {
    if (tag.length < VARIANT_CONFIG.limits.tagMin || tag.length > VARIANT_CONFIG.limits.tagMax) {
      return {
        tags: parts,
        error: `Кожний тег має містити від ${VARIANT_CONFIG.limits.tagMin} до ${VARIANT_CONFIG.limits.tagMax} символів.`,
      };
    }
  }

  const seenLower = new Set<string>();
  for (const tag of parts) {
    const lowered = tag.toLocaleLowerCase('uk-UA');
    if (seenLower.has(lowered)) {
      return {
        tags: parts,
        error: 'Теги мають бути унікальними без урахування регістру.',
      };
    }
    seenLower.add(lowered);
  }

  return { tags: parts };
}

export function mapServerFieldsToFormKeys(
  serverFields: Record<string, string>,
): Partial<Record<FormFieldKey, string>> {
  const mapped: Partial<Record<FormFieldKey, string>> = {};
  for (const [key, msg] of Object.entries(serverFields)) {
    if (key === 'title') mapped.title = msg;
    else if (key === 'categoryId') mapped.categoryId = msg;
    else if (key === 'priceMinor') mapped.priceUah = msg;
    else if (key === 'available') mapped.available = msg;
    else if (key === 'details.sku') mapped['details.sku'] = msg;
    else if (key === 'details.brand') mapped['details.brand'] = msg;
    else if (key === 'tags' || key.startsWith('tags.')) mapped.tags = msg;
    else if (key === 'description') mapped.description = msg;
  }
  return mapped;
}

export function validateProductForm(values: ProductFormValues): {
  errors: Partial<Record<FormFieldKey, string>>;
  payload: CreateResourceBody | null;
} {
  const errors: Partial<Record<FormFieldKey, string>> = {};

  const trimmedTitle = values.title.trim();
  if (
    trimmedTitle.length < VARIANT_CONFIG.limits.titleMin ||
    trimmedTitle.length > VARIANT_CONFIG.limits.titleMax
  ) {
    errors.title = `Назва товару має містити від ${VARIANT_CONFIG.limits.titleMin} до ${VARIANT_CONFIG.limits.titleMax} символів.`;
  }

  if (!values.categoryId.trim()) {
    errors.categoryId = 'Оберіть категорію товару.';
  }

  const parsedMoney = parseUahToMinor(values.priceUah);
  if (!parsedMoney.ok) {
    errors.priceUah = parsedMoney.error;
  }

  const trimmedAvailable = values.available.trim();
  let availableNum = 0;
  if (!/^(0|[1-9]\d*)$/.test(trimmedAvailable)) {
    errors.available = 'Кількість вільних одиниць має бути цілим числом від 0 до 10000.';
  } else {
    availableNum = Number(trimmedAvailable);
    if (
      !Number.isSafeInteger(availableNum) ||
      availableNum < 0 ||
      availableNum > VARIANT_CONFIG.limits.maxAvailable
    ) {
      errors.available = `Доступний залишок має бути в межах 0..${VARIANT_CONFIG.limits.maxAvailable}.`;
    }
  }

  const trimmedSku = values.sku.trim();
  if (
    trimmedSku.length < VARIANT_CONFIG.limits.skuMin ||
    trimmedSku.length > VARIANT_CONFIG.limits.skuMax
  ) {
    errors['details.sku'] = `Артикул (SKU) має містити від ${VARIANT_CONFIG.limits.skuMin} до ${VARIANT_CONFIG.limits.skuMax} символів.`;
  }

  const trimmedBrand = values.brand.trim();
  if (
    trimmedBrand.length < VARIANT_CONFIG.limits.brandMin ||
    trimmedBrand.length > VARIANT_CONFIG.limits.brandMax
  ) {
    errors['details.brand'] = `Назва бренду має містити від ${VARIANT_CONFIG.limits.brandMin} до ${VARIANT_CONFIG.limits.brandMax} символів.`;
  }

  const parsedTags = parseTagsInput(values.tagsInput);
  if (parsedTags.error) {
    errors.tags = parsedTags.error;
  }

  const trimmedDescription = values.description.trim();
  if (trimmedDescription.length > VARIANT_CONFIG.limits.descriptionMax) {
    errors.description = `Опис не може перевищувати ${VARIANT_CONFIG.limits.descriptionMax} символів.`;
  }

  if (Object.keys(errors).length > 0 || !parsedMoney.ok) {
    return { errors, payload: null };
  }

  return {
    errors,
    payload: {
      categoryId: values.categoryId.trim(),
      title: trimmedTitle,
      description: trimmedDescription,
      priceMinor: parsedMoney.valueMinor,
      available: availableNum,
      isActive: values.isActive,
      tags: parsedTags.tags,
      details: {
        sku: trimmedSku,
        brand: trimmedBrand,
      },
    },
  };
}
