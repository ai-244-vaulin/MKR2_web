import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Resource } from '../../../core/models/shop.models';
import { StockHighlightDirective } from '../../directives/stock-highlight.directive';
import { MoneyMinorPipe } from '../../pipes/money-minor.pipe';

@Component({
  selector: 'app-resource-card',
  standalone: true,
  imports: [RouterLink, MoneyMinorPipe, StockHighlightDirective],
  templateUrl: './resource-card.component.html',
})
export class ResourceCardComponent {
  readonly resource = input.required<Resource>();
  readonly categoryName = input<string>('Категорія товару');
  readonly shortlisted = input<boolean>(false);
  readonly isEditor = input<boolean>(false);

  readonly toggleShortlist = output<string>();
  readonly selectResource = output<Resource>();

  onToggleShortlist(): void {
    this.toggleShortlist.emit(this.resource().id);
  }
}
