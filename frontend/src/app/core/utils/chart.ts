import { TemperatureSample } from '../models/temperature.model';

export interface ChartPaths { tool: string; toolTarget: string; bed: string; bedTarget: string; ticks: number[]; max: number; }

const STEP_MS = 5000;
const GAP_MS = 2 * 60 * 1000;

/** In order of time, thinned out to one every five seconds. The newest one always stays. */
export function mergeSamples(a: TemperatureSample[], b: TemperatureSample[], keepMs: number): TemperatureSample[] {
  const all = [...a, ...b].sort((x, y) => x.time - y.time);
  const newest = all[all.length - 1]?.time ?? 0;
  let last = -Infinity;
  return all.filter((s, i) => {
    if (s.time < newest - keepMs || (s.time - last < STEP_MS && i < all.length - 1)) return false;
    last = s.time;
    return true;
  });
}

/** SVG paths for a 0..width by 0..height drawing. Missing values and times without contact leave a gap. */
export function chartPaths(samples: TemperatureSample[], end: number, windowMs: number, width: number, height: number): ChartPaths {
  const visible = samples.filter((s) => s.time >= end - windowMs && s.time <= end);
  const highest = Math.max(45, ...visible.flatMap((s) => [s.tool, s.toolTarget, s.bed, s.bedTarget].map((v) => v ?? 0)));
  const max = Math.ceil((highest + 5) / 50) * 50;
  const line = (pick: (s: TemperatureSample) => number | null) => {
    let d = '';
    let pen = 'M';
    let last = 0;
    for (const s of visible) {
      const v = pick(s);
      if (v === null) { pen = 'M'; continue; }
      if (s.time - last > GAP_MS) pen = 'M';
      last = s.time;
      const x = width * (1 - (end - s.time) / windowMs);
      d += `${pen}${x.toFixed(1)} ${(height * (1 - v / max)).toFixed(1)}`;
      pen = 'L';
    }
    return d;
  };
  return {
    tool: line((s) => s.tool),
    toolTarget: line((s) => s.toolTarget),
    bed: line((s) => s.bed),
    bedTarget: line((s) => s.bedTarget),
    ticks: Array.from({ length: max / 50 + 1 }, (_, i) => i * 50),
    max,
  };
}
