import { HttpEventType } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { GcodeModel, parseGcode } from '../utils/gcode-model';
import { ApiService } from './api.service';

export type LoadProgress = (phase: 'load' | 'build', percent: number) => void;

/** Fetches a G-code file and turns it into a model. Remembers the last one, so changing pages costs nothing. */
@Injectable({ providedIn: 'root' })
export class ModelLoaderService {
  private readonly api = inject(ApiService);
  private last: { key: string; model: GcodeModel } | null = null;

  /** Rejects with HttpErrorResponse, ModelTooLargeError or the abort reason. */
  async load(path: string, version: string, signal: AbortSignal, progress: LoadProgress = () => undefined): Promise<GcodeModel> {
    const key = `${path}|${version}`;
    if (this.last?.key === key) return this.last.model;
    const text = await this.download(path, signal, progress);
    const model = await parseGcode(text, (f) => progress('build', Math.round(f * 100)), () => signal.aborted);
    if (!model) throw signal.reason;
    this.last = { key, model };
    return model;
  }

  private download(path: string, signal: AbortSignal, progress: LoadProgress): Promise<string> {
    return new Promise((resolve, reject) => {
      const request = this.api.downloadGcode(path).subscribe({
        next: (e) => {
          if (e.type === HttpEventType.DownloadProgress && e.total) progress('load', Math.round((100 * e.loaded) / e.total));
          if (e.type === HttpEventType.Response) resolve(e.body ?? '');
        },
        error: reject,
      });
      signal.addEventListener('abort', () => {
        request.unsubscribe();
        reject(signal.reason);
      });
    });
  }
}
