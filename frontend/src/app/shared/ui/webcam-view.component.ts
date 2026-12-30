import { Component, ElementRef, OnDestroy, computed, effect, inject, signal, untracked, viewChild } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';
import { WebcamSettings } from '../../core/models/webcam.model';
import { ApiService } from '../../core/services/api.service';

// HARDCODED: OctoPi's default stream path, used only when OctoPrint settings give no stream URL.
const DEFAULT_STREAM_URL = '/webcam/?action=stream';

type WebcamState = 'loading' | 'live' | 'error';

@Component({
  selector: 'app-webcam-view',
  host: { '(document:visibilitychange)': 'reload()' },
  template: `
    <div class="frame">
      @if (state() === 'error') {
        <div class="empty">
          <span class="material-symbols-rounded" aria-hidden="true">videocam_off</span>
          <strong>{{ i18n.t('camera.unavailable') }}</strong>
          <button type="button" class="btn" (click)="reload()">{{ i18n.t('camera.retry') }}</button>
        </div>
      } @else {
        @if (src(); as url) {
          <img #img [src]="url" [alt]="i18n.t('camera.alt')" [style.transform]="transform()" (load)="setState('live')" (error)="setState('error')" />
        }
        @if (state() === 'loading') { <span class="dim" role="status">{{ i18n.t('camera.connecting') }}</span> }
      }
    </div>
  `,
  styles: `
    :host { display: block; min-width: 0; }
    .frame { position: relative; display: grid; place-items: center; height: 100%; aspect-ratio: 4 / 3; max-width: 100%; margin: 0 auto; overflow: hidden; border: 1px solid var(--border); border-radius: var(--radius-sm); background: rgb(var(--inset) / 0.6); }
    img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }
  `,
})
export class WebcamViewComponent implements OnDestroy {
  protected readonly i18n = inject(I18nService);
  private readonly img = viewChild<ElementRef<HTMLImageElement>>('img');

  protected readonly state = signal<WebcamState>('loading');
  protected readonly src = signal<string | null>(null);
  private readonly camera = signal<WebcamSettings | null>(null);
  protected readonly transform = computed(() => {
    const c = this.camera();
    // 0.75 keeps a rotated 4:3 picture inside the 4:3 frame.
    return `${c?.rotate90 ? 'rotate(-90deg) scale(0.75) ' : ''}scale(${c?.flipH ? -1 : 1}, ${c?.flipV ? -1 : 1})`;
  });

  constructor() {
    inject(ApiService).getWebcamSettings().subscribe((webcam) => {
      this.camera.set(webcam);
    });
    effect(() => {
      this.camera();
      untracked(() => this.reload());
    });
  }

  ngOnDestroy() {
    this.stopStream();
  }

  /** Also runs when the tab is hidden or shown: a hidden tab must not keep the Raspberry Pi streaming. */
  reload() {
    this.stopStream();
    const camera = this.camera();
    if (!camera) return;
    this.setState('loading');
    if (document.hidden) return this.src.set(null);
    // As in the classic UI, the camera path starts at the host, not at OctoPrint's path prefix.
    const url = camera.streamUrl || DEFAULT_STREAM_URL;
    this.src.set(`${url}${url.includes('?') ? '&' : '?'}t=${Date.now()}`);
  }

  protected setState(state: WebcamState) {
    this.state.set(state);
  }

  // Browsers keep an MJPEG connection open after the <img> is gone unless its src is cleared.
  private stopStream() {
    this.img()?.nativeElement.removeAttribute('src');
  }
}
