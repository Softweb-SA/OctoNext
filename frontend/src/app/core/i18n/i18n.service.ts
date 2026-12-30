import { Injectable, effect, signal } from '@angular/core';
import { TranslationKey, en } from './en';

type Dictionary = Record<TranslationKey, string>;

/** Name of each language in that language. English is part of the app, the others are fetched when chosen. */
export const LANGUAGES = { en: 'English', de: 'Deutsch', el: 'Ελληνικά', es: 'Español', fr: 'Français', ru: 'Русский' } as const;
export type Language = keyof typeof LANGUAGES;

const LOADERS: Record<Exclude<Language, 'en'>, () => Promise<Dictionary>> = {
  de: () => import('./de').then((m) => m.de),
  el: () => import('./el').then((m) => m.el),
  es: () => import('./es').then((m) => m.es),
  fr: () => import('./fr').then((m) => m.fr),
  ru: () => import('./ru').then((m) => m.ru),
};
const STORAGE_KEY = 'octonext.lang';

@Injectable({ providedIn: 'root' })
export class I18nService {
  private readonly dictionary = signal<Dictionary>(en);
  /** Changes together with the texts, once they have arrived. */
  readonly language = signal<Language>('en');

  constructor() {
    effect(() => { document.documentElement.lang = this.language(); });
    const saved = savedLanguage();
    if (saved) void this.use(saved);
  }

  /** Reads a signal, so templates update when the language changes. */
  t(key: TranslationKey, params: Record<string, string | number> = {}): string {
    return this.dictionary()[key].replace(/\{(\w+)\}/g, (match, name) => String(params[name] ?? match));
  }

  async use(language: Language) {
    try {
      this.dictionary.set(language === 'en' ? en : await LOADERS[language]());
      this.language.set(language);
      localStorage.setItem(STORAGE_KEY, language);
    } catch {
      // texts not reachable: the current language stays. Storage blocked: the choice lasts until reload.
    }
  }

  dateTime(ms: number): string {
    return new Intl.DateTimeFormat(this.language(), { dateStyle: 'short', timeStyle: 'short' }).format(ms);
  }

  /** Only the time for today, with the weekday for other days. */
  clock(ms: number, now = Date.now()): string {
    const sameDay = new Date(ms).toDateString() === new Date(now).toDateString();
    return new Intl.DateTimeFormat(this.language(), { hour: '2-digit', minute: '2-digit', ...(sameDay ? {} : { weekday: 'short' }) }).format(ms);
  }
}

function savedLanguage(): Language | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return saved && saved in LANGUAGES ? (saved as Language) : null;
  } catch {
    return null;
  }
}
