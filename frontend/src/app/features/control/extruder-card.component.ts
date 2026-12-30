import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { I18nService } from '../../core/i18n/i18n.service';
import { GcodeService } from '../../core/services/gcode.service';
import { clamp } from '../../core/utils/format';

@Component({
  selector: 'app-extruder-card',
  imports: [FormsModule],
  template: `
    <article class="card">
      <header><h2>{{ i18n.t('control.extruder') }}</h2></header>
      <div class="pair">
        <label class="field">
          <span>{{ i18n.t('control.length') }}</span>
          <input class="input" type="number" min="1" max="200" [ngModel]="length()" (ngModelChange)="length.set($event)" />
        </label>
        <label class="field">
          <span>{{ i18n.t('control.speed') }}</span>
          <input class="input" type="number" min="60" max="6000" step="10" [ngModel]="speed()" (ngModelChange)="speed.set($event)" />
        </label>
      </div>
      <div class="pair">
        <button type="button" class="btn primary" [title]="i18n.t('tip.extrude')" (click)="run(1)" [disabled]="gcode.disabled()">{{ i18n.t('control.extrude') }}</button>
        <button type="button" class="btn" [title]="i18n.t('tip.retract')" (click)="run(-1)" [disabled]="gcode.disabled()">{{ i18n.t('control.retract') }}</button>
      </div>
      <p class="dim">{{ i18n.t('control.coldHint') }}</p>
    </article>
  `,
  styles: `
    .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem; align-items: end; }
    p { margin: 0; }
  `,
})
export class ExtruderCardComponent {
  protected readonly gcode = inject(GcodeService);
  protected readonly i18n = inject(I18nService);
  protected readonly length = signal<number | null>(5);
  protected readonly speed = signal<number | null>(300);

  protected run(direction: 1 | -1) {
    this.gcode.extrude(direction * clamp(this.length(), 1, 200), Math.round(clamp(this.speed(), 60, 6000)));
  }
}
