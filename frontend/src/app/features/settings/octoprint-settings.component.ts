import { Component, DestroyRef, ElementRef, effect, inject, input, output, signal, viewChild } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { I18nService } from '../../core/i18n/i18n.service';
import { ConfigService } from '../../core/services/config.service';
import { FeedbackService } from '../../core/services/feedback.service';
import { ThemeService } from '../../core/services/theme.service';

/** group: 0 printer, 1 features, 2 OctoPrint itself, 3 plugins. */
export interface ClassicTab { id: string; label: string; group: number; }

const SLOW_MS = 30_000;

/** OctoPrint's own settings dialog in a frame. static/classic.js and classic.css in the plugin are the other half. */
@Component({
  selector: 'app-octoprint-settings',
  template: `
    @if (!ready()) {
      <div class="empty" role="status">
        <span class="logo loading" aria-hidden="true"></span>
        <strong>{{ i18n.t('settings.loading') }}</strong>
        @if (slow()) { <span>{{ i18n.t('settings.slow') }}</span> <a [href]="classicUrl" target="_blank" rel="noopener noreferrer">{{ i18n.t('nav.classicHint') }}</a> }
      </div>
    }
    <iframe #frame [class.hidden]="!ready()" [title]="i18n.t('nav.settings')" [src]="src()"></iframe>
  `,
  styles: `
    :host { position: relative; display: block; height: calc(100dvh - 9.5rem); min-height: 420px; }
    iframe { display: block; width: 100%; height: 100%; border: 0; background: none; } /* same color-scheme on both sides, or browsers paint it opaque */
    .hidden { visibility: hidden; }
    .empty { position: absolute; inset: 0; align-content: center; }
    a { font-weight: 600; }
    @media (max-width: 900px) { :host { height: calc(100dvh - 16rem); } }
  `,
})
export class OctoprintSettingsComponent {
  private readonly config = inject(ConfigService);
  private readonly feedback = inject(FeedbackService);
  private readonly theme = inject(ThemeService);
  private readonly sanitizer = inject(DomSanitizer);
  protected readonly i18n = inject(I18nService);
  private readonly frame = viewChild.required<ElementRef<HTMLIFrameElement>>('frame');

  readonly tab = input.required<string>();
  /** Everything OctoPrint and its plugins offer, known once the dialog is there. */
  readonly tabs = output<ClassicTab[]>();
  protected readonly ready = signal(false);
  protected readonly slow = signal(false);
  protected readonly classicUrl = this.config.url('/?octonext=0');
  // Loaded once; later choices go to the open dialog as a message, so changes that are not saved yet stay.
  protected readonly src = signal(this.sanitizer.bypassSecurityTrustResourceUrl('about:blank'));

  constructor() {
    const onMessage = (e: MessageEvent) => this.onMessage(e);
    window.addEventListener('message', onMessage);
    const timer = setTimeout(() => this.slow.set(true), SLOW_MS);
    inject(DestroyRef).onDestroy(() => {
      window.removeEventListener('message', onMessage);
      clearTimeout(timer);
    });
    effect(() => {
      const tab = this.tab();
      if (this.ready()) this.send({ octonext: 'show', tab });
    });
    effect(() => {
      const theme = this.theme.theme();
      if (this.ready()) this.send({ octonext: 'theme', theme });
    });
  }

  ngOnInit() {
    // Own address and an encoded name from our list, nothing a user or a server could have put there.
    this.src.set(this.sanitizer.bypassSecurityTrustResourceUrl(this.config.url(`/?octonext=0&settings=${encodeURIComponent(this.tab())}`)));
  }

  private send(message: object) {
    this.frame().nativeElement.contentWindow?.postMessage(message, location.origin);
  }

  private onMessage(e: MessageEvent) {
    if (e.origin !== location.origin || e.source !== this.frame().nativeElement.contentWindow) return;
    const data = e.data as { octonext?: string; tabs?: ClassicTab[] } | null;
    if (data?.octonext === 'saved') this.feedback.info(this.i18n.t('settings.saved'));
    if (data?.octonext === 'ready') {
      this.ready.set(true);
      this.tabs.emit(data.tabs ?? []);
    }
  }
}
