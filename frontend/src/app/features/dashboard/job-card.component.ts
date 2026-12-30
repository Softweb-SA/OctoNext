import { Component, computed, inject, input, signal } from '@angular/core';
import { finalize } from 'rxjs/operators';
import { Observable } from 'rxjs';
import { I18nService } from '../../core/i18n/i18n.service';
import { OctoprintFile } from '../../core/models/files.model';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { FeedbackService } from '../../core/services/feedback.service';
import { LayersService } from '../../core/services/layers.service';
import { PrintGuardService } from '../../core/services/print-guard.service';
import { PrinterStore } from '../../core/state/printer.store';
import { summarizeHistory } from '../../core/utils/files';
import { formatClock, formatShort } from '../../core/utils/format';
import { ModalService } from '../../shared/ui/modal.service';

@Component({
  selector: 'app-job-card',
  template: `
    <article class="card job">
      <div class="info">
        <span class="dim">{{ i18n.t('job.current') }}</span>
        <h2 [title]="store.jobName()">{{ store.jobName() || i18n.t('job.none') }}</h2>
        <div class="bar" role="progressbar" [attr.aria-label]="i18n.t('job.current')" aria-valuemin="0" aria-valuemax="100" [attr.aria-valuenow]="percent()">
          <div class="fill" [style.width.%]="percent()"></div>
        </div>
        <div class="facts">
          @for (fact of facts(); track $index) { <span>{{ fact }}</span> }
        </div>
      </div>

      <div class="actions">
        @if (!auth.can('PRINT')) {
          <!-- nothing to offer -->
        } @else if (guard.jobInProgress()) {
          <button type="button" class="btn big" [title]="i18n.t(store.paused() ? 'tip.resume' : 'tip.pause')" (click)="togglePause()" [disabled]="busy()">
            <span class="material-symbols-rounded" aria-hidden="true">{{ store.paused() ? 'play_arrow' : 'pause' }}</span>
            {{ i18n.t(store.paused() ? 'job.resume' : 'job.pause') }}
          </button>
          <button type="button" class="btn big danger" [title]="i18n.t('tip.cancel')" (click)="cancel()" [disabled]="busy()">
            <span class="material-symbols-rounded" aria-hidden="true">stop</span>
            {{ i18n.t('job.cancel') }}
          </button>
        } @else {
          <button type="button" class="btn big primary" [title]="i18n.t('tip.print')" (click)="start()" [disabled]="busy() || !store.jobName() || !store.operational()">
            <span class="material-symbols-rounded" aria-hidden="true">play_arrow</span>
            {{ i18n.t('job.print') }}
          </button>
        }
      </div>

      <dl class="history">
        <div>
          <dt class="dim">{{ i18n.t('job.lastPrint') }}</dt>
          @if (history().last; as last) {
            <dd [title]="last.name">{{ last.name }}</dd>
            <dd class="dim">{{ short(last.printTime) }}, {{ i18n.dateTime(last.date * 1000) }}</dd>
          } @else {
            <dd class="dim">{{ i18n.t('job.noHistory') }}</dd>
          }
        </div>
        @if (history().averageSeconds) {
          <div>
            <dt class="dim">{{ i18n.t('job.average') }}</dt>
            <dd>{{ short(history().averageSeconds) }}</dd>
            <dd class="dim">{{ i18n.t('job.recorded', { count: history().count }) }}</dd>
          </div>
        }
      </dl>
    </article>
  `,
  styles: `
    .job {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto minmax(200px, 300px);
      align-items: center;
      gap: 1.25rem;
      background: linear-gradient(135deg, rgb(var(--cyan) / 0.08), rgb(var(--violet) / 0.08)), var(--surface);
    }
    h2 { font-size: 1.25rem; }
    h2, dd { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
    .info { display: grid; gap: 0.45rem; min-width: 0; }
    .facts { display: flex; flex-wrap: wrap; gap: 0.2rem 1.1rem; min-height: 1.3em; font-size: 0.88rem; font-variant-numeric: tabular-nums; }
    .bar { height: 10px; border: 1px solid var(--border); border-radius: 999px; overflow: hidden; background: rgb(var(--inset) / 0.6); }
    .fill { height: 100%; background: linear-gradient(90deg, var(--accent), var(--accent-2)); transition: width 600ms ease; }
    .actions { display: flex; gap: 0.5rem; }
    .history { display: grid; gap: 0.6rem; margin: 0; padding-left: 1.1rem; border-left: 1px solid var(--border); }
    .history div { min-width: 0; }
    dd { margin: 0; font-size: 0.92rem; }
    dd.dim { font-size: 0.8rem; }

    @media (max-width: 1200px) {
      .job { grid-template-columns: minmax(0, 1fr) auto; }
      .history { grid-column: 1 / -1; grid-template-columns: repeat(2, minmax(0, 1fr)); padding: 0.8rem 0 0; border: 0; border-top: 1px solid var(--border); }
    }
    @media (max-width: 720px) {
      .job { grid-template-columns: minmax(0, 1fr); }
      .actions .btn { flex: 1; padding-inline: 0.6rem; }
    }
  `,
})
export class JobCardComponent {
  private readonly api = inject(ApiService);
  private readonly feedback = inject(FeedbackService);
  private readonly modal = inject(ModalService);
  private readonly layers = inject(LayersService);
  protected readonly auth = inject(AuthService);
  protected readonly guard = inject(PrintGuardService);
  protected readonly i18n = inject(I18nService);
  protected readonly store = inject(PrinterStore);

  readonly files = input.required<OctoprintFile[]>();
  protected readonly busy = signal(false);
  protected readonly short = formatShort;
  protected readonly history = computed(() => summarizeHistory(this.files()));
  protected readonly percent = computed(() => Math.round((this.store.progress()?.completion ?? 0) * 10) / 10);

  // Recomputed with every progress message, so the end time follows the estimate.
  protected readonly facts = computed(() => {
    if (!this.guard.jobInProgress()) return [];
    const { printTime, printTimeLeft } = this.store.progress() ?? {};
    const layer = this.layers.layer();
    const z = this.store.currentZ();
    const facts = [this.i18n.t('job.complete', { percent: this.percent() })];
    if (printTimeLeft) {
      facts.push(this.i18n.t('job.left', { time: formatShort(printTimeLeft) }));
      if (!this.store.paused()) facts.push(this.i18n.t('job.ends', { time: this.i18n.clock(Date.now() + printTimeLeft * 1000) }));
    }
    if (printTime) facts.push(this.i18n.t('job.elapsed', { time: formatClock(printTime) }));
    if (layer?.current) facts.push(this.i18n.t('job.layer', layer));
    if (z !== null) facts.push(this.i18n.t('job.height', { z: z.toFixed(2) }));
    return facts;
  });

  protected async start() {
    const ok = await this.modal.confirm({
      title: this.i18n.t('job.startTitle'),
      body: this.i18n.t('job.startBody', { name: this.store.jobName() }),
      confirmText: this.i18n.t('job.print'),
    });
    if (ok) this.run(this.api.sendJobCommand('start'), this.i18n.t('job.started'), this.i18n.t('job.startFailed'));
  }

  // The wanted state is sent, not "toggle": two quick clicks must not cancel each other out.
  protected togglePause() {
    this.run(this.api.setPaused(!this.store.paused()));
  }

  protected async cancel() {
    const ok = await this.modal.confirm({
      title: this.i18n.t('job.cancelTitle'),
      body: this.i18n.t('job.cancelBody'),
      confirmText: this.i18n.t('job.cancelTitle'),
      cancelText: this.i18n.t('job.keepPrinting'),
      danger: true,
    });
    if (ok) this.run(this.api.sendJobCommand('cancel'), this.i18n.t('job.cancelled'));
  }

  private run(request: Observable<unknown>, done?: string, failed = this.i18n.t('common.failed')) {
    this.busy.set(true);
    request.pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => done && this.feedback.info(done),
      error: () => this.feedback.error(failed),
    });
  }
}
