import { Component, ElementRef, afterRenderEffect, inject, input, signal, viewChild } from '@angular/core';
import { I18nService } from '../../core/i18n/i18n.service';
import { ThemeService } from '../../core/services/theme.service';
import { GcodeModel, STRIDE } from '../../core/utils/gcode-model';

const MARGIN = 24;

/** One layer from above, as the printer draws it: done, still to come, and where the nozzle is. */
@Component({
  selector: 'app-layer-view',
  template: `
    <canvas #canvas tabindex="0" role="img" [attr.aria-label]="i18n.t('model.layerAlt', { layer: layer() })"
      (wheel)="onWheel($event)" (pointerdown)="onDown($event)" (pointermove)="onMove($event)" (pointerup)="onUp($event)" (pointercancel)="onUp($event)" (lostpointercapture)="onUp($event)" (dblclick)="reset()"></canvas>
  `,
  styles: `
    :host { position: absolute; inset: 0; }
    canvas { width: 100%; height: 100%; cursor: grab; touch-action: none; }
    canvas:active { cursor: grabbing; }
  `,
})
export class LayerViewComponent {
  protected readonly i18n = inject(I18nService);
  private readonly theme = inject(ThemeService);
  private readonly canvas = viewChild.required<ElementRef<HTMLCanvasElement>>('canvas');

  readonly model = input.required<GcodeModel>();
  /** Counted from 1. */
  readonly layer = input.required<number>();
  /** Segments printed so far, counted from the start of the file. */
  readonly shown = input.required<number>();
  readonly nozzle = input(false);

  private readonly size = signal({ width: 0, height: 0 });
  private readonly view = signal({ zoom: 1, x: 0, y: 0 });
  private readonly pointers = new Map<number, { x: number; y: number }>();

  constructor() {
    afterRenderEffect((onCleanup) => {
      const canvas = this.canvas().nativeElement;
      const observer = new ResizeObserver(([e]) => this.size.set({ width: e.contentRect.width, height: e.contentRect.height }));
      observer.observe(canvas);
      onCleanup(() => observer.disconnect());
    });
    afterRenderEffect(() => {
      this.theme.theme(); // the colours below come from the theme
      this.draw();
    });
  }

  reset() { this.view.set({ zoom: 1, x: 0, y: 0 }); }

  protected onWheel(e: WheelEvent) {
    e.preventDefault();
    this.zoom(Math.exp(-e.deltaY * 0.0015), e.offsetX, e.offsetY);
  }

  protected onDown(e: PointerEvent) {
    this.canvas().nativeElement.setPointerCapture(e.pointerId);
    this.pointers.set(e.pointerId, { x: e.offsetX, y: e.offsetY });
  }

  protected onMove(e: PointerEvent) {
    if (!e.buttons) this.onUp(e); // released outside the window, where nobody told us
    const before = this.pointers.get(e.pointerId);
    if (!before) return;
    const now = { x: e.offsetX, y: e.offsetY };
    const other = [...this.pointers].find(([id]) => id !== e.pointerId)?.[1];
    this.pointers.set(e.pointerId, now);
    const share = other ? 0.5 : 1; // with two fingers each one moves the picture by half
    this.view.update((v) => ({ ...v, x: v.x + (now.x - before.x) * share, y: v.y + (now.y - before.y) * share }));
    if (other) {
      const distance = (p: { x: number; y: number }) => Math.max(10, Math.hypot(p.x - other.x, p.y - other.y));
      this.zoom(distance(now) / distance(before), (now.x + other.x) / 2, (now.y + other.y) / 2);
    }
  }

  protected onUp(e: PointerEvent) { this.pointers.delete(e.pointerId); }

  /** Keeps the point under the pointer in place. */
  private zoom(factor: number, x: number, y: number) {
    const { width, height } = this.size();
    this.view.update((v) => {
      const zoom = Math.min(60, Math.max(0.5, v.zoom * factor));
      const f = zoom / v.zoom;
      const [cx, cy] = [x - width / 2, y - height / 2];
      return { zoom, x: cx - (cx - v.x) * f, y: cy - (cy - v.y) * f };
    });
  }

  private draw() {
    const { width, height } = this.size();
    const canvas = this.canvas().nativeElement;
    const c = canvas.getContext('2d');
    if (!c || !width || !height) return;
    const model = this.model();
    const view = this.view();
    const ratio = Math.min(devicePixelRatio, 2);
    canvas.width = width * ratio;
    canvas.height = height * ratio;

    const scale = view.zoom * Math.min((width - MARGIN * 2) / Math.max(1, model.size.x), (height - MARGIN * 2) / Math.max(1, model.size.y));
    // Millimetres of the bed, Y pointing away from the user
    c.setTransform(ratio * scale, 0, 0, -ratio * scale, ratio * (width / 2 + view.x - model.center.x * scale), ratio * (height / 2 + view.y + model.center.y * scale));
    const css = getComputedStyle(canvas);
    const color = (name: string) => css.getPropertyValue(name).trim();
    this.grid(c, color('--border'), scale);

    const start = (n: number) => (n > 1 ? model.layerEnds[n - 2] : 0);
    const n = this.layer();
    const end = model.layerEnds[n - 1];
    const done = Math.min(end, Math.max(start(n), this.shown()));
    c.lineCap = 'round';
    if (n > 1) this.lines(c, start(n - 1), start(n), color('--border-strong'));
    this.lines(c, done, end, `rgb(${color('--slate').split(' ').join(',')},0.45)`);
    this.lines(c, start(n), done, color('--accent'));
    if (this.nozzle() && done > 0) {
      const k = (done - 1) * STRIDE;
      c.fillStyle = color('--accent-3');
      c.beginPath();
      c.arc(model.segments[k + 2], model.segments[k + 3], 6 / scale, 0, Math.PI * 2);
      c.fill();
    }
  }

  private lines(c: CanvasRenderingContext2D, from: number, to: number, color: string) {
    const s = this.model().segments;
    c.strokeStyle = color;
    let open = -1; // line width of the path being built
    for (let i = from, k = from * STRIDE; i < to; i++, k += STRIDE) {
      const w = Math.round(s[k + 5] * 0.85 * 20) / 20;
      if (w !== open) {
        if (open >= 0) c.stroke();
        c.beginPath();
        c.lineWidth = open = w;
      }
      c.moveTo(s[k], s[k + 1]);
      c.lineTo(s[k + 2], s[k + 3]);
    }
    if (open >= 0) c.stroke();
  }

  /** A line every 10 mm. */
  private grid(c: CanvasRenderingContext2D, color: string, scale: number) {
    const { size, center } = this.model();
    const reach = Math.max(size.x, size.y) / 2 + 30;
    const from = (v: number) => Math.floor((v - reach) / 10) * 10;
    c.strokeStyle = color;
    c.lineWidth = 1 / scale;
    c.beginPath();
    for (let d = 0; d <= reach * 2 + 10; d += 10) {
      const [x, y] = [from(center.x), from(center.y)];
      c.moveTo(x + d, y); c.lineTo(x + d, y + reach * 2 + 10);
      c.moveTo(x, y + d); c.lineTo(x + reach * 2 + 10, y + d);
    }
    c.stroke();
  }
}
