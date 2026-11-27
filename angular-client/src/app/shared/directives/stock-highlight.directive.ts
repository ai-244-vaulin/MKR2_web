import { computed, Directive, input } from '@angular/core';

export type StockVisualState = 'archived' | 'out' | 'low' | 'in';

@Directive({
  selector: '[appStockHighlight]',
  standalone: true,
  host: {
    '[class.stock-badge]': 'true',
    '[class.stock-out]': 'stockState() === "out"',
    '[class.stock-low]': 'stockState() === "low"',
    '[class.stock-ok]': 'stockState() === "in"',
    '[class.stock-archived]': 'stockState() === "archived"',
    '[attr.data-stock-state]': 'stockState()',
    '[attr.aria-label]': 'ariaLabel()',
  },
})
export class StockHighlightDirective {
  readonly appStockHighlight = input.required<number>();
  readonly isActive = input<boolean>(true);

  readonly stockState = computed<StockVisualState>(() => {
    if (!this.isActive()) {
      return 'archived';
    }
    const qty = this.appStockHighlight();
    if (qty <= 0) {
      return 'out';
    }
    if (qty <= 3) {
      return 'low';
    }
    return 'in';
  });

  readonly ariaLabel = computed<string>(() => {
    const qty = this.appStockHighlight();
    switch (this.stockState()) {
      case 'archived':
        return `Товар архівовано (залишок: ${qty} од.)`;
      case 'out':
        return 'Немає в наявності (0 одиниць товару)';
      case 'low':
        return `Малий залишок: ${qty} од.`;
      case 'in':
        return `В наявності: ${qty} од.`;
    }
  });
}
