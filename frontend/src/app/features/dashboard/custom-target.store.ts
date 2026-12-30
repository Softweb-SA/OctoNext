import { Injectable, signal } from '@angular/core';
import { HEATER_LIMITS, Heater } from '../../core/services/heaters.service';
import { clamp } from '../../core/utils/format';

const KEY = 'octonext.preheat.custom';

/** The user's own temperatures, shared by the two temperature cards and the "Custom" preset. */
@Injectable({ providedIn: 'root' })
export class CustomTargetStore {
  readonly targets = signal<Record<Heater, number>>(load());

  set(heater: Heater, value: number | null) {
    this.targets.update((t) => ({ ...t, [heater]: Math.round(clamp(value, 0, HEATER_LIMITS[heater])) }));
    try {
      localStorage.setItem(KEY, JSON.stringify(this.targets()));
    } catch {
      // storage blocked: kept until reload
    }
  }
}

function load(): Record<Heater, number> {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');
    return { tool: clamp(saved.tool ?? 200, 0, HEATER_LIMITS.tool), bed: clamp(saved.bed ?? 60, 0, HEATER_LIMITS.bed) };
  } catch {
    return { tool: 200, bed: 60 };
  }
}
