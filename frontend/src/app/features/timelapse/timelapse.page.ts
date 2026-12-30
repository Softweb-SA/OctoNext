import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { I18nService } from '../../core/i18n/i18n.service';
import { TimelapseConfig, TimelapseFile, TimelapseResponse } from '../../core/models/timelapse.model';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { FeedbackService } from '../../core/services/feedback.service';
import { PrintGuardService } from '../../core/services/print-guard.service';
import { formatBytes } from '../../core/utils/format';
import { ModalService } from '../../shared/ui/modal.service';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { TimelapseSettingsComponent } from './timelapse-settings.component';

@Component({
  selector: 'app-timelapse-page',
  imports: [PageHeaderComponent, TimelapseSettingsComponent],
  template: `
    <app-page-header [title]="i18n.t('nav.timelapse')" [subtitle]="i18n.t('timelapse.subtitle')">
      <button type="button" class="btn" (click)="load()" [disabled]="busy()">{{ i18n.t('common.refresh') }}</button>
    </app-page-header>

    @if (data(); as d) {
      @if (!d.enabled) { <p class="note">{{ i18n.t('timelapse.disabled') }}</p> }
      <section class="grid">
        <article class="card">
          <header><h2>{{ i18n.t('timelapse.videos') }} <span class="badge">{{ d.files.length }}</span></h2></header>
          @if (playing(); as p) { <video controls autoplay [src]="p.url"></video> }
          <ul>
            @for (f of files(); track f.name) {
              <li>
                <div class="info"><span>{{ f.name }}</span><span class="dim">{{ size(f.bytes) }}, {{ f.date }}</span></div>
                <div class="row">
                  <button type="button" class="iconbtn" (click)="playing.set(f)" [title]="i18n.t('timelapse.play', { name: f.name })" [attr.aria-label]="i18n.t('timelapse.play', { name: f.name })"><span class="material-symbols-rounded">play_arrow</span></button>
                  <a class="iconbtn" [href]="f.url" download [title]="i18n.t('common.download')" [attr.aria-label]="i18n.t('common.download') + ': ' + f.name"><span class="material-symbols-rounded">download</span></a>
                  <button type="button" class="iconbtn danger" (click)="remove(f.name, false)" [disabled]="busy() || !auth.can('TIMELAPSE_DELETE')" [title]="i18n.t('common.delete')" [attr.aria-label]="i18n.t('common.delete') + ': ' + f.name"><span class="material-symbols-rounded">delete</span></button>
                </div>
              </li>
            } @empty {
              <li class="empty"><strong>{{ i18n.t('timelapse.empty') }}</strong><span>{{ i18n.t('timelapse.emptyHint') }}</span></li>
            }
          </ul>
        </article>

        <div class="side">
          <app-timelapse-settings [config]="d.config" [locked]="guard.jobInProgress() || busy()" [readonly]="!auth.can('TIMELAPSE_ADMIN')" (saved)="save($event)" />
          @if (d.unrendered?.length) {
            <article class="card">
              <header><h2>{{ i18n.t('timelapse.unrendered') }}</h2></header>
              <ul>
                @for (u of d.unrendered; track u.name) {
                  <li>
                    <div class="info"><span>{{ u.name }}</span><span class="dim">{{ size(u.bytes) }}@if (u.processing) {, {{ i18n.t('timelapse.busy') }}}</span></div>
                    <div class="row">
                      <button type="button" class="btn" (click)="render(u.name)" [disabled]="busy() || u.processing || guard.jobInProgress() || !auth.can('TIMELAPSE_MANAGE_UNRENDERED')">{{ i18n.t('timelapse.render') }}</button>
                      <button type="button" class="iconbtn danger" (click)="remove(u.name, true)" [disabled]="busy() || u.processing || !auth.can('TIMELAPSE_MANAGE_UNRENDERED')" [title]="i18n.t('common.delete')" [attr.aria-label]="i18n.t('common.delete') + ': ' + u.name"><span class="material-symbols-rounded">delete</span></button>
                    </div>
                  </li>
                }
              </ul>
            </article>
          }
        </div>
      </section>
    }
  `,
  styles: `
    .note { margin-bottom: 1rem; }
    .grid { display: grid; grid-template-columns: minmax(0, 2fr) minmax(280px, 1fr); gap: 1rem; align-items: start; }
    .side { display: grid; gap: 1rem; }
    video { width: 100%; max-height: 60vh; border-radius: var(--radius-sm); background: #000; }
    ul { display: grid; gap: 0.4rem; margin: 0; padding: 0; list-style: none; }
    li:not(.empty) { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 0.5rem; padding: 0.5rem 0.6rem 0.5rem 0.8rem; border: 1px solid var(--border); border-radius: var(--radius-sm); }
    .info { display: grid; flex: 1 1 160px; min-width: 0; overflow-wrap: anywhere; font-size: 0.92rem; }
    @media (max-width: 1000px) { .grid { grid-template-columns: minmax(0, 1fr); } }
  `,
})
export class TimelapsePage implements OnInit {
  private readonly api = inject(ApiService);
  private readonly feedback = inject(FeedbackService);
  private readonly modal = inject(ModalService);
  protected readonly auth = inject(AuthService);
  protected readonly guard = inject(PrintGuardService);
  protected readonly i18n = inject(I18nService);
  protected readonly size = formatBytes;
  protected readonly busy = signal(false);
  protected readonly data = signal<TimelapseResponse | null>(null);
  protected readonly playing = signal<TimelapseFile | null>(null);
  // Dates look like "2026-12-29 20:15", so text order is time order.
  protected readonly files = computed(() => [...(this.data()?.files ?? [])].sort((a, b) => b.date.localeCompare(a.date)));

  ngOnInit() { this.load(); }

  protected load() {
    this.busy.set(true);
    this.api.getTimelapses().pipe(finalize(() => this.busy.set(false))).subscribe({
      next: (res) => this.data.set(res),
      error: () => this.feedback.error(this.i18n.t('timelapse.loadFailed')),
    });
  }

  protected save(config: TimelapseConfig) {
    this.run(this.api.setTimelapseConfig(config), this.i18n.t('timelapse.saved'));
  }

  protected render(name: string) {
    this.run(this.api.renderTimelapse(name), this.i18n.t('timelapse.rendering'));
  }

  protected async remove(name: string, unrendered: boolean) {
    const ok = await this.modal.confirm({ title: this.i18n.t('common.delete'), body: this.i18n.t('timelapse.deleteBody', { name }), confirmText: this.i18n.t('common.delete'), danger: true });
    if (!ok) return;
    if (this.playing()?.name === name) this.playing.set(null);
    this.run(unrendered ? this.api.deleteUnrendered(name) : this.api.deleteTimelapse(name), this.i18n.t('files.deleted', { name }));
  }

  private run(request: Observable<unknown>, done: string) {
    this.busy.set(true);
    request.pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => {
        this.feedback.info(done);
        this.load();
      },
      error: () => this.feedback.error(this.i18n.t('common.failed')),
    });
  }
}
