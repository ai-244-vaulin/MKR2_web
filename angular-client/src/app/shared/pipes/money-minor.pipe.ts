import { Pipe, PipeTransform } from '@angular/core';
import { formatMinorToUahDisplay } from '../../core/utils/money-time.utils';

@Pipe({
  name: 'moneyMinor',
  standalone: true,
  pure: true,
})
export class MoneyMinorPipe implements PipeTransform {
  transform(priceMinor: number | null | undefined): string {
    return formatMinorToUahDisplay(priceMinor);
  }
}
