import { Injectable, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { I18nService } from '../i18n/i18n.service';

@Injectable({ providedIn: 'root' })
export class FeedbackService {
  private readonly snackBar = inject(MatSnackBar);
  private readonly i18n = inject(I18nService);

  info(message: string) { this.show(message, 2500); }
  error(message: string) { this.show(message, 5000); }

  private show(message: string, duration: number) {
    this.snackBar.open(message, this.i18n.t('common.close'), { duration });
  }
}
