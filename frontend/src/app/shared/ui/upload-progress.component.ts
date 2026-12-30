import { Component, computed, effect, inject, signal } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';
import { UploadService } from '../../core/services/upload.service';
import { formatClock } from '../../core/utils/format';

@Component({
  selector: 'app-upload-progress',
  template: `
    @if (uploads.progress(); as p) {
      <div class="box" role="status">
        <div class="row">
          <span class="text">{{ i18n.t(p.percent < 100 ? 'upload.sending' : 'upload.storing', { name: p.name }) }}</span>
          <button type="button" class="btn" (click)="uploads.cancel()" [disabled]="p.percent === 100">{{ i18n.t('common.cancel') }}</button>
        </div>
        <progress max="100" [value]="p.percent" [attr.aria-label]="p.name"></progress>
        <div class="row dim">
          <span>{{ i18n.t('upload.step', { index: p.index, count: p.count }) }}</span>
          <span>{{ p.percent }}%, {{ elapsed() }}</span>
        </div>
      </div>
    }
  `,
  styles: `
    .box { display: grid; gap: 0.4rem; padding: 0.8rem; border: 1px solid rgb(var(--cyan) / 0.4); border-radius: var(--radius-sm); background: rgb(var(--cyan) / 0.07); }
    .row { justify-content: space-between; }
    .text { overflow-wrap: anywhere; }
    progress { width: 100%; height: 10px; accent-color: var(--accent); }
  `,
})
export class UploadProgressComponent {
  protected readonly uploads = inject(UploadService);
  protected readonly i18n = inject(I18nService);
  private readonly now = signal(Date.now());
  private readonly startedAt = computed(() => this.uploads.progress()?.startedAt ?? null);
  protected readonly elapsed = computed(() => formatClock((this.now() - (this.startedAt() ?? this.now())) / 1000));

  constructor() {
    effect((onCleanup) => {
      if (this.startedAt() === null) return;
      const timer = setInterval(() => this.now.set(Date.now()), 1000);
      onCleanup(() => clearInterval(timer));
    });
  }
}
