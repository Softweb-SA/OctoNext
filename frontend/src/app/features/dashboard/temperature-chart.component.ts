import { Component, computed, inject, signal } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';
import { PrinterStore } from '../../core/state/printer.store';
import { chartPaths } from '../../core/utils/chart';

const WIDTH = 1000;
const HEIGHT = 200;
const HOUR = 3600 * 1000;

@Component({
  selector: 'app-temperature-chart',
  template: `
    <article class="card">
      <header>
        <h2>{{ i18n.t('temp.chart') }}</h2>
        <span class="legend dim">
          <span class="tool">{{ i18n.t('temp.hotend') }}</span>
          <span class="bed">{{ i18n.t('temp.bed') }}</span>
        </span>
        <span class="period">
          @if (end() !== null) { <button type="button" class="chip" (click)="end.set(null)">{{ i18n.t('temp.now') }}</button> }
          <select class="input" [attr.aria-label]="i18n.t('temp.period')" [title]="i18n.t('temp.period')" (change)="setSpan(+$any($event.target).value)">
            @for (h of spans; track h) { <option [value]="h" [selected]="h * hour === span()">{{ spanLabel(h) }}</option> }
          </select>
        </span>
      </header>
      @if (chart(); as c) {
        <div class="plot" #plot role="img" tabindex="0" [attr.aria-label]="label()" [title]="i18n.t('temp.chartHint')"
          (pointerdown)="dragX = $event.clientX" (pointermove)="onMove($event, plot.clientWidth)" (pointerup)="dragX = null" (pointercancel)="dragX = null" (pointerleave)="dragX = null"
          (keydown.arrowleft)="pan(-span() / 6)" (keydown.arrowright)="pan(span() / 6)">
          @for (t of c.ticks; track t) { <span class="tick dim" [style.bottom.%]="(100 * t) / c.max">{{ t }}°</span> }
          <svg [attr.viewBox]="viewBox" preserveAspectRatio="none" aria-hidden="true">
            @for (t of c.ticks; track t) {
              <line x1="0" [attr.x2]="width" [attr.y1]="height * (1 - t / c.max)" [attr.y2]="height * (1 - t / c.max)" />
            }
            <path class="tool target" [attr.d]="c.toolTarget" />
            <path class="bed target" [attr.d]="c.bedTarget" />
            <path class="tool" [attr.d]="c.tool" />
            <path class="bed" [attr.d]="c.bed" />
          </svg>
        </div>
        <div class="times dim">
          @for (t of c.times; track $index) { <span>{{ i18n.clock(t) }}</span> }
          <span>{{ end() === null ? i18n.t('temp.now') : i18n.clock(c.end) }}</span>
        </div>
      } @else {
        <p class="dim">{{ i18n.t('temp.chartEmpty') }}</p>
      }
    </article>
  `,
  styles: `
    .card { height: 100%; }
    .legend { display: flex; flex-wrap: wrap; gap: 0.2rem 1rem; }
    .legend .tool::before, .legend .bed::before { content: ''; display: inline-block; width: 14px; height: 3px; margin-right: 6px; vertical-align: middle; background: var(--accent-3); }
    .legend .bed::before { background: var(--accent); }
    .plot { position: relative; flex: 1; min-height: 200px; margin: 0.4rem 0 0 2.6rem; cursor: grab; touch-action: pan-y; user-select: none; }
    .plot:active { cursor: grabbing; }
    .period { display: flex; align-items: center; gap: 0.4rem; margin-left: auto; }
    .period .input { width: auto; min-height: 34px; padding-block: 0.2rem; }
    svg { position: absolute; inset: 0; width: 100%; height: 100%; }
    line { stroke: var(--border); }
    line, path { vector-effect: non-scaling-stroke; }
    path { fill: none; stroke-width: 2; stroke-linejoin: round; }
    path.tool { stroke: var(--accent-3); }
    path.bed { stroke: var(--accent); }
    path.target { stroke-dasharray: 4 4; stroke-width: 1; }
    .tick { position: absolute; right: calc(100% + 0.5rem); transform: translateY(50%); font-variant-numeric: tabular-nums; }
    .times { display: flex; justify-content: space-between; margin-left: 2.6rem; }
  `,
})
export class TemperatureChartComponent {
  private readonly store = inject(PrinterStore);
  protected readonly i18n = inject(I18nService);
  protected readonly width = WIDTH;
  protected readonly height = HEIGHT;
  protected readonly viewBox = `0 0 ${WIDTH} ${HEIGHT}`;

  protected readonly hour = HOUR;
  protected readonly spans = [0.5, 1, 3, 6, 12];
  protected readonly span = signal(0.5 * HOUR);
  /** Right edge of the chart, null while it runs along with the printer. */
  protected readonly end = signal<number | null>(null);
  protected dragX: number | null = null;

  protected readonly chart = computed(() => {
    const h = this.store.history();
    if (h.length < 2) return null;
    const span = this.span();
    // The newest sample is "now": the clocks of the printer and the browser may differ.
    const end = this.end() ?? h[h.length - 1].time;
    return { ...chartPaths(h, end, span, WIDTH, HEIGHT), end, times: [1, 2 / 3, 1 / 3].map((part) => end - part * span) };
  });
  protected readonly label = computed(() => {
    const t = this.store.temperature();
    return this.i18n.t('temp.chartAlt', { tool: t.tool0.actual ?? '--', bed: t.bed.actual ?? '--' });
  });

  protected spanLabel(hours: number) {
    const [value, unit] = hours < 1 ? [hours * 60, 'minute'] : [hours, 'hour'];
    return new Intl.NumberFormat(this.i18n.language(), { style: 'unit', unit, unitDisplay: 'short' }).format(value);
  }

  protected setSpan(hours: number) {
    this.span.set(hours * HOUR);
    this.pan(0); // the longer period may reach past the oldest sample
  }

  protected onMove(e: PointerEvent, width: number) {
    if (!e.buttons) this.dragX = null; // released outside the window, where nobody told us
    if (this.dragX === null || !width) return;
    this.pan(((this.dragX - e.clientX) / width) * this.span());
    this.dragX = e.clientX;
  }

  protected pan(ms: number) {
    const h = this.store.history();
    if (!h.length) return;
    const newest = h[h.length - 1].time;
    const end = Math.max(h[0].time + this.span(), (this.end() ?? newest) + ms);
    this.end.set(end < newest ? end : null);
  }
}
