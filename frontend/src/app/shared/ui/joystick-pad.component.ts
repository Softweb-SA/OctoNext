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

export interface JoystickVector {
  x: number; // -1..1
  y: number; // -1..1
}

@Component({
  selector: 'app-joystick-pad',
  template: `
    <div
      class="pad"
      [class.active]="active()"
      [class.disabled]="disabled()"
      #pad
      (pointerdown)="onDown($event)"
      (pointermove)="onMove($event)"
      (pointerup)="onUp($event)"
      (pointercancel)="onUp($event)"
      (pointerleave)="onUp($event)"
      (lostpointercapture)="onUp($event)"
      (window:blur)="releasePointer()"
    >
      <div class="ring outer"></div>
      <div class="ring inner"></div>
      <div class="cross h"></div>
      <div class="cross v"></div>
      <div class="thumb" [style.transform]="thumbTransform()">
        <span class="material-symbols-rounded">drag_indicator</span>
      </div>
      <div class="axis-label x">X</div>
      <div class="axis-label y">Y</div>
    </div>
  `,
  styles: `
    :host {
      display: block;
      width: 100%;
      max-width: 240px;
      aspect-ratio: 1;
    }

    .pad {
      position: relative;
      width: 100%;
      height: 100%;
      border-radius: 50%;
      background:
        radial-gradient(circle at 50% 50%, rgb(var(--cyan) / 0.10), rgb(var(--inset) / 0.6) 70%),
        rgb(var(--inset) / 0.5);
      border: 1px solid var(--border-strong);
      box-shadow: inset 0 0 0 1px rgba(255,255,255,0.04), var(--shadow-md);
      touch-action: none;
      user-select: none;
      cursor: grab;
      overflow: hidden;
      transition: border-color 140ms ease, box-shadow 140ms ease;
    }

    .pad.active { cursor: grabbing; border-color: rgb(var(--cyan) / 0.65); }
    .pad.disabled { opacity: 0.5; pointer-events: none; }

    .ring {
      position: absolute;
      top: 50%;
      left: 50%;
      transform: translate(-50%, -50%);
      border-radius: 50%;
      border: 1px dashed rgb(var(--slate) / 0.25);
      pointer-events: none;
    }
    .ring.outer { width: 78%; height: 78%; }
    .ring.inner { width: 38%; height: 38%; }

    .cross {
      position: absolute;
      background: rgb(var(--slate) / 0.18);
      pointer-events: none;
    }
    .cross.h { left: 8%; right: 8%; top: 50%; height: 1px; }
    .cross.v { top: 8%; bottom: 8%; left: 50%; width: 1px; }

    .axis-label {
      position: absolute;
      font-family: 'JetBrains Mono Variable', monospace;
      font-size: 0.7rem;
      letter-spacing: 0.16em;
      color: var(--on-bg-dim);
      pointer-events: none;
    }
    .axis-label.x { right: 8%; top: 50%; transform: translateY(-50%); }
    .axis-label.y { top: 6%; left: 50%; transform: translateX(-50%); }

    .thumb {
      position: absolute;
      top: 50%;
      left: 50%;
      width: 28%;
      height: 28%;
      border-radius: 50%;
      background: linear-gradient(135deg, rgb(var(--cyan) / 0.35), rgb(var(--violet) / 0.35));
      border: 1px solid rgb(var(--cyan) / 0.7);
      box-shadow:
        0 0 30px rgb(var(--cyan) / 0.35),
        inset 0 0 0 1px rgba(255,255,255,0.15);
      display: grid;
      place-items: center;
      color: var(--on-tint);
      transition: transform 80ms cubic-bezier(0.2, 0, 0, 1);
      pointer-events: none;
    }

    .pad.active .thumb { transition: none; }

    .thumb .material-symbols-rounded { font-size: 18px; opacity: 0.85; }
  `
})
export class JoystickPadComponent implements OnDestroy {
  readonly disabled = input<boolean>(false);
  readonly intervalMs = input<number>(220);
  readonly tick = output<JoystickVector>();

  protected readonly active = signal(false);
  protected readonly vector = signal<JoystickVector>({ x: 0, y: 0 });
  protected readonly thumbTransform = computed(() => {
    const v = this.vector();
    return `translate(calc(-50% + ${v.x * 100}%), calc(-50% + ${v.y * 100}%))`;
  });

  private readonly padRef = viewChild<ElementRef<HTMLDivElement>>('pad');
  private timer: ReturnType<typeof setInterval> | null = null;
  private pointerId: number | null = null;

  constructor() {
    effect(() => {
      if (this.disabled() && this.active()) {
        this.releasePointer();
      }
    });
  }

  ngOnDestroy() {
    this.releasePointer();
  }

  onDown(event: PointerEvent) {
    if (this.disabled()) return;
    this.pointerId = event.pointerId;
    this.padRef()?.nativeElement.setPointerCapture(event.pointerId);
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
    this.releasePointer();
  }

  protected releasePointer() {
    if (this.pointerId !== null) {
      try {
        this.padRef()?.nativeElement.releasePointerCapture(this.pointerId);
      } catch {
        // ignore
      }
    }
    this.pointerId = null;
    this.active.set(false);
    this.vector.set({ x: 0, y: 0 });
    this.stopTimer();
  }

  private updateFromEvent(event: PointerEvent) {
    const pad = this.padRef()?.nativeElement;
    if (!pad) return;
    const rect = pad.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = (event.clientX - cx) / (rect.width / 2);
    const dy = (event.clientY - cy) / (rect.height / 2);
    const length = Math.hypot(dx, dy);
    const clamped = length > 1 ? 1 / length : 1;
    this.vector.set({ x: dx * clamped, y: dy * clamped });
  }

  private startTimer() {
    this.stopTimer();
    this.timer = setInterval(() => {
      if (!this.active()) return;
      const v = this.vector();
      if (Math.abs(v.x) < 0.08 && Math.abs(v.y) < 0.08) return;
      this.tick.emit(v);
    }, this.intervalMs());
  }

  private stopTimer() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }
}
