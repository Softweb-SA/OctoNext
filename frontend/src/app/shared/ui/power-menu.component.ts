import { Component, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { finalize, switchMap } from 'rxjs/operators';
import { I18nService } from '../../core/i18n/i18n.service';
import { TranslationKey } from '../../core/i18n/en';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { ConfigService } from '../../core/services/config.service';
import { FeedbackService } from '../../core/services/feedback.service';
import { PrintGuardService } from '../../core/services/print-guard.service';
import { ModalService } from './modal.service';
import { PasswordFormComponent } from './password-form.component';

type Action = 'restart' | 'reboot' | 'shutdown';

@Component({
  selector: 'app-power-menu',
  imports: [PasswordFormComponent],
  host: { '(document:keydown.escape)': 'close()' },
  template: `
    <button type="button" class="iconbtn" (click)="open() ? close() : show()" [attr.aria-expanded]="open()" [title]="i18n.t('power.title')" [attr.aria-label]="i18n.t('power.title')">
      <span class="material-symbols-rounded">power_settings_new</span>
    </button>
    @if (open()) {
      <div class="backdrop" (click)="close()"></div>
      <div class="popover">
        <div class="who">
          <span class="material-symbols-rounded" aria-hidden="true">account_circle</span>
          <strong>{{ auth.user().name ?? i18n.t('power.guest') }}</strong>
          @if (auth.user().admin) { <span class="badge">{{ i18n.t('power.admin') }}</span> }
        </div>
        @if (passwordFor(); as name) {
          <app-password-form [userName]="name" (done)="close()" />
        } @else {
          <button type="button" class="btn full" (click)="passwordFor.set(auth.user().name)" [disabled]="!auth.user().name">
            <span class="material-symbols-rounded" aria-hidden="true">lock_reset</span>{{ i18n.t('power.changePassword') }}
          </button>
          @if (auth.can('SETTINGS') && startPage() !== null) {
            <label class="btn full">
              <input type="checkbox" [checked]="startPage()" (change)="setStartPage($any($event.target).checked)" [disabled]="busy()" />
              {{ i18n.t('power.startPage') }}
            </label>
          }
          @if (auth.can('SYSTEM')) {
            @for (a of actions; track a.id) {
              <button type="button" class="btn full" [class.danger]="a.id === 'shutdown'" (click)="run(a.id, a.label)" [disabled]="busy()">
                <span class="material-symbols-rounded" aria-hidden="true">{{ a.icon }}</span>{{ i18n.t(a.label) }}
              </button>
            }
          }
          <button type="button" class="btn full" (click)="logout()" [disabled]="busy()">
            <span class="material-symbols-rounded" aria-hidden="true">logout</span>{{ i18n.t('power.logout') }}
          </button>
        }
      </div>
    }
  `,
  styles: `
    .popover { display: grid; gap: 0.35rem; }
    .btn { justify-content: flex-start; }
    .who { display: flex; align-items: center; gap: 0.5rem; padding: 0.3rem 0.4rem 0.5rem; }
  `,
})
export class PowerMenuComponent {
  private readonly api = inject(ApiService);
  private readonly config = inject(ConfigService);
  private readonly feedback = inject(FeedbackService);
  private readonly guard = inject(PrintGuardService);
  private readonly modal = inject(ModalService);
  protected readonly auth = inject(AuthService);
  protected readonly i18n = inject(I18nService);

  protected readonly open = signal(false);
  protected readonly busy = signal(false);
  protected readonly passwordFor = signal<string | null>(null);
  protected readonly actions: { id: Action; label: TranslationKey; icon: string }[] = [
    { id: 'restart', label: 'power.restart', icon: 'restart_alt' },
    { id: 'reboot', label: 'power.reboot', icon: 'cached' },
    { id: 'shutdown', label: 'power.shutdown', icon: 'power_off' },
  ];

  /** null until the server has answered. */
  protected readonly startPage = signal<boolean | null>(null);

  protected show() {
    this.open.set(true);
    if (this.auth.can('SETTINGS')) this.api.isStartPage().subscribe({ next: (v) => this.startPage.set(v), error: () => undefined });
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

  protected close() {
    this.open.set(false);
    this.passwordFor.set(null);
  }

  protected async run(action: Action, labelKey: TranslationKey) {
    const label = this.i18n.t(labelKey);
    this.close();
    const ok = this.guard.jobInProgress()
      ? await this.guard.confirm(label, this.i18n.t('guard.stops'))
      : await this.modal.confirm({ title: label, body: this.i18n.t(action === 'shutdown' ? 'power.shutdownBody' : 'power.body'), confirmText: label, danger: action === 'shutdown' });
    if (ok) this.send(this.api.runSystemCommand(action), () => void this.sendWithPassword(action));
  }

  // OctoPrint wants the password again when the last login was some minutes ago.
  private async sendWithPassword(action: Action) {
    const user = this.auth.user().name;
    const pass = user && (await this.modal.prompt({ title: this.i18n.t('power.confirmTitle'), body: this.i18n.t('power.confirmBody'), label: this.i18n.t('password.current'), password: true }));
    if (user && pass) this.send(this.api.login(user, pass).pipe(switchMap(() => this.api.runSystemCommand(action))));
  }

  private send(request: Observable<unknown>, onForbidden?: () => void) {
    this.busy.set(true);
    request.pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => this.feedback.info(this.i18n.t('power.sent')),
      error: (e: HttpErrorResponse) => {
        if (e.status === 403 && onForbidden) onForbidden();
        else this.feedback.error(this.i18n.t(e.status === 403 ? 'password.wrong' : 'common.failed'));
      },
    });
  }

  protected logout() {
    this.busy.set(true);
    this.api.logout().pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => location.assign(this.config.url('/')),
      error: () => this.feedback.error(this.i18n.t('common.failed')),
    });
  }
}
