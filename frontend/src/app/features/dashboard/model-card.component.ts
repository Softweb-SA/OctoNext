import { Component, computed, inject } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';
import { version } from '../../core/services/thumbnail.service';
import { PrinterStore } from '../../core/state/printer.store';
import { ExpandableDirective } from '../../shared/ui/expandable.directive';
import { ModelViewComponent } from '../model/model-view.component';

/** 3D view of the selected file, next to the camera. */
@Component({
  selector: 'app-model-card',
  imports: [ExpandableDirective, ModelViewComponent],
  template: `
    <article class="card" appExpandable="model" #big="expandable">
      <header>
        <h2>{{ i18n.t('model.title') }}</h2>
        @if (path() || big.open()) {
          <button type="button" class="iconbtn" (click)="big.toggle()" [title]="i18n.t(big.open() ? 'common.shrink' : 'common.enlarge') + ' (3)'" aria-keyshortcuts="3" [attr.aria-label]="i18n.t(big.open() ? 'common.shrink' : 'common.enlarge')"><span class="material-symbols-rounded">{{ big.open() ? 'close_fullscreen' : 'open_in_full' }}</span></button>
        }
      </header>
      @if (path(); as p) {
        <!-- three.js is only fetched when there is something to show -->
        @defer (on viewport; prefetch on idle) {
          <app-model-view [path]="p" [version]="version()" [layout]="big.open() ? 'fill' : 'card'" />
        } @placeholder {
          <div class="hint"></div>
        }
      } @else {
        <div class="hint empty"><span class="material-symbols-rounded" aria-hidden="true">view_in_ar</span><span>{{ i18n.t('model.choose') }}</span></div>
      }
    </article>
  `,
  styles: `
    .card { height: 100%; }
    .hint { aspect-ratio: 4 / 3; align-content: center; border: 1px dashed var(--border-strong); border-radius: var(--radius-sm); }
  `,
})
export class ModelCardComponent {
  private readonly store = inject(PrinterStore);
  protected readonly i18n = inject(I18nService);
  private readonly file = computed(() => (this.store.job()?.file?.origin === 'local' ? this.store.job()?.file : null));
  protected readonly path = computed(() => this.file()?.path ?? null);
  protected readonly version = computed(() => version(this.file() ?? {}));
}
