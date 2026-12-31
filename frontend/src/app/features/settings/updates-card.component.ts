import { Component, inject } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';
import { AuthService } from '../../core/services/auth.service';
import { PrintGuardService } from '../../core/services/print-guard.service';
import { UpdatesService } from '../../core/services/updates.service';

@Component({
  selector: 'app-updates-card',
  template: `
    <article class="card">
      <header>
        <h2>{{ i18n.t('about.updates') }}</h2>
        <button type="button" class="btn" (click)="updates.check(true)" [disabled]="updates.checking() || updates.running()" [title]="i18n.t('updates.checkHint')">
          <span class="material-symbols-rounded" aria-hidden="true">refresh</span>{{ i18n.t(updates.checking() ? 'updates.checking' : 'updates.check') }}
        </button>
      </header>
      @if (updates.checkFailed()) { <p class="bad" role="alert">{{ i18n.t('updates.checkFailed') }}</p> }
      <ul>
        @for (u of updates.items(); track u.id) {
          <li [class.new]="u.available">
            <span class="name"><strong>{{ u.name }}</strong> <span class="dim">{{ u.installed }}</span></span>
            @if (u.available && auth.can('PLUGIN_SOFTWAREUPDATE_UPDATE')) {
              <span class="side">
                @if (u.notes) { <a [href]="u.notes" target="_blank" rel="noopener noreferrer">{{ i18n.t('updates.notes') }}</a> }
                <button type="button" class="btn primary" (click)="updates.install(u)" [disabled]="updates.running() || guard.jobInProgress()" [title]="i18n.t(guard.jobInProgress() ? 'updates.locked' : 'updates.installHint')">{{ i18n.t('updates.installVersion', { version: u.latest ?? '' }) }}</button>
              </span>
            } @else {
              <span class="dim">{{ i18n.t(u.limited ? 'updates.limited' : u.latest === null ? 'updates.unknown' : 'updates.current') }}</span>
            }
          </li>
        }
      </ul>
      @if (guard.jobInProgress()) { <p class="dim">{{ i18n.t('updates.locked') }}</p> }
    </article>
  `,
  styles: `
    ul { display: grid; gap: 0.4rem; margin: 0; padding: 0; list-style: none; }
    li { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 0.4rem 1rem; padding: 0.6rem 0.8rem; border: 1px solid var(--border); border-radius: var(--radius-sm); }
    li.new { border-color: rgb(var(--cyan) / 0.5); background: rgb(var(--cyan) / 0.08); }
    .name { display: flex; flex-wrap: wrap; align-items: baseline; gap: 0 0.6rem; }
    .side { display: flex; flex-wrap: wrap; align-items: center; gap: 0.5rem 0.9rem; }
    a { font-weight: 600; }
    p { margin: 0; }
    .bad { color: var(--red-text); }
  `,
})
export class UpdatesCardComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly auth = inject(AuthService);
  protected readonly guard = inject(PrintGuardService);
  protected readonly updates = inject(UpdatesService);
}
