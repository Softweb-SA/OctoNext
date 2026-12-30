import { Injectable, signal } from '@angular/core';

/** Which dashboard card fills the window. */
@Injectable({ providedIn: 'root' })
export class ExpandService {
  readonly open = signal<string | null>(null);

  toggle(name: string) { this.open.update((v) => (v === name ? null : name)); }
}
