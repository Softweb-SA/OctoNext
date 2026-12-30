import { Component, computed, inject, input, output, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { finalize } from 'rxjs/operators';
import { I18nService } from '../../core/i18n/i18n.service';
import { ApiService } from '../../core/services/api.service';
import { FeedbackService } from '../../core/services/feedback.service';

const MIN_LENGTH = 8;

@Component({
  selector: 'app-password-form',
  imports: [FormsModule],
  template: `
    <form (submit)="$event.preventDefault(); save()">
      <input type="text" name="username" autocomplete="username" [value]="userName()" hidden />
      <label class="field"><span>{{ i18n.t('password.current') }}</span>
        <input class="input" type="password" name="current" autocomplete="current-password" maxlength="200" [ngModel]="current()" (ngModelChange)="current.set($event)" /></label>
      <label class="field"><span>{{ i18n.t('password.new') }}</span>
        <input class="input" type="password" name="new" autocomplete="new-password" maxlength="200" [ngModel]="password()" (ngModelChange)="password.set($event)" /></label>
      <label class="field"><span>{{ i18n.t('password.repeat') }}</span>
        <input class="input" type="password" name="repeat" autocomplete="new-password" maxlength="200" [ngModel]="repeat()" (ngModelChange)="repeat.set($event)" /></label>
      <span class="dim">{{ i18n.t('password.rule') }}</span>
      <div class="row">
        <button type="button" class="btn" (click)="done.emit()">{{ i18n.t('common.cancel') }}</button>
        <button type="submit" class="btn primary" [disabled]="busy() || !valid()">{{ i18n.t('common.save') }}</button>
      </div>
    </form>
  `,
  styles: `form { display: grid; gap: 0.6rem; padding: 0.3rem; } .row { justify-content: flex-end; }`,
})
export class PasswordFormComponent {
  private readonly api = inject(ApiService);
  private readonly feedback = inject(FeedbackService);
  protected readonly i18n = inject(I18nService);
  readonly userName = input.required<string>();
  readonly done = output<void>();

  protected readonly busy = signal(false);
  protected readonly current = signal('');
  protected readonly password = signal('');
  protected readonly repeat = signal('');
  protected readonly valid = computed(() => Boolean(this.current()) && this.password().length >= MIN_LENGTH && this.password() === this.repeat());

  protected save() {
    if (!this.valid() || this.busy()) return;
    this.busy.set(true);
    this.api.changePassword(this.userName(), this.current(), this.password()).pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => {
        this.feedback.info(this.i18n.t('password.updated'));
        this.done.emit();
      },
      error: (e: HttpErrorResponse) => this.feedback.error(this.i18n.t(e.status === 403 ? 'password.wrong' : 'common.failed')),
    });
  }
}
