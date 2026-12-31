import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { finalize } from 'rxjs/operators';
import { ModalService } from '../../shared/ui/modal.service';
import { I18nService } from '../i18n/i18n.service';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';
import { PrintGuardService } from './print-guard.service';

export interface UpdateItem {
  id: string;
  name: string;
  installed: string;
  /** Null when the check failed. */
  latest: string | null;
  available: boolean;
  /** GitHub answers only a few questions per hour. */
  limited: boolean;
  notes: string | null;
}

/** As OctoPrint's Software Update plugin sends it. */
export interface UpdateCheckResponse {
  information?: Record<string, {
    displayName?: string;
    displayVersion?: string;
    updateAvailable?: boolean;
    updatePossible?: boolean;
    error?: string | null;
    releaseNotes?: string | null;
    disabled?: boolean;
    information?: { remote?: { value?: string | null; name?: string | null; release_notes?: string | null } };
  }>;
}

export type UpdatePhase = 'installing' | 'restarting' | 'manual' | 'failed';

const CHECK_EVERY_MS = 6 * 3600 * 1000;
const RESTART_LIMIT_MS = 10 * 60 * 1000;
/** OctoPrint needs a moment before it goes down; an answer until then comes from the old one. */
const GOING_DOWN_MS = 25_000;

/** New versions of OctoPrint and its plugins, found and installed by OctoPrint's own Software Update plugin. */
@Injectable({ providedIn: 'root' })
export class UpdatesService {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly guard = inject(PrintGuardService);
  private readonly i18n = inject(I18nService);
  private readonly modal = inject(ModalService);

  readonly items = signal<UpdateItem[]>([]);
  readonly checking = signal(false);
  readonly checkFailed = signal(false);
  readonly progress = signal<{ name: string; phase: UpdatePhase; startedAt: number } | null>(null);
  readonly running = computed(() => ['installing', 'restarting'].includes(this.progress()?.phase ?? ''));
  readonly available = computed(() => (this.auth.can('PLUGIN_SOFTWAREUPDATE_UPDATE') ? this.items().filter((i) => i.available) : []));

  constructor() {
    effect((onCleanup) => {
      if (!this.auth.can('PLUGIN_SOFTWAREUPDATE_CHECK')) return;
      untracked(() => this.check());
      const timer = setInterval(() => this.check(), CHECK_EVERY_MS);
      onCleanup(() => clearInterval(timer));
    });
  }

  /** OctoPrint remembers the last answer for a day; force asks GitHub again. */
  check(force = false) {
    if (this.checking() || this.running()) return;
    this.checking.set(true);
    this.api.checkUpdates(force).pipe(finalize(() => this.checking.set(false))).subscribe({
      next: (res) => {
        this.checkFailed.set(false);
        this.items.set(toItems(res));
      },
      error: () => this.checkFailed.set(true),
    });
  }

  /** Asks first. Never during a print: OctoPrint would queue it and restart right after the job. */
  async install(item: UpdateItem) {
    const version = item.latest ?? '';
    const ok = await this.modal.confirm({ title: this.i18n.t('updates.askTitle', { name: item.name, version }), body: this.i18n.t('updates.askBody'), confirmText: this.i18n.t('updates.install') });
    if (!ok || this.running() || this.guard.jobInProgress()) return;
    this.progress.set({ name: item.name, phase: 'installing', startedAt: Date.now() });
    this.api.installUpdate(item.id).subscribe({ error: () => this.setPhase('failed') });
  }

  /** Messages of the Software Update plugin, also when somebody else started the update. */
  handleMessage(data: unknown) {
    const { type, data: details } = (data ?? {}) as { type?: string; data?: { name?: string } };
    switch (type) {
      case 'updating':
        this.progress.update((p) => ({ name: details?.name ?? p?.name ?? '', phase: 'installing', startedAt: p?.startedAt ?? Date.now() }));
        break;
      case 'restarting': this.restarting(); break;
      case 'restart_manually': case 'restart_failed': case 'success': this.setPhase('manual'); break;
      case 'update_failed': case 'error': this.setPhase('failed'); break;
      case 'update_versions': this.check(); break;
    }
  }

  /** The message about the restart may be lost together with the connection. */
  connectionLost() {
    if (this.progress()?.phase === 'installing') this.restarting();
  }

  dismiss() {
    if (this.running()) return;
    this.progress.set(null);
    this.check();
  }

  private setPhase(phase: UpdatePhase) {
    this.progress.update((p) => p && { ...p, phase });
  }

  private restarting() {
    if (!this.progress() || this.progress()?.phase === 'restarting') return;
    this.setPhase('restarting');
    const started = Date.now();
    let wasDown = false;
    const ask = () => this.api.isUp().subscribe((up) => {
      const waited = Date.now() - started;
      wasDown ||= !up;
      if (up && (wasDown || waited > GOING_DOWN_MS)) location.reload();
      else if (waited > RESTART_LIMIT_MS) this.setPhase('failed');
      else setTimeout(ask, 2000);
    });
    ask();
  }
}

/** Those with a new version first, then OctoNext and OctoPrint, then by name. */
export function toItems(res: UpdateCheckResponse): UpdateItem[] {
  const rank = (i: UpdateItem) => (i.available ? 0 : i.id === 'octonext' ? 1 : i.id === 'octoprint' ? 2 : 3);
  return Object.entries(res.information ?? {})
    .filter(([, i]) => !i.disabled)
    .map(([id, i]): UpdateItem => {
      const remote = i.information?.remote;
      const notes = i.releaseNotes || remote?.release_notes;
      return {
        id,
        name: i.displayName || id,
        installed: i.displayVersion ?? '',
        latest: i.error ? null : (remote?.name || remote?.value) ?? null,
        available: Boolean(i.updateAvailable && i.updatePossible),
        limited: i.error === 'ratelimit',
        notes: notes && /^https:\/\//.test(notes) ? notes : null,
      };
    })
    .sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
}
