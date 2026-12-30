import { Component, inject, input, linkedSignal, output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslationKey } from '../../core/i18n/en';
import { I18nService } from '../../core/i18n/i18n.service';
import { TimelapseConfig, TimelapseType } from '../../core/models/timelapse.model';
import { clamp } from '../../core/utils/format';

@Component({
  selector: 'app-timelapse-settings',
  imports: [FormsModule],
  template: `
    <article class="card">
      <header><h2>{{ i18n.t('timelapse.recording') }}</h2></header>
      <label class="field">
        <span>{{ i18n.t('timelapse.mode') }}</span>
        <select class="input" [ngModel]="draft().type" (ngModelChange)="patch({ type: $event })" [disabled]="locked() || readonly()">
          @for (m of modes; track m.type) { <option [value]="m.type">{{ i18n.t(m.label) }}</option> }
        </select>
      </label>
      @if (draft().type === 'timed') {
        <label class="field">
          <span>{{ i18n.t('timelapse.interval') }}</span>
          <input class="input" type="number" min="1" max="3600" [ngModel]="draft().interval ?? 10" (ngModelChange)="patch({ interval: $event })" [disabled]="locked() || readonly()" />
        </label>
      }
      @if (draft().type !== 'off') {
        <label class="field">
          <span>{{ i18n.t('timelapse.fps') }}</span>
          <input class="input" type="number" min="1" max="60" [ngModel]="draft().fps ?? 25" (ngModelChange)="patch({ fps: $event })" [disabled]="locked() || readonly()" />
        </label>
      }
      @if (locked()) { <span class="dim">{{ i18n.t('timelapse.lockedWhilePrinting') }}</span> }
      <button type="button" class="btn primary" (click)="save()" [disabled]="locked() || readonly()">{{ i18n.t('common.save') }}</button>
    </article>
  `,
})
export class TimelapseSettingsComponent {
  protected readonly i18n = inject(I18nService);
  readonly config = input.required<TimelapseConfig>();
  readonly locked = input(false);
  /** The account may look but not change. */
  readonly readonly = input(false);
  readonly saved = output<TimelapseConfig>();
  protected readonly draft = linkedSignal(() => this.config());
  protected readonly modes: { type: TimelapseType; label: TranslationKey }[] = [
    { type: 'off', label: 'timelapse.off' }, { type: 'timed', label: 'timelapse.timed' }, { type: 'zchange', label: 'timelapse.zchange' },
  ];

  protected patch(change: Partial<TimelapseConfig>) {
    this.draft.update((d) => ({ ...d, ...change }));
  }

  // Fields that are not shown here (post roll, Z hop) go back unchanged.
  protected save() {
    const d = this.draft();
    if (d.type === 'off') return this.saved.emit({ type: 'off' });
    const fps = Math.round(clamp(d.fps ?? 25, 1, 60));
    this.saved.emit(d.type === 'timed' ? { ...d, fps, interval: Math.round(clamp(d.interval ?? 10, 1, 3600)) } : { ...d, fps });
  }
}
