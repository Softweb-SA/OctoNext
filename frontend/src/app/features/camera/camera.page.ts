import { Component, inject } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { WebcamViewComponent } from '../../shared/ui/webcam-view.component';

@Component({
  selector: 'app-camera-page',
  imports: [PageHeaderComponent, WebcamViewComponent],
  template: `
    <app-page-header [title]="i18n.t('camera.title')" />
    <article class="card"><app-webcam-view /></article>
  `,
  // As large as fits without scrolling
  styles: `app-webcam-view { display: block; width: 100%; max-width: calc((100dvh - 10rem) * 4 / 3); margin-inline: auto; }`,
})
export class CameraPage {
  protected readonly i18n = inject(I18nService);
}
