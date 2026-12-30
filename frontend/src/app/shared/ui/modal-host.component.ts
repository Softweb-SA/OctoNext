import { Component, ElementRef, afterRenderEffect, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { I18nService } from '../../core/i18n/i18n.service';
import { HEATER_LIMITS } from '../../core/services/heaters.service';
import { clamp } from '../../core/utils/format';
import { ModalService } from './modal.service';

/** Uses the native dialog element: focus trap, Escape and top layer come from the browser. */
@Component({
  selector: 'app-modal-host',
  imports: [FormsModule],
  template: `
    <dialog #dialog (cancel)="$event.preventDefault(); modal.close()" (click)="onClick($event)" aria-labelledby="modal-title">
      @if (modal.state(); as s) {
        <form (submit)="$event.preventDefault(); confirm()">
          <header>
            <h2 id="modal-title">{{ s.title }}</h2>
            <button type="button" class="iconbtn" (click)="modal.close()" [title]="i18n.t('common.close')" [attr.aria-label]="i18n.t('common.close')">
              <span class="material-symbols-rounded">close</span>
            </button>
          </header>
          @if (s.body) { <p>{{ s.body }}</p> }

          @if (s.kind === 'prompt' || s.kind === 'preset') {
            <label class="field">
              <span>{{ s.kind === 'prompt' ? s.label : i18n.t('preheat.name') }}</span>
              <input class="input" name="text" maxlength="200" autofocus
                [type]="s.kind === 'prompt' && s.password ? 'password' : 'text'" [autocomplete]="s.kind === 'prompt' && s.password ? 'current-password' : 'off'" [placeholder]="s.kind === 'preset' ? i18n.t('preheat.nameHint') : ''" [ngModel]="text()" (ngModelChange)="text.set($event)" />
            </label>
          }
          @if (s.kind === 'preset') {
            <div class="pair">
              <label class="field">
                <span>{{ i18n.t('control.hotendTarget') }}</span>
                <input class="input" name="tool" type="number" min="0" [max]="limits.tool" [ngModel]="tool()" (ngModelChange)="tool.set($event)" />
              </label>
              <label class="field">
                <span>{{ i18n.t('control.bedTarget') }}</span>
                <input class="input" name="bed" type="number" min="0" [max]="limits.bed" [ngModel]="bed()" (ngModelChange)="bed.set($event)" />
              </label>
            </div>
          }
          @if (s.kind === 'choose') {
            <div class="choices">
              @for (o of s.options; track o.value) {
                <label class="btn" [class.active]="text() === o.value">
                  <input type="radio" name="choice" [value]="o.value" [ngModel]="text()" (ngModelChange)="text.set($event)" />
                  {{ o.label }}
                </label>
              }
            </div>
          }

          <footer>
            <button type="button" class="btn" (click)="modal.close()">{{ s.cancelText ?? i18n.t('common.cancel') }}</button>
            <button type="submit" class="btn" [class.primary]="!s.danger" [class.danger]="s.danger" [disabled]="needsText() && !text().trim()">
              {{ s.confirmText ?? i18n.t('common.confirm') }}
            </button>
          </footer>
        </form>
      }
    </dialog>
  `,
  styles: `
    dialog {
      width: min(440px, calc(100vw - 32px));
      max-height: calc(100dvh - 32px);
      padding: 0;
      border: 1px solid var(--border-strong);
      border-radius: var(--radius);
      background: var(--popover);
      color: var(--on-bg);
      box-shadow: var(--shadow-lg);
    }
    dialog::backdrop { background: rgba(2, 8, 16, 0.65); }
    form { display: grid; gap: 0.9rem; padding: 1.1rem 1.2rem; }
    header { display: flex; align-items: center; justify-content: space-between; gap: 0.6rem; }
    h2 { margin: 0; font-size: 1.08rem; }
    p { margin: 0; color: var(--on-bg-dim); font-size: 0.92rem; line-height: 1.45; overflow-wrap: anywhere; }
    .pair { display: grid; grid-template-columns: 1fr 1fr; gap: 0.6rem; }
    .choices { display: grid; gap: 0.35rem; max-height: 45vh; overflow-y: auto; }
    .choices .btn { justify-content: flex-start; overflow-wrap: anywhere; }
    footer { display: flex; justify-content: flex-end; flex-wrap: wrap; gap: 0.5rem; }
  `,
})
export class ModalHostComponent {
  protected readonly modal = inject(ModalService);
  protected readonly i18n = inject(I18nService);
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  protected readonly limits = HEATER_LIMITS;
  protected readonly text = signal('');
  protected readonly tool = signal<number | null>(0);
  protected readonly bed = signal<number | null>(0);

  constructor() {
    // After rendering, so that the content exists when the browser looks for the field with autofocus.
    afterRenderEffect(() => {
      const s = this.modal.state();
      const dialog = this.dialog().nativeElement;
      this.text.set('');
      if (s?.kind === 'preset') {
        this.tool.set(s.tool);
        this.bed.set(s.bed);
      }
      if (s && !dialog.open) dialog.showModal();
      if (!s && dialog.open) dialog.close();
      document.body.style.overflow = s ? 'hidden' : '';
    });
  }

  protected needsText() {
    const kind = this.modal.state()?.kind;
    return kind === 'prompt' || kind === 'preset';
  }

  // The backdrop belongs to the dialog element; its content is inside the form.
  protected onClick(e: MouseEvent) {
    if (e.target === this.dialog().nativeElement) this.modal.close();
  }

  protected confirm() {
    const s = this.modal.state();
    const text = this.text().trim();
    if (!s || (this.needsText() && !text)) return;
    switch (s.kind) {
      case 'confirm': return s.resolve(true);
      case 'prompt': return s.resolve(s.password ? this.text() : text); // spaces may be part of a password
      case 'choose': return s.resolve(text);
      case 'preset': return s.resolve({ name: text, tool: clamp(this.tool(), 0, HEATER_LIMITS.tool), bed: clamp(this.bed(), 0, HEATER_LIMITS.bed) });
    }
  }
}
