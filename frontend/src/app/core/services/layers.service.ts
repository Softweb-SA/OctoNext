import { Injectable, computed, effect, inject, signal } from '@angular/core';
import { PrinterStore } from '../state/printer.store';
import { ApiService } from './api.service';

/** Current layer, from the file position and the layer list of the plugin (octoprint_octonext/layers.py). */
@Injectable({ providedIn: 'root' })
export class LayersService {
  private readonly api = inject(ApiService);
  private readonly store = inject(PrinterStore);
  private readonly offsets = signal<number[]>([]);
  private readonly path = computed(() => (this.store.job()?.file?.origin === 'local' ? this.store.job()?.file?.path : null) ?? null);
  /** Changes when the same path is uploaded again. */
  private readonly fileVersion = computed(() => `${this.store.job()?.file?.date} ${this.store.job()?.file?.size}`);

  readonly layer = computed(() => {
    const total = this.offsets().length;
    const position = this.store.progress()?.filepos;
    return total && position ? { current: countUpTo(this.offsets(), position), total } : null;
  });

  constructor() {
    effect((onCleanup) => {
      const path = this.path();
      this.fileVersion();
      this.offsets.set([]);
      if (!path) return;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const load = () => {
        this.api.getLayers().subscribe({
          next: (res) => {
            if (res.path !== path) return;
            if (res.ready) this.offsets.set(res.offsets);
            else timer = setTimeout(load, 2000);
          },
          error: () => undefined, // layers are a bonus; the page works without them
        });
      };
      load();
      onCleanup(() => clearTimeout(timer));
    });
  }
}

/** How many sorted offsets are at or before the position. */
export function countUpTo(offsets: ArrayLike<number>, position: number): number {
  let low = 0;
  let high = offsets.length;
  while (low < high) {
    const mid = (low + high) >> 1;
    if (offsets[mid] <= position) low = mid + 1;
    else high = mid;
  }
  return low;
}
