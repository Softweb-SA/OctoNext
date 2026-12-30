import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { I18nService } from '../../core/i18n/i18n.service';
import { HEATER_LIMITS, HeatersService } from '../../core/services/heaters.service';
import { clamp } from '../../core/utils/format';

@Component({
  selector: 'app-heat-card',
  imports: [FormsModule],
  template: `
    <article class="card">
      <header><h2>{{ i18n.t('control.heat') }}</h2></header>
      @for (r of rows; track r.id) {
        <label class="field">
          <span>{{ i18n.t(r.label) }}</span>
          <span class="row">
            <input class="input" type="number" min="0" [max]="r.max" [ngModel]="r.value()" (ngModelChange)="r.value.set($event)" />
            <button type="button" class="btn" (click)="r.send(whole(r.value(), r.max))" [disabled]="heaters.disabled()">{{ i18n.t('common.set') }}</button>
          </span>
        </label>
      }
    </article>
  `,
})
export class HeatCardComponent {
  protected readonly heaters = inject(HeatersService);
  protected readonly i18n = inject(I18nService);

  protected readonly rows = [
    { id: 'tool', label: 'control.hotendTarget', max: HEATER_LIMITS.tool, value: signal<number | null>(200), send: (v: number) => this.heaters.setOne('tool', v) },
    { id: 'bed', label: 'control.bedTarget', max: HEATER_LIMITS.bed, value: signal<number | null>(60), send: (v: number) => this.heaters.setOne('bed', v) },
    { id: 'fan', label: 'control.fan', max: 100, value: signal<number | null>(50), send: (v: number) => this.heaters.setFan(v) },
  ] as const;

  protected whole(value: number | null, max: number) { return Math.round(clamp(value, 0, max)); }
}
