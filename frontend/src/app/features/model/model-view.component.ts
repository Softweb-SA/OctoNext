import { HttpErrorResponse } from '@angular/common/http';
import { Component, ElementRef, afterRenderEffect, computed, effect, inject, input, output, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslationKey } from '../../core/i18n/en';
import { I18nService } from '../../core/i18n/i18n.service';
import { countUpTo } from '../../core/services/layers.service';
import { PrintGuardService } from '../../core/services/print-guard.service';
import { PrinterStore } from '../../core/state/printer.store';
import { ModelLoaderService } from '../../core/services/model-loader.service';
import { GcodeModel, ModelTooLargeError } from '../../core/utils/gcode-model';
import { LayerViewComponent } from './layer-view.component';
import { ModelScene } from './model-scene';

const COLOR_KEY = 'octonext.model.color';
const DEFAULT_COLOR = '#b9b7b2';

@Component({
  selector: 'app-model-view',
  imports: [FormsModule, LayerViewComponent],
  host: { '[class.tile]': "layout() === 'card'", '[class.fill]': "layout() === 'fill'" },
  template: `
    @if (model()?.damagedLines) {
      <p class="note" role="alert"><span class="material-symbols-rounded" aria-hidden="true">warning</span>{{ i18n.t('model.damaged', { count: model()!.damagedLines }) }}</p>
    }

    <div class="stage">
        @if (error(); as key) {
          <div class="empty" role="alert"><span class="material-symbols-rounded" aria-hidden="true">view_in_ar</span><strong>{{ i18n.t(key) }}</strong></div>
        } @else if (!model()) {
          <div class="empty" role="status">
            <span class="logo loading" aria-hidden="true"></span>
            <strong>{{ i18n.t(phase() === 'load' ? 'model.loading' : 'model.building') }}</strong>
            <progress max="100" [value]="percent()" [attr.aria-label]="name()"></progress>
            <span>{{ percent() }}%</span>
          </div>
        } @else if (mode() === 'layer') {
          <app-layer-view [model]="model()!" [layer]="layer()" [shown]="shown()" [nozzle]="following()" />
        } @else {
          <canvas #canvas tabindex="0" role="img" [attr.aria-label]="i18n.t('model.alt', { name: name() })" (keydown)="onKey($event)"></canvas>
        }
      </div>

      @if (model(); as m) {
        <div class="tools">
          <label class="field layers">
            <span>{{ i18n.t('job.layer', { current: layer(), total: m.layerEnds.length }) }}</span>
            <input type="range" min="1" [max]="m.layerEnds.length" [ngModel]="layer()" (ngModelChange)="pickLayer($event)" [disabled]="following()" />
          </label>
          @if (isPrinting()) {
            <button type="button" class="chip" [class.active]="following()" [attr.aria-pressed]="following()" [title]="i18n.t('tip.follow')" (click)="follow.set(!follow())">{{ i18n.t('model.follow') }}</button>
          }
          @if (mode() === '3d') {
            <label class="chip color">{{ i18n.t('model.color') }}<input type="color" [ngModel]="color()" (ngModelChange)="setColor($event)" /></label>
          }
          <button type="button" class="iconbtn" (click)="reset()" [title]="i18n.t('model.reset')" [attr.aria-label]="i18n.t('model.reset')"><span class="material-symbols-rounded">restart_alt</span></button>
        </div>
        @if (layout() === 'fill') { <p class="dim">{{ i18n.t(mode() === '3d' ? 'model.hint' : 'viewer.hint') }}</p> }
      }
  `,
  styles: `
    :host { display: grid; gap: 0.8rem; min-width: 0; }
    :host(.tile) .stage { height: auto; min-height: 0; aspect-ratio: 4 / 3; }
    :host(.fill) { height: 100%; grid-template-rows: minmax(0, 1fr); grid-auto-rows: auto; }
    :host(.fill) .stage { height: 100%; min-height: 0; }
    .stage { position: relative; display: grid; place-items: center; height: min(66vh, 760px); min-height: 280px; overflow: hidden; border-radius: var(--radius-sm); background: radial-gradient(circle at 50% 40%, var(--stage-0), var(--stage-1)); }
    canvas { position: absolute; inset: 0; width: 100%; height: 100%; cursor: grab; touch-action: none; }
    canvas:active { cursor: grabbing; }
    canvas:focus-visible { outline-offset: -3px; }
    progress { width: min(260px, 60vw); height: 10px; accent-color: var(--accent); }
    .tools { display: flex; flex-wrap: wrap; align-items: center; gap: 0.6rem; }
    .layers { flex: 1 1 180px; }
    .layers input { width: 100%; min-height: 28px; accent-color: var(--accent); }
    .color { display: inline-flex; align-items: center; gap: 0.5rem; }
    .color input { width: 28px; height: 24px; padding: 0; border: 0; background: none; cursor: pointer; }
    p { margin: 0; }

  `,
})
/** The 3D view with its controls. */
export class ModelViewComponent {
  private readonly guard = inject(PrintGuardService);
  private readonly store = inject(PrinterStore);
  protected readonly i18n = inject(I18nService);
  private readonly canvas = viewChild<ElementRef<HTMLCanvasElement>>('canvas');

  /** Path of a local file. */
  readonly path = input.required<string>();
  /** Changes when the file changes, e.g. after a new upload under the same name. */
  readonly version = input('');
  /** Turnable part, or one layer from above. */
  readonly mode = input<'3d' | 'layer'>('3d');
  /** 'card' is as tall as the camera next to it, 'fill' takes the height of its parent. */
  readonly layout = input<'card' | 'fill'>('card');
  readonly sizeText = output<string>();
  private readonly models = inject(ModelLoaderService);

  protected scene: ModelScene | null = null;
  protected readonly phase = signal<'load' | 'build'>('load');
  protected readonly percent = signal(0);
  protected readonly error = signal<TranslationKey | null>(null);
  protected readonly model = signal<GcodeModel | null>(null);
  protected readonly color = signal(savedColor());
  protected readonly follow = signal(true);
  private readonly layerView = viewChild(LayerViewComponent);
  private readonly picked = signal<number | null>(null);

  protected readonly name = computed(() => this.path().split('/').pop() ?? '');
  protected readonly isPrinting = computed(() => this.guard.jobInProgress() && this.store.job()?.file?.origin === 'local' && this.store.job()?.file?.path === this.path());
  protected readonly following = computed(() => this.isPrinting() && this.follow());

  /** Segments to draw in full. */
  protected readonly shown = computed(() => {
    const m = this.model();
    if (!m) return 0;
    if (this.following()) return countUpTo(m.offsets, this.store.progress()?.filepos ?? 0);
    return m.layerEnds[(this.picked() ?? m.layerEnds.length) - 1];
  });
  protected readonly layer = computed(() => {
    const m = this.model();
    if (!m) return 0;
    return this.following() ? Math.min(m.layerEnds.length, countUpTo(m.layerEnds, this.shown()) + 1) : this.picked() ?? m.layerEnds.length;
  });

  constructor() {
    effect(() => {
      const size = this.model()?.size;
      this.sizeText.emit(size ? this.i18n.t('model.size', { x: size.x.toFixed(1), y: size.y.toFixed(1), z: size.z.toFixed(1) }) : '');
    });

    effect((onCleanup) => {
      const path = this.path();
      this.version();
      this.model.set(null);
      this.picked.set(null);
      this.error.set(path ? null : 'model.failed');
      if (path) onCleanup(this.load(path));
    });

    afterRenderEffect((onCleanup) => {
      const canvas = this.canvas()?.nativeElement;
      const model = this.model();
      if (!canvas || !model) return;
      let scene: ModelScene;
      try {
        scene = new ModelScene(canvas, model);
      } catch {
        this.error.set('model.noWebgl');
        return;
      }
      this.scene = scene;
      const observer = new ResizeObserver(([entry]) => scene.resize(entry.contentRect.width, entry.contentRect.height));
      const { clientWidth, clientHeight } = canvas;
      scene.resize(clientWidth, clientHeight);
      scene.resetView();
      observer.observe(canvas);
      onCleanup(() => {
        observer.disconnect();
        scene.dispose();
        this.scene = null;
      });
    });

    // After the effect above, so the scene exists.
    afterRenderEffect(() => {
      this.canvas();
      this.scene?.setColor(this.color());
      this.scene?.show(this.shown(), this.following());
    });
  }

  protected reset() {
    this.scene?.resetView();
    this.layerView()?.reset();
  }

  protected pickLayer(value: number) {
    this.picked.set(Number(value));
  }

  protected setColor(value: string) {
    this.color.set(value);
    try {
      localStorage.setItem(COLOR_KEY, value);
    } catch {
      // storage blocked: kept until reload
    }
  }

  protected onKey(e: KeyboardEvent) {
    const turn = { ArrowLeft: [-0.15, 0], ArrowRight: [0.15, 0], ArrowUp: [0, 0.1], ArrowDown: [0, -0.1] }[e.key];
    if (!turn) return;
    e.preventDefault();
    this.scene?.rotate(turn[0], turn[1]);
  }

  /** Returns the function that stops it. */
  private load(path: string): () => void {
    this.phase.set('load');
    this.percent.set(0);
    const abort = new AbortController();
    const progress = (phase: 'load' | 'build', percent: number) => {
      this.phase.set(phase);
      this.percent.set(percent);
    };
    this.models.load(path, this.version(), abort.signal, progress).then(
      (model) => {
        if (abort.signal.aborted) return;
        if (model.count) this.model.set(model);
        else this.error.set(model.damagedLines ? 'model.unreadable' : 'model.empty');
      },
      (e: unknown) => {
        if (abort.signal.aborted) return;
        const forbidden = e instanceof HttpErrorResponse && e.status === 403;
        this.error.set(e instanceof ModelTooLargeError ? 'model.tooLarge' : forbidden ? 'model.forbidden' : 'model.failed');
      }
    );
    return () => abort.abort();
  }
}

function savedColor(): string {
  try {
    const saved = localStorage.getItem(COLOR_KEY);
    if (saved && /^#[0-9a-f]{6}$/i.test(saved)) return saved;
  } catch {
    // storage blocked
  }
  return DEFAULT_COLOR;
}
