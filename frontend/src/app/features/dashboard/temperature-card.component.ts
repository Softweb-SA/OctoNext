import { Component, computed, inject, input } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { I18nService } from '../../core/i18n/i18n.service';
import { HEATER_LIMITS, Heater, HeatersService } from '../../core/services/heaters.service';
import { PrinterStore } from '../../core/state/printer.store';
import { CustomTargetStore } from './custom-target.store';

const CIRCUMFERENCE = 2 * Math.PI * 50;

@Component({
  selector: 'app-temperature-card',
  imports: [FormsModule],
  template: `
    <article class="card">
      <header><h2>{{ i18n.t(heater() === 'tool' ? 'temp.hotend' : 'temp.bed') }}</h2></header>
      <div class="gauge">
        <svg viewBox="0 0 120 120" aria-hidden="true">
          <circle class="track" cx="60" cy="60" r="50" />
          <circle class="fill" [class.bed]="heater() === 'bed'" cx="60" cy="60" r="50" [attr.stroke-dasharray]="circumference" [attr.stroke-dashoffset]="offset()" />
        </svg>
        <div class="value">
          <strong>{{ reading().actual?.toFixed(1) ?? '--' }}°</strong>
          <span class="dim">{{ i18n.t('temp.target', { value: reading().target ?? '--' }) }}</span>
        </div>
      </div>
      <div class="controls">
        <span class="dim">{{ i18n.t('temp.newTarget') }}</span>
        <div class="row">
          <button type="button" class="iconbtn" (click)="custom.set(heater(), target() - 5)" [title]="i18n.t('common.decrease')" [attr.aria-label]="i18n.t('common.decrease')">
            <span class="material-symbols-rounded">remove</span>
          </button>
          <input class="input" type="number" min="0" [max]="limit()" step="1" [attr.aria-label]="i18n.t('temp.newTarget')"
            [ngModel]="target()" (ngModelChange)="custom.set(heater(), $event)" [ngModelOptions]="{ updateOn: 'blur' }" />
          <button type="button" class="iconbtn" (click)="custom.set(heater(), target() + 5)" [title]="i18n.t('common.increase')" [attr.aria-label]="i18n.t('common.increase')">
            <span class="material-symbols-rounded">add</span>
          </button>
        </div>
        <button type="button" class="btn primary full" (click)="heaters.setOne(heater(), target())" [disabled]="heaters.disabled()">
          {{ i18n.t(heater() === 'tool' ? 'temp.setHotend' : 'temp.setBed', { value: target() }) }}
        </button>
      </div>
    </article>
  `,
  styles: `
    .card { height: 100%; }
    .gauge { position: relative; width: 100%; max-width: 170px; aspect-ratio: 1; margin: 0 auto; }
    svg { width: 100%; height: 100%; transform: rotate(-90deg); }
    circle { fill: none; stroke-width: 9; stroke-linecap: round; }
    .track { stroke: rgb(var(--slate) / 0.16); }
    .fill { stroke: var(--accent-3); transition: stroke-dashoffset 600ms ease; }
    .fill.bed { stroke: var(--accent); }
    .value { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; font-variant-numeric: tabular-nums; }
    strong { font-size: 1.6rem; font-weight: 600; letter-spacing: -0.03em; }
    .controls { display: grid; gap: 0.5rem; margin-top: auto; }
    .input { text-align: center; font-weight: 600; appearance: textfield; padding-inline: 0.2rem; }
    .input::-webkit-inner-spin-button { appearance: none; margin: 0; }

    @media (max-width: 720px) {
      .card { display: grid; grid-template-columns: 116px minmax(0, 1fr); align-items: center; }
      header { grid-column: 1 / -1; }
      strong { font-size: 1.25rem; }
      .value .dim { font-size: 0.7rem; }
    }
  `,
})
export class TemperatureCardComponent {
  protected readonly i18n = inject(I18nService);
  private readonly store = inject(PrinterStore);
  protected readonly heaters = inject(HeatersService);
  protected readonly custom = inject(CustomTargetStore);

  readonly heater = input.required<Heater>();
  protected readonly circumference = CIRCUMFERENCE;
  protected readonly limit = computed(() => HEATER_LIMITS[this.heater()]);
  protected readonly target = computed(() => this.custom.targets()[this.heater()]);
  protected readonly reading = computed(() => this.store.temperature()[this.heater() === 'tool' ? 'tool0' : 'bed']);
  protected readonly offset = computed(() => CIRCUMFERENCE * (1 - Math.min(1, Math.max(0, (this.reading().actual ?? 0) / this.limit()))));
}
