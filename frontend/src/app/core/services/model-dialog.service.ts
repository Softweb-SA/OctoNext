import { Injectable, signal } from '@angular/core';

/** The file whose 3D view is open over the page, or null. */
@Injectable({ providedIn: 'root' })
export class ModelDialogService {
  readonly file = signal<{ path: string; name: string; version: string } | null>(null);
}
