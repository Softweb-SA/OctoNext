import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { I18nService } from '../../core/i18n/i18n.service';
import { version } from '../../core/services/thumbnail.service';
import { PrinterStore } from '../../core/state/printer.store';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { ModelViewComponent } from '../model/model-view.component';

/** G-code viewer: the selected file layer by layer, live during a print. */
@Component({
  selector: 'app-viewer-page',
  imports: [ModelViewComponent, PageHeaderComponent, RouterLink],
  template: `
    <app-page-header [title]="i18n.t('nav.viewer')" [subtitle]="path() ? store.jobName() + (size() ? ', ' + size() : '') : i18n.t('viewer.subtitle')" />
    <article class="card">
      @if (path(); as p) {
        <div class="view"><app-model-view [path]="p" [version]="version()" mode="layer" layout="fill" (sizeText)="size.set($event)" /></div>
      } @else {
        <div class="empty">
          <span class="material-symbols-rounded" aria-hidden="true">layers</span>
          <strong>{{ i18n.t('job.none') }}</strong>
          <a class="btn primary" routerLink="/dashboard">{{ i18n.t('viewer.choose') }}</a>
        </div>
      }
    </article>
  `,
  styles: `
    .view { height: calc(100dvh - 12.5rem); min-height: 380px; }
    @media (max-width: 900px) { .view { height: calc(100dvh - 17rem); } }
  `,
})
export class ViewerPage {
  protected readonly i18n = inject(I18nService);
  protected readonly store = inject(PrinterStore);
  protected readonly size = signal('');
  private readonly file = computed(() => (this.store.job()?.file?.origin === 'local' ? this.store.job()?.file : null));
  protected readonly path = computed(() => this.file()?.path ?? null);
  protected readonly version = computed(() => version(this.file() ?? {}));
}
