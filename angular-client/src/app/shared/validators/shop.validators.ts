import { AbstractControl, FormArray, ValidationErrors, ValidatorFn } from '@angular/forms';
import { uahStringToMinor } from '../../core/utils/money-time.utils';

const CONTROL_CHARS_REGEX = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/;
const CUSTOMER_CODE_REGEX = /^[A-Za-z0-9_-]{2,40}$/;

function codePointLength(value: string): number {
  return Array.from(value).length;
}

export function skuValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const trimmed = String(control.value ?? '').trim();
    const length = codePointLength(trimmed);
    if (length < 3 || length > 30 || CONTROL_CHARS_REGEX.test(trimmed)) {
      return { skuLength: { min: 3, max: 30, actual: length } };
    }
    return null;
  };
}

export function brandValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const trimmed = String(control.value ?? '').trim();
    const length = codePointLength(trimmed);
    if (length < 1 || length > 60 || CONTROL_CHARS_REGEX.test(trimmed)) {
      return { brandLength: { min: 1, max: 60, actual: length } };
    }
    return null;
  };
}

export function trimmedTitleValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const trimmed = String(control.value ?? '').trim();
    const length = codePointLength(trimmed);
    if (length < 2 || length > 120 || CONTROL_CHARS_REGEX.test(trimmed)) {
      return { titleLength: { min: 2, max: 120, actual: length } };
    }
    return null;
  };
}

export function trimmedDescriptionValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const trimmed = String(control.value ?? '').trim();
    const length = codePointLength(trimmed);
    if (length > 2000 || CONTROL_CHARS_REGEX.test(trimmed)) {
      return { descriptionLength: { max: 2000, actual: length } };
    }
    return null;
  };
}

export function uahPriceValidator(required = true): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const raw = String(control.value ?? '').trim();
    if (!raw) {
      return required ? { requiredPriceUah: true } : null;
    }
    if (uahStringToMinor(raw) === null) {
      return { invalidPriceUah: true };
    }
    return null;
  };
}

export function safeIntegerRangeValidator(min: number, max: number, required = true): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const rawValue = control.value;
    if (rawValue === null || rawValue === undefined || String(rawValue).trim() === '') {
      return required ? { integerRange: { min, max } } : null;
    }
    const str = String(rawValue).trim();
    if (!/^(0|[1-9]\d*)$/.test(str)) {
      return { integerRange: { min, max } };
    }
    const parsed = Number(str);
    if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) {
      return { integerRange: { min, max } };
    }
    return null;
  };
}

export function customerCodeValidator(required = true): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const trimmed = String(control.value ?? '').trim();
    if (!trimmed) {
      return required ? { invalidCustomerCode: true } : null;
    }
    if (!CUSTOMER_CODE_REGEX.test(trimmed)) {
      return { invalidCustomerCode: true };
    }
    return null;
  };
}

export function tagItemValidator(): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    const trimmed = String(control.value ?? '').trim();
    const length = codePointLength(trimmed);
    if (length < 1 || length > 24 || CONTROL_CHARS_REGEX.test(trimmed)) {
      return { tagItemLength: { min: 1, max: 24, actual: length } };
    }
    return null;
  };
}

// Порожній масив тегів дозволений (0..5), але дублікати без регістру відхиляються
export function tagsArrayValidator(maxItems = 5): ValidatorFn {
  return (control: AbstractControl): ValidationErrors | null => {
    if (!(control instanceof FormArray)) {
      return null;
    }
    const controls = control.controls;
    if (controls.length === 0) {
      return null;
    }

    const errors: ValidationErrors = {};
    if (controls.length > maxItems) {
      errors['tagsMaxCount'] = { max: maxItems, actual: controls.length };
    }

    const seen = new Set<string>();
    const duplicates = new Set<string>();

    for (const item of controls) {
      const normalized = String(item.value ?? '')
        .trim()
        .toLocaleLowerCase('uk-UA');
      if (!normalized) {
        continue;
      }
      if (seen.has(normalized)) {
        duplicates.add(normalized);
      } else {
        seen.add(normalized);
      }
    }

    if (duplicates.size > 0) {
      errors['tagsDuplicate'] = { duplicates: Array.from(duplicates) };
    }

    return Object.keys(errors).length > 0 ? errors : null;
  };
}

export function priceRangeValidator(
  minControlName = 'minPriceUah',
  maxControlName = 'maxPriceUah'
): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const minRaw = String(group.get(minControlName)?.value ?? '').trim();
    const maxRaw = String(group.get(maxControlName)?.value ?? '').trim();
    if (!minRaw || !maxRaw) {
      return null;
    }

    const minMinor = uahStringToMinor(minRaw);
    const maxMinor = uahStringToMinor(maxRaw);
    if (minMinor === null || maxMinor === null) {
      return null;
    }

    if (minMinor > maxMinor) {
      return { priceRangeInvalid: { minMinor, maxMinor } };
    }
    return null;
  };
}

export function detailPairValidator(
  fieldControlName = 'detailField',
  valueControlName = 'detailValue'
): ValidatorFn {
  return (group: AbstractControl): ValidationErrors | null => {
    const field = String(group.get(fieldControlName)?.value ?? '').trim();
    const value = String(group.get(valueControlName)?.value ?? '').trim();
    if (Boolean(field) !== Boolean(value)) {
      return { detailPairIncomplete: true };
    }
    return null;
  };
}
