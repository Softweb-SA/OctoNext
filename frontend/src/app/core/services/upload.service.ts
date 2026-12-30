import { HttpErrorResponse, HttpEventType } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Subscription } from 'rxjs';
import { ModalService } from '../../shared/ui/modal.service';
import { I18nService } from '../i18n/i18n.service';
import { ApiService } from './api.service';
import { FeedbackService } from './feedback.service';

export interface UploadProgress {
  name: string;
  index: number;
  count: number;
  /** 0..100. At 100 the server is still storing the file. */
  percent: number;
  startedAt: number;
}

/** Uploads one file after the other, so a Raspberry Pi is not flooded. */
@Injectable({ providedIn: 'root' })
export class UploadService {
  private readonly api = inject(ApiService);
  private readonly feedback = inject(FeedbackService);
  private readonly i18n = inject(I18nService);
  private readonly modal = inject(ModalService);
  private request: Subscription | null = null;
  private finish: (() => void) | null = null;
  private cancelled = false;

  readonly progress = signal<UploadProgress | null>(null);

  /** Resolves when all files are done, failed or cancelled. */
  async upload(files: File[], folder: string): Promise<void> {
    if (this.progress()) return;
    this.cancelled = false;
    const startedAt = Date.now();
    for (const [i, file] of files.entries()) {
      if (this.cancelled) break;
      this.progress.set({ name: file.name, index: i + 1, count: files.length, percent: 0, startedAt });
      if ((await this.send(file, folder, false)) === 'exists' && (await this.askOverwrite(file.name))) await this.send(file, folder, true);
    }
    this.progress.set(null);
  }

  cancel() {
    this.cancelled = true;
    this.request?.unsubscribe();
    this.finish?.();
    this.feedback.info(this.i18n.t('upload.cancelled'));
  }

  private askOverwrite(name: string): Promise<boolean> {
    return this.modal.confirm({
      title: this.i18n.t('upload.existsTitle'),
      body: this.i18n.t('upload.existsBody', { name }),
      confirmText: this.i18n.t('upload.overwrite'),
      danger: true,
    });
  }

  private send(file: File, folder: string, overwrite: boolean): Promise<'exists' | void> {
    return new Promise((resolve) => {
      this.finish = resolve;
      this.request = this.api.uploadFile(file, folder, overwrite).subscribe({
        next: (e) => {
          if (e.type === HttpEventType.UploadProgress && e.total) {
            const percent = Math.round((100 * e.loaded) / e.total);
            this.progress.update((p) => p && { ...p, percent });
          }
        },
        error: (e: HttpErrorResponse) => {
          if (e.status === 409 && !overwrite) return resolve('exists');
          this.feedback.error(this.i18n.t(e.status === 409 ? 'upload.inUse' : 'upload.failed', { name: file.name }));
          resolve();
        },
        complete: () => {
          this.feedback.info(this.i18n.t('upload.done', { name: file.name }));
          resolve();
        },
      });
    });
  }
}
