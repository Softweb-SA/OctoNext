import { Component, inject } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';
import { ExpandableDirective } from '../../shared/ui/expandable.directive';
import { WebcamViewComponent } from '../../shared/ui/webcam-view.component';

@Component({
  selector: 'app-camera-card',
  imports: [ExpandableDirective, WebcamViewComponent],
  template: `
    <article class="card" appExpandable="camera" #big="expandable">
      <header>
        <h2>{{ i18n.t('camera.title') }}</h2>
        <button type="button" class="iconbtn" (click)="big.toggle()" [title]="i18n.t(big.open() ? 'common.shrink' : 'common.enlarge') + ' (C)'" aria-keyshortcuts="C" [attr.aria-label]="i18n.t(big.open() ? 'common.shrink' : 'common.enlarge')">
          <span class="material-symbols-rounded">{{ big.open() ? 'close_fullscreen' : 'open_in_full' }}</span>
        </button>
      </header>
      <app-webcam-view />
    </article>
  `,
  styles: `
    .card { height: 100%; }
    app-webcam-view { width: 100%; }
  `,
})
export class CameraCardComponent {
  protected readonly i18n = inject(I18nService);
}
