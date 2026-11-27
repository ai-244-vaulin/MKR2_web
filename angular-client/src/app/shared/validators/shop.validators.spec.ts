import { FormArray, FormControl, FormGroup } from '@angular/forms';
import { formatUtcTimestamp, minorToUahInput, uahStringToMinor } from '../../core/utils/money-time.utils';
import {
  priceRangeValidator,
  safeIntegerRangeValidator,
  skuValidator,
  tagItemValidator,
  tagsArrayValidator,
} from './shop.validators';

describe('shop.validators & money-time utils', () => {
  it('validates SKU length bounds after trim', () => {
    const validator = skuValidator();

    expect(validator(new FormControl('SKU'))).toBeNull();
    expect(validator(new FormControl('  SKU-V02-001  '))).toBeNull();
    expect(validator(new FormControl('A'.repeat(30)))).toBeNull();

    expect(validator(new FormControl(''))).toEqual({
      skuLength: { min: 3, max: 30, actual: 0 },
    });
    expect(validator(new FormControl('   '))).toEqual({
      skuLength: { min: 3, max: 30, actual: 0 },
    });
    expect(validator(new FormControl('AB'))).toEqual({
      skuLength: { min: 3, max: 30, actual: 2 },
    });
    expect(validator(new FormControl('X'.repeat(31)))).toEqual({
      skuLength: { min: 3, max: 30, actual: 31 },
    });
  });

  it('validates tags FormArray: empty array allowed, empty item rejected, duplicates and >5 items rejected', () => {
    const createTagControl = (val: string) =>
      new FormControl<string>(val, { nonNullable: true, validators: [tagItemValidator()] });

    const tagsArray = new FormArray<FormControl<string>>([], {
      validators: [tagsArrayValidator(5)],
    });

    expect(tagsArray.valid).toBe(true);
    expect(tagsArray.errors).toBeNull();

    tagsArray.push(createTagControl(''));
    expect(tagsArray.at(0).errors?.['tagItemLength']).toBeTruthy();
    expect(tagsArray.invalid).toBe(true);

    tagsArray.at(0).setValue('  Популярний  ');
    expect(tagsArray.valid).toBe(true);

    tagsArray.push(createTagControl('популярний'));
    expect(tagsArray.errors?.['tagsDuplicate']).toEqual({ duplicates: ['популярний'] });
    expect(tagsArray.invalid).toBe(true);

    tagsArray.at(1).setValue('новинка');
    tagsArray.push(createTagControl('акція'));
    tagsArray.push(createTagControl('побут'));
    tagsArray.push(createTagControl('хіт'));
    expect(tagsArray.length).toBe(5);
    expect(tagsArray.valid).toBe(true);

    tagsArray.push(createTagControl('шостий'));
    expect(tagsArray.errors?.['tagsMaxCount']).toEqual({ max: 5, actual: 6 });
    expect(tagsArray.invalid).toBe(true);
  });

  it('validates min <= max price range on filter group', () => {
    const group = new FormGroup(
      {
        minPriceUah: new FormControl(''),
        maxPriceUah: new FormControl(''),
      },
      { validators: [priceRangeValidator('minPriceUah', 'maxPriceUah')] }
    );

    expect(group.valid).toBe(true);

    group.setValue({ minPriceUah: '125.50', maxPriceUah: '125.50' });
    expect(group.errors).toBeNull();

    group.setValue({ minPriceUah: '50.00', maxPriceUah: '200.99' });
    expect(group.errors).toBeNull();

    group.setValue({ minPriceUah: '300.01', maxPriceUah: '300.00' });
    expect(group.errors?.['priceRangeInvalid']).toEqual({
      minMinor: 30001,
      maxMinor: 30000,
    });
  });

  it('converts hryvnias to minor units without float rounding bugs and formats UTC timestamps', () => {
    expect(uahStringToMinor('0')).toBe(0);
    expect(uahStringToMinor('19.99')).toBe(1999);
    expect(uahStringToMinor('125,5')).toBe(12550);
    expect(uahStringToMinor('1000000.00')).toBe(100_000_000);
    expect(uahStringToMinor('1000000.01')).toBeNull();
    expect(uahStringToMinor('-1')).toBeNull();
    expect(uahStringToMinor('12.345')).toBeNull();
    expect(minorToUahInput(12550)).toBe('125.50');

    const qtyValidator = safeIntegerRangeValidator(1, 10000, true);
    expect(qtyValidator(new FormControl(1))).toBeNull();
    expect(qtyValidator(new FormControl(10000))).toBeNull();
    expect(qtyValidator(new FormControl(0))).toEqual({ integerRange: { min: 1, max: 10000 } });
    expect(qtyValidator(new FormControl('2.5'))).toEqual({ integerRange: { min: 1, max: 10000 } });

    expect(formatUtcTimestamp('2026-12-01T08:05:09.000Z')).toBe('2026-12-01 08:05:09 (UTC)');
  });
});
