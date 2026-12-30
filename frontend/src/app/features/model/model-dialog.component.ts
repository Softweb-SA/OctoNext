import { Component, ElementRef, afterRenderEffect, inject, signal, viewChild } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';
import { ModelDialogService } from '../../core/services/model-dialog.service';
import { ModelViewComponent } from './model-view.component';

/** 3D view of any file, over the page. */
@Component({
  selector: 'app-model-dialog',
  imports: [ModelViewComponent],
  template: `
    <dialog #dialog (close)="service.file.set(null)" (click)="$event.target === dialog && dialog.close()" aria-labelledby="model-dialog-title">
      @if (service.file(); as f) {
        <article class="card">
          <header>
            <div><h2 id="model-dialog-title">{{ f.name }}</h2><span class="dim">{{ size() }}</span></div>
            <button type="button" class="iconbtn" (click)="dialog.close()" [title]="i18n.t('common.close')" [attr.aria-label]="i18n.t('common.close')"><span class="material-symbols-rounded">close</span></button>
          </header>
          @defer (on immediate) { <app-model-view [path]="f.path" [version]="f.version" layout="fill" (sizeText)="size.set($event)" /> }
        </article>
      }
    </dialog>
  `,
  styles: `
    dialog { width: min(1500px, calc(100vw - 24px)); height: calc(100dvh - 24px); max-width: none; max-height: none; padding: 0; border: 0; background: none; color: inherit; }
    dialog::backdrop { background: rgba(2, 8, 16, 0.7); }
    .card { height: 100%; background: var(--popover); }
    header { flex-wrap: nowrap; }
    header div { min-width: 0; }
    h2 { overflow-wrap: anywhere; }
    app-model-view { flex: 1; min-height: 0; }
  `,
})
export class ModelDialogComponent {
  protected readonly service = inject(ModelDialogService);
  protected readonly i18n = inject(I18nService);
  protected readonly size = signal('');
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  constructor() {
    afterRenderEffect((onCleanup) => {
      if (!this.service.file()) return;
      const dialog = this.dialog().nativeElement;
      if (!dialog.open) dialog.showModal();
      document.body.style.overflow = 'hidden';
      onCleanup(() => { document.body.style.overflow = ''; });
    });
  }
}
