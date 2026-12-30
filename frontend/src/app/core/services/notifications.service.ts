import { Injectable, inject, signal } from '@angular/core';
import { TranslationKey } from '../i18n/en';
import { I18nService } from '../i18n/i18n.service';

export type NotificationLevel = 'info' | 'success' | 'warn' | 'error';

export interface NotificationItem {
  id: number;
  level: NotificationLevel;
  title: string;
  body?: string;
  source?: string;
  at: number;
  read: boolean;
}

const EVENTS: Record<string, [NotificationLevel, TranslationKey]> = {
  PrintStarted: ['info', 'event.printStarted'],
  PrintDone: ['success', 'event.printDone'],
  PrintFailed: ['error', 'event.printFailed'],
  PrintCancelled: ['warn', 'event.printCancelled'],
  PrintPaused: ['warn', 'event.printPaused'],
  PrintResumed: ['info', 'event.printResumed'],
  Error: ['error', 'event.error'],
  Disconnected: ['warn', 'event.disconnected'],
  Connected: ['success', 'event.connected'],
  MovieDone: ['success', 'event.movieDone'],
  MovieFailed: ['error', 'event.movieFailed'],
};

const LEVELS: Record<string, NotificationLevel> = { success: 'success', error: 'error', fatal: 'error', warning: 'warn', warn: 'warn' };
const text = (v: unknown) => (typeof v === 'string' && v ? v : undefined);

@Injectable({ providedIn: 'root' })
export class NotificationsService {
  private readonly i18n = inject(I18nService);
  private nextId = 0;
  readonly items = signal<NotificationItem[]>([]);

  handleEvent(type: string, payload: Record<string, unknown> | null) {
    const known = EVENTS[type];
    if (!known) return;
    const p = payload ?? {};
    if (type === 'PrintFailed' && p['reason'] === 'cancelled') return; // PrintCancelled was reported already
    this.push({ level: known[0], title: this.i18n.t(known[1]), body: text(p['error']) ?? text(p['movie_basename']) ?? text(p['name']) });
  }

  /** Popups that other plugins send to the browser. */
  handlePluginMessage(plugin: string | undefined, data: unknown) {
    if (!data || typeof data !== 'object') return;
    const d = data as Record<string, unknown>;
    const title = text(d['title']) ?? text(d['message']);
    const type = text(d['type']);
    if (!title || !type) return;
    this.push({ level: LEVELS[type.toLowerCase()] ?? 'info', title, body: text(d['title']) && text(d['message']), source: plugin });
  }

  markAllRead() {
    this.items.update((list) => list.map((n) => ({ ...n, read: true })));
  }

  clear() {
    this.items.set([]);
  }

  private push(part: Pick<NotificationItem, 'level' | 'title' | 'body' | 'source'>) {
    this.items.update((list) => [{ id: this.nextId++, at: Date.now(), read: false, ...part }, ...list].slice(0, 50));
  }
}
