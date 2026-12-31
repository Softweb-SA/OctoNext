import { Component, effect, inject, signal, untracked } from '@angular/core';
import { finalize } from 'rxjs/operators';
import { TranslationKey } from '../../core/i18n/en';
import { I18nService } from '../../core/i18n/i18n.service';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ConfigService } from '../../core/services/config.service';
import { FeedbackService } from '../../core/services/feedback.service';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { CameraSettingsComponent } from './camera-settings.component';
import { UpdatesCardComponent } from './updates-card.component';

/** The settings needed most. Everything else opens at the right place of the classic settings dialog. */
@Component({
  selector: 'app-settings-page',
  imports: [CameraSettingsComponent, PageHeaderComponent, UpdatesCardComponent],
  template: `
    <app-page-header [title]="i18n.t('nav.settings')" />
    @if (auth.can('SETTINGS')) {
      <div class="grid">
        <app-updates-card class="wide" />
        <app-camera-settings />
        <div class="stack">
          <article class="card">
            <header><h2>OctoNext</h2></header>
            <label class="check">
              <input type="checkbox" [checked]="startPage()" (change)="setStartPage($any($event.target).checked)" [disabled]="busy() || startPage() === null" />
              <span><strong>{{ i18n.t('power.startPage') }}</strong><br /><span class="dim">{{ i18n.t('settings.startPageHint') }}</span></span>
            </label>
          </article>
          <article class="card">
            <header><h2>{{ i18n.t('settings.more') }}</h2></header>
            <p class="dim">{{ i18n.t('settings.moreHint') }}</p>
            <div class="links">
              @for (l of links; track l.label) {
                <a class="btn" [href]="classic(l.tab)" target="_blank" rel="noopener noreferrer"><span class="material-symbols-rounded" aria-hidden="true">{{ l.icon }}</span>{{ i18n.t(l.label) }}</a>
              }
            </div>
          </article>
        </div>
      </div>
    } @else {
      <article class="card"><p class="dim">{{ i18n.t('settings.noAccess') }}</p></article>
    }
  `,
  styles: `
    .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; align-items: start; }
    .wide { grid-column: 1 / -1; }
    .stack { display: grid; gap: 1rem; }
    .check { display: flex; align-items: flex-start; gap: 0.7rem; line-height: 1.5; cursor: pointer; }
    .check input { flex: none; width: 20px; height: 20px; margin-top: 0.1rem; accent-color: var(--accent); }
    .links { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 170px), 1fr)); gap: 0.5rem; }
    .links .btn { justify-content: flex-start; }
    p { margin: 0; }
    @media (max-width: 900px) { .grid { grid-template-columns: minmax(0, 1fr); } }
  `,
})
export class SettingsPage {
  private readonly api = inject(ApiService);
  private readonly config = inject(ConfigService);
  private readonly feedback = inject(FeedbackService);
  protected readonly auth = inject(AuthService);
  protected readonly i18n = inject(I18nService);
  protected readonly busy = signal(false);
  /** null until the server has answered. */
  protected readonly startPage = signal<boolean | null>(null);
  // Several names: the first one that exists is opened (OctoPrint 2 and 1.11 differ).
  protected readonly links: { label: TranslationKey; icon: string; tab: string }[] = [
    { label: 'settings.plugins', icon: 'extension', tab: 'plugin_pluginmanager' },
    { label: 'settings.printer', icon: 'view_in_ar', tab: 'printerProfiles' },
    { label: 'settings.connection', icon: 'cable', tab: 'printerconnection,serialConnection' },
    { label: 'settings.temperatures', icon: 'thermostat', tab: 'temperature' },
    { label: 'settings.users', icon: 'group', tab: 'users' },
    { label: 'settings.backup', icon: 'backup', tab: 'plugin_backup' },
    { label: 'settings.logs', icon: 'description', tab: 'plugin_logging' },
    { label: 'settings.all', icon: 'settings', tab: 'server' },
  ];

  constructor() {
    effect(() => {
      if (this.auth.can('SETTINGS')) untracked(() => this.api.isStartPage().subscribe({ next: (v) => this.startPage.set(v), error: () => undefined }));
    });
  }

  protected classic(tab: string) { return this.config.url(`/?octonext=0&settings=${tab}`); }

  protected setStartPage(value: boolean) {
    this.busy.set(true);
    this.startPage.set(value);
    this.api.setStartPage(value).pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => this.feedback.info(this.i18n.t(value ? 'power.startPageOn' : 'power.startPageOff')),
      error: () => {
        this.startPage.set(!value);
        this.feedback.error(this.i18n.t('common.failed'));
      },
    });
  }
}
