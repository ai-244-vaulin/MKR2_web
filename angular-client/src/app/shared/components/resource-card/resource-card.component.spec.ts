import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { Resource } from '../../../core/models/shop.models';
import { ResourceCardComponent } from './resource-card.component';

@Component({
  standalone: true,
  imports: [ResourceCardComponent],
  template: `
    @for (item of items(); track item.id) {
      <app-resource-card
        [resource]="item"
        [categoryName]="'Побут'"
        [shortlisted]="shortlistedIds().includes(item.id)"
        [isEditor]="true"
        (toggleShortlist)="onToggle($event)"
      />
    }
  `,
})
class HostCatalogTestComponent {
  readonly items = signal<readonly Resource[]>([
    Object.freeze({
      id: 'res-01',
      categoryId: 'cat-01',
      title: 'Настільний органайзер',
      description: 'Зручний органайзер для дому',
      priceMinor: 12550,
      available: 2,
      isActive: true,
      version: 1,
      tags: ['побут', 'новинка'],
      details: Object.freeze({ sku: 'SKU-V02-001', brand: 'Демо Альфа' }),
    }) as Resource,
    Object.freeze({
      id: 'res-02',
      categoryId: 'cat-01',
      title: 'Термочашка',
      description: 'Немає на складі',
      priceMinor: 0,
      available: 0,
      isActive: true,
      version: 1,
      tags: [],
      details: Object.freeze({ sku: 'SKU-V02-002', brand: 'Демо Бета' }),
    }) as Resource,
  ]);

  readonly shortlistedIds = signal<readonly string[]>([]);

  onToggle(id: string): void {
    this.shortlistedIds.update((ids) =>
      ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]
    );
  }
}

describe('ResourceCardComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [HostCatalogTestComponent],
      providers: [provideRouter([])],
    }).compileComponents();
  });

  it('formats price via MoneyMinorPipe, highlights stock level, and emits toggleShortlist without mutating input', async () => {
    const fixture = TestBed.createComponent(HostCatalogTestComponent);
    fixture.detectChanges();
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    const cards = el.querySelectorAll('.card');
    expect(cards.length).toBe(2);

    expect(cards[0]?.textContent).toContain('125,50 ₴');
    expect(cards[0]?.textContent).toContain('SKU-V02-001');
    expect(cards[1]?.textContent).toContain('0,00 ₴');

    const stockIndicators = el.querySelectorAll('[data-stock-state]');
    expect(stockIndicators[0]?.getAttribute('data-stock-state')).toBe('low');
    expect(stockIndicators[0]?.classList.contains('stock-low')).toBe(true);
    expect(stockIndicators[1]?.getAttribute('data-stock-state')).toBe('out');
    expect(stockIndicators[1]?.classList.contains('stock-out')).toBe(true);

    const shortlistBtn = cards[0]?.querySelector<HTMLButtonElement>('.btn-fav');
    expect(shortlistBtn?.textContent).toContain('В обране');

    shortlistBtn?.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.shortlistedIds()).toEqual(['res-01']);
    expect(shortlistBtn?.textContent).toContain('В обраному');
    expect(shortlistBtn?.getAttribute('aria-pressed')).toBe('true');
  });
});
