import { DestroyRef, Directive, computed, effect, inject, input } from '@angular/core';
import { ExpandService } from '../../core/services/expand.service';

/** Lets a card fill the window and come back, without rebuilding what is inside (camera stream, 3D scene). */
@Directive({
  selector: '[appExpandable]',
  exportAs: 'expandable',
  host: { '[class.expanded]': 'open()', '(document:keydown.escape)': 'close()' },
})
export class ExpandableDirective {
  private readonly expand = inject(ExpandService);
  readonly name = input.required<string>({ alias: 'appExpandable' });
  readonly open = computed(() => this.expand.open() === this.name());

  constructor() {
    effect((onCleanup) => {
      if (!this.open()) return;
      document.body.style.overflow = 'hidden';
      onCleanup(() => { document.body.style.overflow = ''; });
    });
    inject(DestroyRef).onDestroy(() => this.close());
  }

  toggle() { this.expand.toggle(this.name()); }
  protected close() { if (this.open()) this.expand.open.set(null); }
}
