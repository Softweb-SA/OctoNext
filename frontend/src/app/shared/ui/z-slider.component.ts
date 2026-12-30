import {
  Component,
  ElementRef,
  OnDestroy,
  computed,
  effect,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';

@Component({
  selector: 'app-z-slider',
  template: `
    <div
      class="track"
      #track
      [class.active]="active()"
      [class.disabled]="disabled()"
      (pointerdown)="onDown($event)"
      (pointermove)="onMove($event)"
      (pointerup)="onUp($event)"
      (pointercancel)="onUp($event)"
      (pointerleave)="onUp($event)"
      (lostpointercapture)="onUp($event)"
      (window:blur)="release()"
    >
      <div class="zone up"></div>
      <div class="zone down"></div>
      <div class="midline"></div>
      <div class="thumb" [style.transform]="thumbTransform()">
        <span class="material-symbols-rounded">drag_indicator</span>
      </div>
      <span class="label top mono">Z+</span>
      <span class="label bottom mono">Z−</span>
    </div>
  `,
  styles: `
    :host {
      display: block;
      width: 64px;
      height: 100%;
      min-height: 220px;
    }

    .track {
      position: relative;
      width: 100%;
      height: 100%;
      border-radius: 999px;
      background:
        linear-gradient(180deg, rgb(var(--cyan) / 0.12), rgb(var(--inset) / 0.6) 50%, rgb(var(--pink) / 0.12)),
        rgb(var(--inset) / 0.5);
      border: 1px solid var(--border-strong);
      box-shadow: inset 0 0 0 1px rgba(255,255,255,0.04);
      touch-action: none;
      user-select: none;
      cursor: grab;
      overflow: hidden;
    }

    .track.active { cursor: grabbing; border-color: rgb(var(--cyan) / 0.6); }
    .track.disabled { opacity: 0.5; pointer-events: none; }

    .zone { position: absolute; left: 0; right: 0; pointer-events: none; }
    .zone.up { top: 0; bottom: 50%; }
    .zone.down { top: 50%; bottom: 0; }

    .midline { position: absolute; left: 14%; right: 14%; top: 50%; height: 1px; background: rgb(var(--slate) / 0.25); pointer-events: none; }

    .thumb {
      position: absolute;
      top: 50%;
      left: 50%;
      width: 80%;
      aspect-ratio: 1;
      border-radius: 50%;
      background: linear-gradient(135deg, rgb(var(--cyan) / 0.35), rgb(var(--violet) / 0.35));
      border: 1px solid rgb(var(--cyan) / 0.7);
      box-shadow: 0 0 24px rgb(var(--cyan) / 0.35), inset 0 0 0 1px rgba(255,255,255,0.15);
      display: grid;
      place-items: center;
      color: var(--on-tint);
      transition: transform 80ms cubic-bezier(0.2, 0, 0, 1);
      pointer-events: none;
    }

    .track.active .thumb { transition: none; }
    .thumb .material-symbols-rounded { font-size: 16px; opacity: 0.85; transform: rotate(90deg); }

    .label {
      position: absolute;
      left: 50%;
      transform: translateX(-50%);
      font-size: 0.7rem;
      letter-spacing: 0.18em;
      color: var(--on-bg-dim);
      pointer-events: none;
    }
    .label.top { top: 6px; }
    .label.bottom { bottom: 6px; }
  `
})
export class ZSliderComponent implements OnDestroy {
  readonly disabled = input<boolean>(false);
  readonly intervalMs = input<number>(220);
  readonly tick = output<number>();

  protected readonly active = signal(false);
  protected readonly value = signal(0); // -1..1, +1 = up
  protected readonly thumbTransform = computed(() => {
    return `translate(-50%, calc(-50% - ${this.value() * 50}%))`;
  });

  private readonly trackRef = viewChild<ElementRef<HTMLDivElement>>('track');
  private timer: ReturnType<typeof setInterval> | null = null;
  private pointerId: number | null = null;

  constructor() {
    effect(() => {
      if (this.disabled() && this.active()) {
        this.release();
      }
    });
  }

  ngOnDestroy() {
    this.release();
  }

  onDown(event: PointerEvent) {
    if (this.disabled()) return;
    this.pointerId = event.pointerId;
    this.trackRef()?.nativeElement.setPointerCapture(event.pointerId);
    this.active.set(true);
    this.updateFromEvent(event);
    this.startTimer();
  }

  onMove(event: PointerEvent) {
    if (!this.active() || event.pointerId !== this.pointerId) return;
    if (!event.buttons) return this.onUp(event); // released outside the window: the printer must not go on moving
    this.updateFromEvent(event);
  }

  onUp(event: PointerEvent) {
    if (event.pointerId !== this.pointerId && this.pointerId !== null) return;
    this.release();
  }

  protected release() {
    if (this.pointerId !== null) {
      try {
        this.trackRef()?.nativeElement.releasePointerCapture(this.pointerId);
      } catch {}
    }
    this.pointerId = null;
    this.active.set(false);
    this.value.set(0);
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  private updateFromEvent(event: PointerEvent) {
    const track = this.trackRef()?.nativeElement;
    if (!track) return;
    const rect = track.getBoundingClientRect();
    const cy = rect.top + rect.height / 2;
    const raw = (cy - event.clientY) / (rect.height / 2); // up positive
    this.value.set(Math.max(-1, Math.min(1, raw)));
  }

  private startTimer() {
    this.timer = setInterval(() => {
      if (!this.active()) return;
      const v = this.value();
      if (Math.abs(v) < 0.08) return;
      this.tick.emit(v);
    }, this.intervalMs());
  }
}
