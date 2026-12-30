import { Injectable, computed, signal } from '@angular/core';
import { JobInfo, JobProgress } from '../models/job.model';
import { PrinterResponse, PrinterStateInfo, RawTemperature } from '../models/printer.model';
import { TemperatureSample, TemperatureSnapshot } from '../models/temperature.model';
import { mergeSamples } from '../utils/chart';

export const HISTORY_MS = 12 * 3600 * 1000;
const MAX_LINES = 400;

/** What OctoPrint pushes in "current" and "history" messages. */
export interface CurrentMessage {
  state?: PrinterStateInfo;
  job?: JobInfo;
  progress?: JobProgress;
  currentZ?: number | null;
  temps?: RawTemperature[];
  logs?: string[];
}

/** Single place for everything known about the printer. */
@Injectable({ providedIn: 'root' })
export class PrinterStore {
  readonly state = signal<PrinterStateInfo>({ text: '', flags: {} });
  readonly job = signal<JobInfo | null>(null);
  readonly progress = signal<JobProgress | null>(null);
  readonly currentZ = signal<number | null>(null);
  readonly history = signal<TemperatureSample[]>([]);
  readonly terminalLines = signal<string[]>([]);
  readonly temperature = signal<TemperatureSnapshot>({ bed: { actual: null, target: null }, tool0: { actual: null, target: null } });

  readonly operational = computed(() => Boolean(this.state().flags['operational']));
  readonly printing = computed(() => Boolean(this.state().flags['printing']));
  readonly paused = computed(() => Boolean(this.state().flags['paused']));
  readonly jobName = computed(() => {
    const file = this.job()?.file;
    return file?.display || file?.name || file?.path || '';
  });

  /** After losing contact nothing is known, and unknown means locked (see PrintGuardService). */
  forgetState(text = '') {
    this.state.set({ text, flags: {} });
  }

  applyCurrent(m: CurrentMessage) {
    if (m.state) this.state.set(m.state);
    if (m.job) this.job.set(m.job);
    if (m.progress) this.progress.set(m.progress);
    if (m.currentZ !== undefined) this.currentZ.set(m.currentZ);
    if (m.temps?.length) this.addTemperatures(m.temps);
    if (m.logs?.length) this.terminalLines.update((lines) => [...lines, ...m.logs!].slice(-MAX_LINES));
  }

  /** The message sent once after connecting: replaces the log lines collected before a reconnect. */
  applyHistory(m: CurrentMessage) {
    this.terminalLines.set([]);
    this.applyCurrent(m);
  }

  applyPrinter(res: PrinterResponse) {
    if (res.state) this.state.set(res.state);
    if (res.temperature) this.addTemperatures([{ time: Date.now() / 1000, ...res.temperature }]);
  }

  addHistory(samples: TemperatureSample[]) {
    this.history.update((h) => mergeSamples(h, samples, HISTORY_MS));
  }

  private addTemperatures(temps: RawTemperature[]) {
    const samples = temps.map((t): TemperatureSample => ({
      time: (t.time ?? Date.now() / 1000) * 1000,
      tool: num(t.tool0?.actual),
      toolTarget: num(t.tool0?.target),
      bed: num(t.bed?.actual),
      bedTarget: num(t.bed?.target),
    }));
    const last = samples[samples.length - 1];
    const prev = this.temperature();
    this.temperature.set({
      tool0: { actual: last.tool ?? prev.tool0.actual, target: last.toolTarget ?? prev.tool0.target },
      bed: { actual: last.bed ?? prev.bed.actual, target: last.bedTarget ?? prev.bed.target },
    });
    this.addHistory(samples);
  }
}

function num(v: unknown): number | null {
  return typeof v === 'number' && Number.isFinite(v) ? v : null;
}
