import { Component, effect, inject, signal, untracked } from '@angular/core';
import { finalize } from 'rxjs/operators';
import { TranslationKey } from '../../core/i18n/en';
import { I18nService } from '../../core/i18n/i18n.service';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { FeedbackService } from '../../core/services/feedback.service';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { CameraSettingsComponent } from './camera-settings.component';
import { ClassicTab, OctoprintSettingsComponent } from './octoprint-settings.component';
import { UpdatesCardComponent } from './updates-card.component';

/** The settings needed most, and next to them everything that OctoPrint and its plugins offer. */
@Component({
  selector: 'app-settings-page',
  imports: [CameraSettingsComponent, OctoprintSettingsComponent, PageHeaderComponent, UpdatesCardComponent],
  template: `
    <app-page-header [title]="i18n.t('nav.settings')" />
    @if (auth.can('SETTINGS')) {
      <div class="layout">
        <nav class="card" [attr.aria-label]="i18n.t('nav.settings')">
          <button type="button" [class.active]="!tab()" [attr.aria-current]="!tab() || null" (click)="tab.set(null)"><span class="material-symbols-rounded" aria-hidden="true">tune</span>{{ i18n.t('settings.basics') }}</button>
          @for (l of links; track l.tab) {
            <button type="button" [class.active]="tab() === l.tab" [attr.aria-current]="tab() === l.tab || null" (click)="open(l.tab)"><span class="material-symbols-rounded" aria-hidden="true">{{ l.icon }}</span>{{ i18n.t(l.label) }}</button>
          }
          @for (g of groups; track g; let n = $index) {
            <button type="button" class="group" [attr.aria-expanded]="group() === n" [attr.aria-controls]="'settings-group-' + n" (click)="toggle(n)">
              {{ g === 'OctoPrint' ? g : i18n.t($any(g)) }}<span class="material-symbols-rounded" aria-hidden="true">{{ group() === n ? 'expand_less' : 'expand_more' }}</span>
            </button>
            @if (group() === n) {
              <div class="items" [id]="'settings-group-' + n">
                @for (t of more(); track t.id) {
                  @if (t.group === n) { <button type="button" [class.active]="tab() === t.id" [attr.aria-current]="tab() === t.id || null" (click)="open(t.id)">{{ t.label }}</button> }
                } @empty { <span class="dim" role="status">{{ i18n.t('settings.loading') }}</span> }
              </div>
            }
          }
        </nav>

        <div class="grid" [hidden]="tab()">
          <app-updates-card class="wide" />
          <app-camera-settings />
          <article class="card">
            <header><h2>OctoNext</h2></header>
            <label class="check">
              <input type="checkbox" [checked]="startPage()" (change)="setStartPage($any($event.target).checked)" [disabled]="busy() || startPage() === null" />
              <span><strong>{{ i18n.t('power.startPage') }}</strong><br /><span class="dim">{{ i18n.t('settings.startPageHint') }}</span></span>
            </label>
          </article>
        </div>
        @if (loaded()) { <article class="card" [hidden]="!tab()"><app-octoprint-settings [tab]="classicTab()" (tabs)="setMore($event)" /></article> }
      </div>
    } @else {
      <article class="card"><p class="dim">{{ i18n.t('settings.noAccess') }}</p></article>
    }
  `,
  styles: `
    .layout { display: grid; grid-template-columns: 230px minmax(0, 1fr); gap: 1rem; align-items: start; }
    [hidden] { display: none !important; }
    nav { display: flex; flex-direction: column; gap: 0.2rem; padding: 0.7rem; position: sticky; top: 1rem; max-height: calc(100dvh - 7rem); overflow-y: auto; scrollbar-width: thin; scrollbar-color: var(--border-strong) transparent; }
    nav button { display: flex; flex: none; align-items: center; gap: 0.6rem; min-height: 40px; padding: 0.4rem 0.7rem; border: 1px solid transparent; border-radius: 10px; background: none; color: var(--on-bg-dim); font: inherit; font-size: 0.9rem; font-weight: 500; text-align: left; cursor: pointer; }
    nav button:hover { color: var(--on-bg); background: rgb(var(--slate) / 0.1); }
    nav button.active { color: var(--on-bg); border-color: rgb(var(--cyan) / 0.35); background: linear-gradient(120deg, rgb(var(--cyan) / 0.18), rgb(var(--violet) / 0.18)); }
    nav .material-symbols-rounded { font-size: 20px; }
    nav .group { justify-content: space-between; }
    nav .group[aria-expanded='true'] { color: var(--on-bg); }
    .items { display: flex; flex: none; flex-direction: column; gap: 0.1rem; margin: 0 0 0.3rem 0.9rem; padding-left: 0.5rem; border-left: 1px solid var(--border-strong); }
    .items button { min-height: 34px; font-size: 0.85rem; }
    .items .dim { padding: 0.4rem 0.7rem; }
    .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; align-items: start; }
    .wide { grid-column: 1 / -1; }
    .check { display: flex; align-items: flex-start; gap: 0.7rem; line-height: 1.5; cursor: pointer; }
    .check input { flex: none; width: 20px; height: 20px; margin-top: 0.1rem; accent-color: var(--accent); }
    p { margin: 0; }
    @media (max-width: 1200px) { .grid { grid-template-columns: minmax(0, 1fr); } }
    @media (max-width: 900px) {
      .layout { grid-template-columns: minmax(0, 1fr); }
      nav { position: static; display: grid; grid-template-columns: repeat(auto-fill, minmax(140px, 1fr)); max-height: none; }
      .items { grid-column: 1 / -1; }
    }
  `,
})
export class SettingsPage {
  private readonly api = inject(ApiService);
  private readonly feedback = inject(FeedbackService);
  protected readonly auth = inject(AuthService);
  protected readonly i18n = inject(I18nService);
  protected readonly busy = signal(false);
  /** null until the server has answered. */
  protected readonly startPage = signal<boolean | null>(null);
  /** Open part of OctoPrint's settings, null for our own page. */
  protected readonly tab = signal<string | null>(null);
  /** OctoPrint's dialog is heavy, so it comes with the first choice and then stays. */
  protected readonly loaded = signal(false);
  protected readonly classicTab = signal('');
  protected readonly more = signal<ClassicTab[]>([]);
  // Several names: the first one that exists is opened (OctoPrint 2 and 1.11 differ).
  protected readonly links: { label: TranslationKey; icon: string; tab: string }[] = [
    { label: 'settings.plugins', icon: 'extension', tab: 'plugin_pluginmanager' },
    { label: 'settings.printer', icon: 'view_in_ar', tab: 'printerProfiles' },
    { label: 'settings.connection', icon: 'cable', tab: 'printerconnection,serialConnection' },
    { label: 'settings.temperatures', icon: 'thermostat', tab: 'temperature' },
    { label: 'settings.users', icon: 'group', tab: 'users' },
    { label: 'settings.backup', icon: 'backup', tab: 'plugin_backup' },
    { label: 'settings.logs', icon: 'description', tab: 'plugin_logging' },
  ];

  constructor() {
    effect(() => {
      if (this.auth.can('SETTINGS')) untracked(() => this.api.isStartPage().subscribe({ next: (v) => this.startPage.set(v), error: () => undefined }));
    });
  }

  // In the order of OctoPrint's own list
  protected readonly groups = ['settings.groupPrinter', 'settings.groupFeatures', 'OctoPrint', 'settings.groupPlugins'];
  /** The one that is unfolded. */
  protected readonly group = signal<number | null>(null);

  protected toggle(n: number) {
    this.group.update((g) => (g === n ? null : n));
    if (!this.loaded()) {
      this.classicTab.set('server'); // the names in the groups come from OctoPrint's dialog
      this.loaded.set(true);
    }
  }

  protected open(tab: string) {
    this.classicTab.set(tab);
    this.tab.set(tab);
    this.loaded.set(true);
  }

  /** What is not in the list above, and not our own page again. */
  protected setMore(tabs: ClassicTab[]) {
    const known = new Set(['plugin_octonext', ...this.links.flatMap((l) => l.tab.split(','))]);
    this.more.set(tabs.filter((t) => !known.has(t.id)));
  }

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
