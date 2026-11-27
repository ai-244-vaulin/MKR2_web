import { Component, input } from '@angular/core';

@Component({
  selector: 'app-section-panel',
  standalone: true,
  templateUrl: './section-panel.component.html',
})
export class SectionPanelComponent {
  readonly title = input.required<string>();
  readonly subtitle = input<string>('');
  readonly badge = input<string>('');
}
