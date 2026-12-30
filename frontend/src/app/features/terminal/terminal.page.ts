import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { I18nService } from '../../core/i18n/i18n.service';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { FeedbackService } from '../../core/services/feedback.service';
import { PrintGuardService } from '../../core/services/print-guard.service';
import { SocketService } from '../../core/services/socket.service';
import { PrinterStore } from '../../core/state/printer.store';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';

// Only ask for information, so they are safe during a print.
const READ_ONLY = /^(M20|M27|M31|M105|M114|M115|M119|M503)\b/i;

@Component({
  selector: 'app-terminal-page',
  imports: [FormsModule, PageHeaderComponent],
  template: `
    <app-page-header [title]="i18n.t('nav.terminal')" [subtitle]="i18n.t('terminal.subtitle')" />
    <article class="card">
      <header>
        <h2 class="row">
          <span class="led" [class.live]="socket.status() === 'connected'"></span>
          {{ i18n.t('terminal.log') }}
          <span class="badge">{{ i18n.t('terminal.lines', { count: store.terminalLines().length }) }}</span>
        </h2>
        <button type="button" class="btn" (click)="store.terminalLines.set([])">{{ i18n.t('terminal.clear') }}</button>
      </header>
      <!-- column-reverse keeps the newest line in view until the user scrolls up -->
      <div class="log mono" tabindex="0" role="region" [attr.aria-label]="i18n.t('terminal.log')"><pre>{{ text() || i18n.t('terminal.waiting') }}</pre></div>
      <form class="row" (submit)="$event.preventDefault(); send()">
        <input class="input mono" name="command" maxlength="200" autocomplete="off" autocapitalize="characters" spellcheck="false"
          [attr.aria-label]="i18n.t('terminal.command')" [placeholder]="i18n.t('terminal.placeholder')" [ngModel]="command()" (ngModelChange)="command.set($event)" />
        <button type="submit" class="btn primary" [disabled]="busy() || !command().trim() || !store.operational() || !auth.can('CONTROL')">{{ i18n.t('terminal.send') }}</button>
      </form>
    </article>
  `,
  styles: `
    .log { display: flex; flex-direction: column-reverse; height: clamp(260px, 58vh, 640px); overflow: auto; padding: 0.9rem 1rem; border: 1px solid var(--border); border-radius: var(--radius-sm); background: rgb(var(--inset) / 0.7); }
    pre { margin: 0 0 auto; font: inherit; font-size: 0.82rem; line-height: 1.55; white-space: pre-wrap; overflow-wrap: anywhere; }
  `,
})
export class TerminalPage {
  private readonly api = inject(ApiService);
  private readonly feedback = inject(FeedbackService);
  protected readonly auth = inject(AuthService);
  private readonly guard = inject(PrintGuardService);
  protected readonly i18n = inject(I18nService);
  protected readonly socket = inject(SocketService);
  protected readonly store = inject(PrinterStore);
  protected readonly busy = signal(false);
  protected readonly command = signal('');
  protected readonly text = computed(() => this.store.terminalLines().join('\n'));

  protected async send() {
    const command = this.command().trim();
    if (!command || this.busy()) return;
    if (!READ_ONLY.test(command) && !(await this.guard.confirm(this.i18n.t('terminal.sendRaw', { command })))) return;
    this.busy.set(true);
    this.api.sendGcode(command).pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => this.command.set(''),
      error: () => this.feedback.error(this.i18n.t('common.failed')),
    });
  }
}
