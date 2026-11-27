import type { MutableRefObject } from 'react';
import type { Category } from '../../shared/types/domain';
import { FieldError } from '../../shared/ui/FieldError';
import {
  parseTagsInput,
  type FormFieldKey,
  type ProductFormValues,
} from './validateProductForm';

export type FieldRefMap = Partial<
  Record<FormFieldKey, HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement | null>
>;

interface ProductFormFieldsProps {
  values: ProductFormValues;
  categories: Category[];
  fieldErrors: Partial<Record<FormFieldKey, string>>;
  fieldRefs: MutableRefObject<FieldRefMap>;
  onChange: (patch: Partial<ProductFormValues>) => void;
}

export function ProductFormFields({
  values,
  categories,
  fieldErrors,
  fieldRefs,
  onChange,
}: ProductFormFieldsProps) {
  const parsedTagsPreview = parseTagsInput(values.tagsInput);

  return (
    <div className="form-grid">
      <div className="field field-full">
        <label htmlFor="field-title">Назва товару *</label>
        <input
          ref={(el) => { fieldRefs.current.title = el; }}
          id="field-title"
          type="text"
          value={values.title}
          aria-invalid={Boolean(fieldErrors.title)}
          aria-describedby={fieldErrors.title ? 'err-field-title' : 'hint-field-title'}
          onChange={(e) => onChange({ title: e.target.value })}
        />
        <p id="hint-field-title" className="hint">Від 2 до 120 символів після trim.</p>
        <FieldError id="err-field-title" message={fieldErrors.title} />
      </div>

      <div className="field">
        <label htmlFor="field-category">Категорія товару *</label>
        <select
          ref={(el) => { fieldRefs.current.categoryId = el; }}
          id="field-category"
          value={values.categoryId}
          aria-invalid={Boolean(fieldErrors.categoryId)}
          aria-describedby={fieldErrors.categoryId ? 'err-field-category' : undefined}
          onChange={(e) => onChange({ categoryId: e.target.value })}
        >
          {categories.map((cat) => (
            <option key={cat.id} value={cat.id}>
              {cat.name} ({cat.id})
            </option>
          ))}
        </select>
        <FieldError id="err-field-category" message={fieldErrors.categoryId} />
      </div>

      <div className="field">
        <label htmlFor="field-price-uah">Ціна за одиницю (грн) *</label>
        <input
          ref={(el) => { fieldRefs.current.priceUah = el; }}
          id="field-price-uah"
          type="text"
          inputMode="decimal"
          placeholder="125.50"
          value={values.priceUah}
          aria-invalid={Boolean(fieldErrors.priceUah)}
          aria-describedby={fieldErrors.priceUah ? 'err-field-price' : 'hint-field-price'}
          onChange={(e) => onChange({ priceUah: e.target.value })}
        />
        <p id="hint-field-price" className="hint">Від 0.00 до 1 000 000.00 грн.</p>
        <FieldError id="err-field-price" message={fieldErrors.priceUah} />
      </div>

      <div className="field">
        <label htmlFor="field-available">Вільний залишок (одиниця товару) *</label>
        <input
          ref={(el) => { fieldRefs.current.available = el; }}
          id="field-available"
          type="number"
          min={0}
          max={10000}
          value={values.available}
          aria-invalid={Boolean(fieldErrors.available)}
          aria-describedby={fieldErrors.available ? 'err-field-available' : 'hint-field-available'}
          onChange={(e) => onChange({ available: e.target.value })}
        />
        <p id="hint-field-available" className="hint">Ціле число 0..10000.</p>
        <FieldError id="err-field-available" message={fieldErrors.available} />
      </div>

      <div className="field">
        <label htmlFor="field-sku">Артикул (SKU) *</label>
        <input
          ref={(el) => { fieldRefs.current['details.sku'] = el; }}
          id="field-sku"
          type="text"
          placeholder="SKU-V02-101"
          value={values.sku}
          aria-invalid={Boolean(fieldErrors['details.sku'])}
          aria-describedby={fieldErrors['details.sku'] ? 'err-field-sku' : 'hint-field-sku'}
          onChange={(e) => onChange({ sku: e.target.value })}
        />
        <p id="hint-field-sku" className="hint">3..30 символів, унікальний у всьому каталозі.</p>
        <FieldError id="err-field-sku" message={fieldErrors['details.sku']} />
      </div>

      <div className="field">
        <label htmlFor="field-brand">Бренд *</label>
        <input
          ref={(el) => { fieldRefs.current['details.brand'] = el; }}
          id="field-brand"
          type="text"
          placeholder="Демо Альфа"
          value={values.brand}
          aria-invalid={Boolean(fieldErrors['details.brand'])}
          aria-describedby={fieldErrors['details.brand'] ? 'err-field-brand' : 'hint-field-brand'}
          onChange={(e) => onChange({ brand: e.target.value })}
        />
        <p id="hint-field-brand" className="hint">1..60 символів після trim.</p>
        <FieldError id="err-field-brand" message={fieldErrors['details.brand']} />
      </div>

      <div className="field field-full">
        <label htmlFor="field-tags">Теги (через кому, до 5 тегів)</label>
        <input
          ref={(el) => { fieldRefs.current.tags = el; }}
          id="field-tags"
          type="text"
          placeholder="навчальний, популярний"
          value={values.tagsInput}
          aria-invalid={Boolean(fieldErrors.tags)}
          aria-describedby={fieldErrors.tags ? 'err-field-tags' : 'hint-field-tags'}
          onChange={(e) => onChange({ tagsInput: e.target.value })}
        />
        <p id="hint-field-tags" className="hint">0..5 унікальних тегів по 1..24 символи.</p>
        {parsedTagsPreview.tags.length > 0 ? (
          <ul className="tags" aria-label="Попередній перегляд тегів">
            {parsedTagsPreview.tags.map((tag, idx) => (
              <li key={`${tag}-${idx}`} className="tag">#{tag}</li>
            ))}
          </ul>
        ) : null}
        <FieldError id="err-field-tags" message={fieldErrors.tags} />
      </div>

      <div className="field field-full">
        <label htmlFor="field-description">Опис товару</label>
        <textarea
          ref={(el) => { fieldRefs.current.description = el; }}
          id="field-description"
          rows={4}
          value={values.description}
          aria-invalid={Boolean(fieldErrors.description)}
          aria-describedby={fieldErrors.description ? 'err-field-description' : 'hint-field-description'}
          onChange={(e) => onChange({ description: e.target.value })}
        />
        <p id="hint-field-description" className="hint">
          До 2000 символів ({values.description.trim().length} / 2000).
        </p>
        <FieldError id="err-field-description" message={fieldErrors.description} />
      </div>

      <div className="field field-full">
        <label className="check-label">
          <input
            type="checkbox"
            checked={values.isActive}
            onChange={(e) => onChange({ isActive: e.target.checked })}
          />
          <span>Товар активний (доступний для оформлення заявок)</span>
        </label>
      </div>
    </div>
  );
}
