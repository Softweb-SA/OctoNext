import { Component, inject } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';
import { PrintGuardService } from '../../core/services/print-guard.service';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { ExtruderCardComponent } from './extruder-card.component';
import { HeatCardComponent } from './heat-card.component';
import { MotionCardComponent } from './motion-card.component';

@Component({
  selector: 'app-control-page',
  imports: [ExtruderCardComponent, HeatCardComponent, MotionCardComponent, PageHeaderComponent],
  template: `
    <app-page-header [title]="i18n.t('nav.control')" [subtitle]="i18n.t('control.subtitle')" />
    @if (guard.motionLocked()) {
      <p class="note" role="status">
        <span class="material-symbols-rounded" aria-hidden="true">lock</span>
        {{ i18n.t(guard.active() ? 'guard.locked' : 'guard.notReady') }}
      </p>
    }
    <section class="grid">
      <app-motion-card />
      <app-extruder-card />
      <app-heat-card />
    </section>
  `,
  styles: `
    .note { margin-bottom: 1rem; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(320px, 100%), 1fr)); gap: 1rem; align-items: start; }
  `,
})
export class ControlPage {
  protected readonly guard = inject(PrintGuardService);
  protected readonly i18n = inject(I18nService);
}
