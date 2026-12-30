import { Component, inject, signal } from '@angular/core';
import { I18nService, LANGUAGES, Language } from '../../core/i18n/i18n.service';

@Component({
  selector: 'app-language-menu',
  host: { '(document:keydown.escape)': 'open.set(false)' },
  template: `
    <button type="button" class="iconbtn" (click)="open.set(!open())" [attr.aria-expanded]="open()" [title]="i18n.t('lang.choose')" [attr.aria-label]="i18n.t('lang.choose')">
      <span class="material-symbols-rounded">language</span>
    </button>
    @if (open()) {
      <div class="backdrop" (click)="open.set(false)"></div>
      <div class="popover">
        @for (l of languages; track l[0]) {
          <button type="button" class="btn full" [class.active]="l[0] === i18n.language()" [attr.aria-pressed]="l[0] === i18n.language()" [lang]="l[0]" (click)="choose(l[0])">{{ l[1] }}</button>
        }
      </div>
    }
  `,
  styles: `.popover { display: grid; gap: 0.35rem; }`,
})
export class LanguageMenuComponent {
  protected readonly i18n = inject(I18nService);
  protected readonly open = signal(false);
  protected readonly languages = Object.entries(LANGUAGES) as [Language, string][];

  protected choose(language: Language) {
    this.open.set(false);
    void this.i18n.use(language);
  }
}
