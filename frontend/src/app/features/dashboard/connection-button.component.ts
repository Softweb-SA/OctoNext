import { Component, inject, signal } from '@angular/core';
import { finalize } from 'rxjs/operators';
import { I18nService } from '../../core/i18n/i18n.service';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { FeedbackService } from '../../core/services/feedback.service';
import { PrintGuardService } from '../../core/services/print-guard.service';
import { PrinterStore } from '../../core/state/printer.store';
import { ModalService } from '../../shared/ui/modal.service';

@Component({
  selector: 'app-connection-button',
  template: `
    @if (auth.can('CONNECTION')) {
    <button type="button" class="btn" [class.primary]="!connected()" [title]="i18n.t(connected() ? 'tip.disconnect' : 'tip.connect')" (click)="toggle()" [disabled]="busy() || guard.jobInProgress()">
      <span class="material-symbols-rounded" aria-hidden="true">{{ connected() ? 'link_off' : 'link' }}</span>
      {{ i18n.t(connected() ? 'connection.disconnect' : 'connection.connect') }}
    </button>
    }
  `,
})
export class ConnectionButtonComponent {
  private readonly api = inject(ApiService);
  private readonly feedback = inject(FeedbackService);
  private readonly modal = inject(ModalService);
  protected readonly auth = inject(AuthService);
  protected readonly guard = inject(PrintGuardService);
  protected readonly i18n = inject(I18nService);
  protected readonly connected = inject(PrinterStore).operational;
  protected readonly busy = signal(false);

  protected async toggle() {
    const disconnect = this.connected();
    if (disconnect) {
      const title = this.i18n.t('connection.disconnect');
      if (!(await this.modal.confirm({ title, body: this.i18n.t('connection.disconnectBody'), confirmText: title }))) return;
    }
    this.busy.set(true);
    (disconnect ? this.api.disconnect() : this.api.connect()).pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => this.feedback.info(this.i18n.t(disconnect ? 'connection.disconnected' : 'connection.connecting')),
      error: () => this.feedback.error(this.i18n.t('connection.failed')),
    });
  }
}
