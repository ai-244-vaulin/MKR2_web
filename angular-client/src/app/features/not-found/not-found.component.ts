import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { SectionPanelComponent } from '../../shared/components/section-panel/section-panel.component';

@Component({
  selector: 'app-not-found',
  standalone: true,
  imports: [RouterLink, SectionPanelComponent],
  templateUrl: './not-found.component.html',
})
export class NotFoundComponent {}
