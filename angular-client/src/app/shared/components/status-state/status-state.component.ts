import { Component, input, output } from '@angular/core';

export type StatusStateKind = 'loading' | 'empty' | 'error' | 'info';

@Component({
  selector: 'app-status-state',
  standalone: true,
  templateUrl: './status-state.component.html',
})
export class StatusStateComponent {
  readonly kind = input<StatusStateKind>('info');
  readonly title = input.required<string>();
  readonly message = input<string>('');
  readonly code = input<string>('');
  readonly retryLabel = input<string>('');

  readonly retry = output<void>();
}
