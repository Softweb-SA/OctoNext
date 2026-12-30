import { Injectable, computed, inject } from '@angular/core';
import { ModalService } from '../../shared/ui/modal.service';
import { I18nService } from '../i18n/i18n.service';
import { PrinterStore } from '../state/printer.store';

const ACTIVE_FLAGS = ['printing', 'pausing', 'resuming', 'cancelling', 'finishing'];

/** Protects a running print from accidental commands. */
@Injectable({ providedIn: 'root' })
export class PrintGuardService {
  private readonly store = inject(PrinterStore);
  private readonly modal = inject(ModalService);
  private readonly i18n = inject(I18nService);

  /** The machine is moving under job control. */
  readonly active = computed(() => ACTIVE_FLAGS.some((f) => this.store.state().flags[f]));
  /** A job exists, moving or paused. */
  readonly jobInProgress = computed(() => this.active() || this.store.paused());
  /** Same rule as the classic UI: jogging is allowed when idle or paused, never while unknown. */
  readonly motionLocked = computed(() => !this.store.operational() || this.active());

  /** Resolves true at once when no job is in progress, otherwise asks first. */
  confirm(action: string, consequence = this.i18n.t('guard.changes')): Promise<boolean> {
    if (!this.jobInProgress()) return Promise.resolve(true);
    return this.modal.confirm({
      title: this.i18n.t('guard.title'),
      body: `${this.i18n.t('guard.question', { action })} ${consequence}`,
      confirmText: action,
      cancelText: this.i18n.t('job.keepPrinting'),
      danger: true,
    });
  }
}
