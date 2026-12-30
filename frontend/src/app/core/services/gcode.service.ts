import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';
import { finalize } from 'rxjs/operators';
import { I18nService } from '../i18n/i18n.service';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';
import { FeedbackService } from './feedback.service';
import { PrintGuardService } from './print-guard.service';

export type Axis = 'x' | 'y' | 'z';

/** Motion commands. Never sends while the machine is moving under job control. */
@Injectable({ providedIn: 'root' })
export class GcodeService {
  private readonly api = inject(ApiService);
  private readonly auth = inject(AuthService);
  private readonly feedback = inject(FeedbackService);
  private readonly guard = inject(PrintGuardService);
  private readonly i18n = inject(I18nService);

  private readonly busy = signal(false);
  readonly locked = computed(() => this.guard.motionLocked() || !this.auth.can('CONTROL'));
  readonly disabled = computed(() => this.busy() || this.locked());

  /** Speed in mm/min. */
  move(axes: Partial<Record<Axis, number>>, speed: number) {
    const moves = Object.entries(axes).map(([axis, v]) => [axis, Math.round(v * 100) / 100] as const).filter(([, v]) => Math.abs(v) >= 0.05);
    if (moves.length) this.send(() => this.api.jog(Object.fromEntries(moves), speed));
  }

  extrude(amount: number, speed: number) {
    this.send(() => this.api.extrude(amount, speed), true);
  }

  /** Homing during a pause moves the nozzle into the part. */
  async home() {
    if (await this.guard.confirm(this.i18n.t('control.home'), this.i18n.t('guard.ruins'))) this.send(() => this.api.home(), true);
  }

  /** The caller confirms when idle; during a pause this asks with a stronger warning. */
  async motorsOff() {
    if (await this.guard.confirm(this.i18n.t('control.motorsOff'), this.i18n.t('guard.ruins'))) this.send(() => this.api.sendGcode('M84'), true);
  }

  private send(request: () => Observable<unknown>, announce = false) {
    if (this.disabled()) return;
    this.busy.set(true);
    request().pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => announce && this.feedback.info(this.i18n.t('control.sent')),
      error: () => this.feedback.error(this.i18n.t('common.failed')),
    });
  }
}

/**
 * Distance for one joystick tick. Not more than the machine can travel until the next tick,
 * otherwise moves queue up in the printer and go on after the stick is released.
 */
export function tickDistance(deflection: number, step: number, speed: number, tickMs: number): number {
  const reachable = (speed / 60) * (tickMs / 1000);
  return deflection * Math.min(step, reachable);
}
