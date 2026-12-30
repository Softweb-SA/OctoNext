import { Component, computed, inject, signal } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';
import { NotificationsService } from '../../core/services/notifications.service';

@Component({
  selector: 'app-notifications-bell',
  host: { '(document:keydown.escape)': 'open.set(false)' },
  template: `
    <button type="button" class="iconbtn" (click)="toggle()" [attr.aria-expanded]="open()" [title]="i18n.t('notifications.title')" [attr.aria-label]="i18n.t('notifications.label', { count: unread() })">
      <span class="material-symbols-rounded">notifications</span>
      @if (unread()) { <span class="count">{{ unread() }}</span> }
    </button>
    @if (open()) {
      <div class="backdrop" (click)="open.set(false)"></div>
      <div class="popover">
        <header class="row">
          <strong>{{ i18n.t('notifications.title') }}</strong>
          <button type="button" class="chip" (click)="service.clear()" [disabled]="!service.items().length">{{ i18n.t('notifications.clear') }}</button>
        </header>
        <ul>
          @for (n of service.items(); track n.id) {
            <li>
              <span class="led" [attr.data-level]="n.level"></span>
              <div>
                <div class="row"><strong>{{ n.title }}</strong><span class="dim">{{ i18n.clock(n.at) }}</span></div>
                @if (n.body) { <p class="dim">{{ n.body }}</p> }
                @if (n.source) { <span class="dim">{{ n.source }}</span> }
              </div>
            </li>
          } @empty {
            <li class="empty">{{ i18n.t('notifications.empty') }}</li>
          }
        </ul>
      </div>
    }
  `,
  styles: `
    .iconbtn { position: relative; }
    .count { position: absolute; top: -5px; right: -5px; min-width: 18px; padding: 0 4px; border-radius: 999px; background: #c81e1e; color: #fff; font-size: 0.7rem; line-height: 18px; }
    .row { justify-content: space-between; }
    header { padding: 0.3rem 0.4rem 0.6rem; }
    ul { display: grid; gap: 0.3rem; max-height: 55vh; margin: 0; padding: 0; overflow-y: auto; list-style: none; }
    li:not(.empty) { display: grid; grid-template-columns: auto minmax(0, 1fr); gap: 0.6rem; padding: 0.55rem; border: 1px solid var(--border); border-radius: 10px; font-size: 0.88rem; }
    .led { margin-top: 0.35rem; }
    .led[data-level='info'] { background: var(--accent); }
    .led[data-level='success'] { background: var(--good); }
    .led[data-level='warn'] { background: var(--warn); }
    .led[data-level='error'] { background: var(--bad); }
    p { margin: 0.2rem 0 0; overflow-wrap: anywhere; }
  `,
})
export class NotificationsBellComponent {
  protected readonly service = inject(NotificationsService);
  protected readonly i18n = inject(I18nService);
  protected readonly open = signal(false);
  protected readonly unread = computed(() => this.service.items().filter((n) => !n.read).length);

  protected toggle() {
    this.open.update((v) => !v);
    if (this.open()) this.service.markAllRead();
  }
}
