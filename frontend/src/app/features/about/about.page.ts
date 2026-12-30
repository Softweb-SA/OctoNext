import { Component, inject } from '@angular/core';
import changelog from '../../../../../CHANGELOG.md' with { loader: 'text' };
import { TranslationKey } from '../../core/i18n/en';
import { I18nService } from '../../core/i18n/i18n.service';
import { ConfigService } from '../../core/services/config.service';
import { SHORTCUTS } from '../../core/utils/shortcuts';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

/** What OctoNext is, what it can do, who makes it, and the changelog. */
@Component({
  selector: 'app-about-page',
  imports: [PageHeaderComponent],
  template: `
    <app-page-header [title]="i18n.t('nav.about')" [subtitle]="'OctoNext ' + version" />
    <div class="grid">
      <article class="card intro">
        <span class="logo" aria-hidden="true"></span>
        <div>
          <p>{{ i18n.t('about.what') }}</p>
          <p>{{ i18n.t('about.scope') }} <a [href]="classicUrl">{{ i18n.t('nav.classicHint') }}</a></p>
          <p class="dim">{{ i18n.t('about.license') }}</p>
        </div>
      </article>
      <article class="card">
        <h2>{{ i18n.t('about.features') }}</h2>
        <ul>@for (key of features; track key) { <li>{{ i18n.t(key) }}</li> }</ul>
        <h2>{{ i18n.t('about.updates') }}</h2>
        <p>{{ i18n.t('about.updatesText') }}</p>
        <h2>{{ i18n.t('about.keys') }}</h2>
        <ul class="keys">
          @for (s of shortcuts; track s.key) { <li><kbd>{{ s.key }}</kbd> {{ i18n.t(s.label) }}</li> }
          <li><kbd>←</kbd> <kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd> {{ i18n.t('about.keyTurn') }}</li>
          <li><kbd>Esc</kbd> {{ i18n.t('about.keyClose') }}</li>
        </ul>
      </article>
      <article class="card">
        <h2>{{ i18n.t('about.changelog') }}</h2>
        <div lang="en">
          @for (r of releases; track r.title) {
            <h3>{{ r.title }}</h3>
            <ul>@for (c of r.changes; track $index) { <li>{{ c }}</li> }</ul>
          }
        </div>
      </article>
    </div>
  `,
  styles: `
    .grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 1rem; font-size: 1.05rem; align-items: start; }
    @media (max-width: 900px) { .grid { grid-template-columns: minmax(0, 1fr); } }
    .intro { grid-column: 1 / -1; display: flex; flex-flow: row wrap; align-items: center; gap: 1.4rem; }
    .intro .logo { width: 110px; height: 110px; }
    .intro div { flex: 1 1 260px; max-width: 75ch; }
    p { margin: 0 0 0.6rem; line-height: 1.55; }
    a { color: var(--accent); font-weight: 600; text-decoration: none; }
    a:hover { color: var(--on-bg); }
    ul { margin: 0; padding-left: 1.2rem; line-height: 1.6; overflow-wrap: anywhere; }
    li + li { margin-top: 0.25rem; }
    h2 { font-size: 1.3rem; }
    h2:not(:first-child) { margin-top: 1.2rem; }
    h3 { margin: 1.3rem 0 0.4rem; font-size: 1.1rem; }
    kbd { padding: 0.1rem 0.4rem; border: 1px solid var(--border-strong); border-radius: 6px; font: inherit; }
    .keys { padding: 0; list-style: none; line-height: 2.1; }
  `,
})
export class AboutPage {
  protected readonly i18n = inject(I18nService);
  private readonly config = inject(ConfigService);
  protected readonly version = this.config.config.version;
  protected readonly classicUrl = this.config.url('/?octonext=0');
  protected readonly shortcuts = SHORTCUTS;
  protected readonly features: TranslationKey[] = ['about.f1', 'about.f2', 'about.f3', 'about.f4', 'about.f5', 'about.f6'];
  protected readonly releases = changelog.split(/^## /m).slice(1).map((block) => {
    const [title, ...lines] = block.trim().split('\n');
    return { title: title.split(' - ')[0], changes: lines.filter((l) => l.startsWith('- ')).map((l) => l.slice(2).replace(/[`*]/g, '')) };
  });
}
