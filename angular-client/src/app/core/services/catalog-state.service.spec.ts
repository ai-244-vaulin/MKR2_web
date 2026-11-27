import { TestBed } from '@angular/core/testing';
import { Resource } from '../models/shop.models';
import { CatalogStateService } from './catalog-state.service';
import { ShortlistService } from './shortlist.service';

describe('CatalogStateService & ShortlistService', () => {
  let shortlist: ShortlistService;
  let catalogState: CatalogStateService;

  const sampleA: Resource = {
    id: 'res-01',
    categoryId: 'cat-01',
    title: 'Товар: Побут 01',
    description: 'Тестовий опис А',
    priceMinor: 10000,
    available: 8,
    isActive: true,
    version: 1,
    tags: ['побут'],
    details: { sku: 'SKU-V02-001', brand: 'Демо Альфа' },
  };

  const sampleB: Resource = {
    id: 'res-02',
    categoryId: 'cat-02',
    title: 'Товар: Навчання 02',
    description: 'Тестовий опис Б',
    priceMinor: 25000,
    available: 5,
    isActive: true,
    version: 1,
    tags: ['навчання'],
    details: { sku: 'SKU-V02-002', brand: 'Демо Бета' },
  };

  beforeEach(() => {
    globalThis.localStorage?.clear();
    TestBed.configureTestingModule({});
    shortlist = TestBed.inject(ShortlistService);
    catalogState = TestBed.inject(CatalogStateService);
  });

  it('recomputes derived shortlist and stock signals after immutable updateResourceInList', () => {
    catalogState.setCategories([
      { id: 'cat-01', name: 'Побут' },
      { id: 'cat-02', name: 'Навчання' },
    ]);
    catalogState.replaceResources([sampleA, sampleB]);

    const initialArrayRef = catalogState.resources();
    expect(shortlist.count()).toBe(0);
    expect(catalogState.shortlistedTotalMinor()).toBe(0);
    expect(catalogState.lowStockCount()).toBe(0);

    shortlist.toggle('res-01');
    shortlist.toggle('res-02');
    expect(shortlist.count()).toBe(2);
    expect(catalogState.shortlistedResources().map((r) => r.id)).toEqual(['res-01', 'res-02']);
    expect(catalogState.shortlistedTotalMinor()).toBe(35000);

    const updatedA: Resource = {
      ...sampleA,
      priceMinor: 15500,
      available: 2,
      version: 2,
    };
    catalogState.updateResourceInList(updatedA);

    const nextArrayRef = catalogState.resources();
    expect(nextArrayRef).not.toBe(initialArrayRef);
    expect(initialArrayRef[0]?.priceMinor).toBe(10000);
    expect(catalogState.shortlistedTotalMinor()).toBe(40500);
    expect(catalogState.lowStockCount()).toBe(1);

    shortlist.toggle('res-02');
    expect(shortlist.count()).toBe(1);
    expect(catalogState.shortlistedTotalMinor()).toBe(15500);
    expect(catalogState.missingShortlistIds()).toEqual([]);

    shortlist.toggle('res-25');
    expect(catalogState.missingShortlistIds()).toEqual(['res-25']);
    shortlist.remove('res-25');
    expect(catalogState.missingShortlistIds()).toEqual([]);
  });
});
