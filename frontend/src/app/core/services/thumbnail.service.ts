import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { OctoprintFile } from '../models/files.model';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';
import { ConfigService } from './config.service';
import { ModelLoaderService } from './model-loader.service';
import { PrintGuardService } from './print-guard.service';

const WIDTH = 240;
const HEIGHT = 180;
const MAX_FILE = 20 * 1024 * 1024; // larger files would keep a Raspberry Pi and a phone busy for too long

/**
 * Pictures for the file list. Missing ones are drawn here, one file at a time, and stored on the server,
 * so every file is drawn only once. Rests during a print: the Raspberry Pi then has better things to do.
 */
@Injectable({ providedIn: 'root' })
export class ThumbnailService {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly config = inject(ConfigService);
  private readonly guard = inject(PrintGuardService);
  private readonly models = inject(ModelLoaderService);

  private readonly names = signal<Record<string, string> | null>(null);
  private readonly wanted = signal<OctoprintFile[]>([]);
  private readonly working = signal(false);
  private readonly done = new Set<string>();
  /** Files found to be damaged while drawing. They must not be printed. */
  readonly damaged = signal<ReadonlySet<string>>(new Set());

  private readonly ready = computed(() => this.names() !== null && !this.working() && !this.guard.jobInProgress() && this.auth.can('FILES_DOWNLOAD') && this.auth.can('FILES_UPLOAD'));

  constructor() {
    effect(() => {
      if (!this.ready()) return;
      const next = this.wanted().find((f) => !this.names()![f.path] && !this.done.has(key(f)) && (f.size ?? 0) <= MAX_FILE);
      if (next) untracked(() => void this.draw(next));
    });
  }

  /** Call after the file list was loaded. */
  refresh() {
    this.api.getThumbnails().subscribe({ next: (names) => this.names.set(names), error: () => undefined });
  }

  /** The files on screen, in the order they should get their picture. */
  want(files: OctoprintFile[]) {
    this.wanted.set(files);
  }

  url(path: string): string | null {
    const name = this.names()?.[path];
    return name ? this.config.url(`/plugin/octonext/thumbnails/${name}`) : null;
  }

  private async draw(file: OctoprintFile) {
    this.working.set(true);
    this.done.add(key(file)); // whatever happens, not again in this session
    try {
      const model = await this.models.load(file.path, version(file), new AbortController().signal);
      if (model.damagedLines) this.damaged.update((set) => new Set(set).add(file.path));
      if (model.count && !model.damagedLines) {
        const { ModelScene } = await import('../../features/model/model-scene');
        const canvas = document.createElement('canvas');
        const scene = new ModelScene(canvas, model);
        scene.resize(WIDTH, HEIGHT);
        scene.setColor('#b9b7b2');
        scene.resetView();
        const image = scene.snapshot().split(',')[1];
        scene.dispose();
        const { name } = await firstValueFrom(this.api.saveThumbnail(file.path, image));
        this.names.update((names) => ({ ...names, [file.path]: name }));
      }
    } catch {
      // no picture: the list shows the cube icon
    } finally {
      this.working.set(false);
    }
  }
}

const key = (f: OctoprintFile) => `${f.path}|${version(f)}`;
export const version = (f: { date?: number; size?: number }) => `${f.date}|${f.size}`;
