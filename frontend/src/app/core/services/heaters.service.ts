import { Injectable, computed, inject, signal } from '@angular/core';
import { finalize } from 'rxjs/operators';
import { I18nService } from '../i18n/i18n.service';
import { ApiService } from './api.service';
import { PrinterStore } from '../state/printer.store';
import { AuthService } from './auth.service';
import { FeedbackService } from './feedback.service';
import { PrintGuardService } from './print-guard.service';

export type Heater = 'tool' | 'bed';
export const HEATER_LIMITS: Record<Heater, number> = { tool: 300, bed: 130 };
const GCODE: Record<Heater, string> = { tool: 'M104', bed: 'M140' };

/** Sends temperature and fan commands, asking first while a job is in progress. */
@Injectable({ providedIn: 'root' })
export class HeatersService {
  private readonly api = inject(ApiService);
  private readonly feedback = inject(FeedbackService);
  private readonly guard = inject(PrintGuardService);
  private readonly i18n = inject(I18nService);
  private readonly auth = inject(AuthService);
  private readonly store = inject(PrinterStore);
  private readonly busy = signal(false);
  readonly disabled = computed(() => this.busy() || !this.store.operational() || !this.auth.can('CONTROL'));

  setOne(heater: Heater, value: number) {
    const action = this.i18n.t(heater === 'tool' ? 'temp.setHotend' : 'temp.setBed', { value });
    return this.send(action, [`${GCODE[heater]} S${value}`], action);
  }

  apply(name: string, temps: Partial<Record<Heater, number>>) {
    const commands = (Object.keys(temps) as Heater[]).map((h) => `${GCODE[h]} S${temps[h]}`);
    return this.send(this.i18n.t('preheat.apply', { name }), commands, this.i18n.t('preheat.applied', { name }));
  }

  setFan(percent: number) {
    const action = this.i18n.t('control.setFan', { value: percent });
    return this.send(action, [`M106 S${Math.round(percent * 2.55)}`], action);
  }

  /** The caller confirms when idle; during a job this asks with a stronger warning. */
  allOff() {
    return this.send(this.i18n.t('preheat.heatersOff'), ['M104 S0', 'M140 S0', 'M106 S0'], this.i18n.t('preheat.cooling'), this.i18n.t('guard.ruins'));
  }

  private async send(action: string, commands: string[], done: string, consequence?: string) {
    if (!(await this.guard.confirm(action, consequence))) return;
    this.busy.set(true);
    this.api.sendGcode(...commands).pipe(finalize(() => this.busy.set(false))).subscribe({
      next: () => this.feedback.info(done),
      error: () => this.feedback.error(this.i18n.t('common.failed')),
    });
  }
}
