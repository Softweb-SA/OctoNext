import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { I18nService } from '../../core/i18n/i18n.service';
import { ApiService, CameraSettings } from '../../core/services/api.service';
import { FeedbackService } from '../../core/services/feedback.service';

const EMPTY: CameraSettings = { stream: '', snapshot: '', flipH: false, flipV: false, rotate90: false };

/** The camera that comes with OctoPrint. Others have their own plugin and their own settings. */
@Component({
  selector: 'app-camera-settings',
  imports: [FormsModule],
  template: `
    <article class="card">
      <header><h2>{{ i18n.t('camera.title') }}</h2></header>
      <form (ngSubmit)="save()">
        <label class="field">
          <span>{{ i18n.t('settings.stream') }}</span>
          <input class="input" name="stream" type="text" maxlength="500" autocomplete="off" spellcheck="false" [ngModel]="draft().stream" (ngModelChange)="patch({ stream: $event })" [attr.aria-invalid]="!streamOk()" />
          @if (!streamOk()) { <small class="bad" role="alert">{{ i18n.t('settings.badStream') }}</small> }
        </label>
        <label class="field">
          <span>{{ i18n.t('settings.snapshot') }}</span>
          <input class="input" name="snapshot" type="text" maxlength="500" autocomplete="off" spellcheck="false" [ngModel]="draft().snapshot" (ngModelChange)="patch({ snapshot: $event })" [attr.aria-invalid]="!snapshotOk()" />
          @if (!snapshotOk()) { <small class="bad" role="alert">{{ i18n.t('settings.badSnapshot') }}</small> }
        </label>
        <div class="checks">
          <label><input type="checkbox" name="flipH" [ngModel]="draft().flipH" (ngModelChange)="patch({ flipH: $event })" /> {{ i18n.t('settings.flipH') }}</label>
          <label><input type="checkbox" name="flipV" [ngModel]="draft().flipV" (ngModelChange)="patch({ flipV: $event })" /> {{ i18n.t('settings.flipV') }}</label>
          <label><input type="checkbox" name="rotate90" [ngModel]="draft().rotate90" (ngModelChange)="patch({ rotate90: $event })" /> {{ i18n.t('settings.rotate') }}</label>
        </div>
        <button type="submit" class="btn primary" [disabled]="busy() || !loaded() || !streamOk() || !snapshotOk()">{{ i18n.t('common.save') }}</button>
      </form>
    </article>
  `,
  styles: `
    form { display: grid; gap: 0.9rem; }
    .checks { display: flex; flex-wrap: wrap; gap: 0.6rem 1.2rem; }
    .checks label { display: inline-flex; align-items: center; gap: 0.45rem; min-height: 32px; cursor: pointer; }
    input[type='checkbox'] { width: 18px; height: 18px; accent-color: var(--accent); }
    .bad { color: var(--red-text); }
    .btn { justify-self: start; }
  `,
})
export class CameraSettingsComponent {
  private readonly api = inject(ApiService);
  private readonly feedback = inject(FeedbackService);
  protected readonly i18n = inject(I18nService);
  protected readonly busy = signal(false);
  protected readonly loaded = signal(false);
  protected readonly draft = signal(EMPTY);
  // The browser opens the live picture, so a path is enough. OctoPrint itself fetches the still picture and needs a full address.
  protected readonly streamOk = computed(() => /^$|^(\/|https?:\/\/|webrtcs?:\/\/)\S*$/i.test(this.draft().stream));
  protected readonly snapshotOk = computed(() => /^$|^https?:\/\/\S+$/i.test(this.draft().snapshot));

  constructor() {
    this.api.getCameraSettings().subscribe({
      next: (c) => {
        this.draft.set({ ...EMPTY, ...c });
        this.loaded.set(true);
      },
      error: () => this.feedback.error(this.i18n.t('common.failed')),
    });
  }

  protected patch(change: Partial<CameraSettings>) {
    this.draft.update((d) => ({ ...d, ...change }));
  }

  protected save() {
    if (!this.loaded() || !this.streamOk() || !this.snapshotOk()) return;
    this.busy.set(true);
    this.api.saveCameraSettings(this.draft()).pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => this.feedback.info(this.i18n.t('settings.saved')),
      error: () => this.feedback.error(this.i18n.t('common.failed')),
    });
  }
}
