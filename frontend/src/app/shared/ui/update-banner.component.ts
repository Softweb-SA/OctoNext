import { Component, computed, effect, inject, signal } from '@angular/core';
import { TranslationKey } from '../../core/i18n/en';
import { I18nService } from '../../core/i18n/i18n.service';
import { PrintGuardService } from '../../core/services/print-guard.service';
import { UpdateItem, UpdatePhase, UpdatesService } from '../../core/services/updates.service';
import { formatClock } from '../../core/utils/format';

const KEY = 'octonext.update.hidden';
const TEXT: Record<UpdatePhase, TranslationKey> = { installing: 'updates.installing', restarting: 'updates.restarting', manual: 'updates.manual', failed: 'updates.failed' };

/** On top of every page: a new version, and how far its installation is. */
@Component({
  selector: 'app-update-banner',
  template: `
    @if (updates.progress(); as p) {
      <div class="bar" role="status" [class.bad]="p.phase === 'failed'">
        @if (updates.running()) { <span class="logo loading" aria-hidden="true"></span> } @else { <span class="material-symbols-rounded" aria-hidden="true">{{ p.phase === 'failed' ? 'error' : 'check_circle' }}</span> }
        <span class="text">{{ i18n.t(text[p.phase], { name: p.name }) }}</span>
        @if (updates.running()) { <span class="dim">{{ elapsed() }}</span> }
        @else { <button type="button" class="btn" (click)="updates.dismiss()">{{ i18n.t('common.close') }}</button> }
      </div>
    } @else if (item(); as u) {
      <div class="bar" role="status">
        <span class="material-symbols-rounded" aria-hidden="true">system_update_alt</span>
        <span class="text"><strong>{{ i18n.t('updates.new', { name: u.name, version: u.latest ?? '' }) }}</strong>
          @if (u.notes) { <a [href]="u.notes" target="_blank" rel="noopener noreferrer">{{ i18n.t('updates.notes') }}</a> }
        </span>
        <button type="button" class="btn primary" (click)="updates.install(u)" [disabled]="guard.jobInProgress()" [title]="i18n.t(guard.jobInProgress() ? 'updates.locked' : 'updates.installHint')">{{ i18n.t('updates.install') }}</button>
        <button type="button" class="iconbtn" (click)="hide(u)" [title]="i18n.t('updates.later')" [attr.aria-label]="i18n.t('updates.later')"><span class="material-symbols-rounded">close</span></button>
      </div>
    }
  `,
  styles: `
    .bar { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem 0.9rem; margin-bottom: 1rem; padding: 0.7rem 0.9rem; border: 1px solid rgb(var(--cyan) / 0.45); border-radius: var(--radius-sm); background: linear-gradient(120deg, rgb(var(--cyan) / 0.14), rgb(var(--violet) / 0.14)); }
    .bar.bad { border-color: rgb(var(--red) / 0.5); background: rgb(var(--red) / 0.1); }
    .text { flex: 1 1 200px; min-width: 0; overflow-wrap: anywhere; }
    .logo.loading { width: 36px; height: 36px; }
    a { font-weight: 600; margin-left: 0.4rem; }
    .dim { font-variant-numeric: tabular-nums; }
  `,
})
export class UpdateBannerComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly guard = inject(PrintGuardService);
  protected readonly updates = inject(UpdatesService);
  protected readonly text = TEXT;
  private readonly hidden = signal(read());
  protected readonly item = computed(() => this.updates.available().find((u) => !this.hidden().includes(`${u.id} ${u.latest}`)) ?? null);

  private readonly now = signal(Date.now());
  protected readonly elapsed = computed(() => formatClock(Math.max(0, this.now() - (this.updates.progress()?.startedAt ?? this.now())) / 1000));

  constructor() {
    effect((onCleanup) => {
      if (!this.updates.running()) return;
      const timer = setInterval(() => this.now.set(Date.now()), 1000);
      onCleanup(() => clearInterval(timer));
    });
  }

  /** Until there is a newer one. It stays in the settings. */
  protected hide(u: UpdateItem) {
    this.hidden.update((h) => [...h, `${u.id} ${u.latest}`].slice(-20));
    try {
      localStorage.setItem(KEY, JSON.stringify(this.hidden()));
    } catch {
      // storage blocked: hidden until reload
    }
  }
}

function read(): string[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(list) ? list.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}
