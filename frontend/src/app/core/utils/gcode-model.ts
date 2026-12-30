/** What a G-code file prints: one straight bead of plastic per segment, in print order. */
export interface GcodeModel {
  count: number;
  /** STRIDE numbers per segment: x1, y1, x2, y2, z of the top, width, height. */
  segments: Float32Array;
  /** Position in the file where each segment ends. Compared with the progress of a running print. */
  offsets: Uint32Array;
  /** Number of segments up to and including each layer. */
  layerEnds: number[];
  size: { x: number; y: number; z: number };
  center: { x: number; y: number };
  /** Lines that no slicer writes, usually from a failing SD card. Such a file must not be printed. */
  damagedLines: number;
}

export const STRIDE = 7;
export class ModelTooLargeError extends Error {}

const FILAMENT_AREA = Math.PI * (1.75 / 2) ** 2; // HARDCODED: 1.75 mm filament, only used for the drawn line width
const MAX_SEGMENTS = 700_000; // what a phone can still draw
const CHUNK_MS = 24;
const LAYER = /^;\s?(?:LAYER:\s*-?\d|LAYER_CHANGE|CHANGE_LAYER|layer \d+,)/;
const TYPE = /^;\s?(?:TYPE|FEATURE):\s*(.+)/;
const NOT_PART = /skirt|brim|prime|wipe|custom/i;
const HIDDEN_INSIDE = /fill|inner|^internal|^perimeter$/i;

/** Reads the file in slices, so the page stays responsive. */
export async function parseGcode(text: string, onProgress: (fraction: number) => void = () => undefined, cancelled: () => boolean = () => false): Promise<GcodeModel | null> {
  const builder = new Builder();
  let pos = 0;
  let pause = performance.now() + CHUNK_MS;
  for (let line = 0; pos < text.length; line++) {
    let end = text.indexOf('\n', pos);
    if (end < 0) end = text.length;
    builder.line(text.slice(pos, end), end);
    pos = end + 1;
    if (line % 2000 === 0 && performance.now() > pause) {
      onProgress(pos / text.length);
      await new Promise((r) => setTimeout(r));
      if (cancelled()) return null;
      pause = performance.now() + CHUNK_MS;
    }
  }
  return builder.finish();
}

class Builder {
  private x = 0;
  private y = 0;
  private z = 0;
  private e = 0;
  private relative = false;
  private relativeE = false;
  private scale = 1;

  private data = new Float32Array(STRIDE * 65536);
  private offsets = new Uint32Array(65536);
  private inside = new Uint8Array(65536);
  private count = 0;
  private layerEnds: number[] = [];

  private marked = false; // the slicer marks its layers, so height changes (Z hop) do not start one
  private newLayer = true;
  private layerZ = 0;
  private height = 0.2;
  private givenHeight = 0;
  private width = 0.4; // of the last move long enough to tell
  private skip = false;
  private isInside = false;
  private damagedLines = 0;

  line(raw: string, end: number) {
    if (raw.charCodeAt(0) === 59 /* ; */) return this.comment(raw);
    const code = raw.split(';', 1)[0].trim();
    if (!code) return;
    if (/^M11[78]/i.test(code)) return; // free text for the display
    const words = code.toUpperCase().match(/[A-Z][-+]?\d*\.?\d*/g);
    if (!words || !/^[\x20-\x7e\t]*$/.test(code) || (/^G[0-3]\s/i.test(code) && words.join('').length !== code.replace(/\s+/g, '').length)) {
      this.damagedLines++;
      return;
    }
    const v: Partial<Record<string, number>> = {};
    for (let i = 1; i < words.length; i++) v[words[i][0]] = Number(words[i].slice(1));
    switch (words[0]) {
      case 'G0': case 'G00': case 'G1': case 'G01': return this.move(v, end);
      case 'G2': case 'G02': return this.arc(v, end, true);
      case 'G3': case 'G03': return this.arc(v, end, false);
      case 'G20': this.scale = 25.4; return;
      case 'G21': this.scale = 1; return;
      case 'G28': this.x = this.y = this.z = 0; return;
      case 'G90': this.relative = this.relativeE = false; return;
      case 'G91': this.relative = this.relativeE = true; return;
      case 'M82': this.relativeE = false; return;
      case 'M83': this.relativeE = true; return;
      case 'G92':
        this.x = this.at(v['X'], this.x, false);
        this.y = this.at(v['Y'], this.y, false);
        this.z = this.at(v['Z'], this.z, false);
        this.e = this.at(v['E'], this.e, false);
        return;
    }
  }

  finish(): GcodeModel {
    if (this.count) this.layerEnds.push(this.count);
    if (this.count > MAX_SEGMENTS) this.dropInside();
    if (this.count > MAX_SEGMENTS) throw new ModelTooLargeError();
    let [x1, y1, x2, y2, z] = [Infinity, Infinity, -Infinity, -Infinity, 0];
    const d = this.data;
    for (let i = 0; i < this.count * STRIDE; i += STRIDE) {
      x1 = Math.min(x1, d[i], d[i + 2]); x2 = Math.max(x2, d[i], d[i + 2]);
      y1 = Math.min(y1, d[i + 1], d[i + 3]); y2 = Math.max(y2, d[i + 1], d[i + 3]);
      z = Math.max(z, d[i + 4]);
    }
    if (!this.count) x1 = y1 = x2 = y2 = 0;
    return {
      count: this.count,
      segments: d.slice(0, this.count * STRIDE),
      offsets: this.offsets.slice(0, this.count),
      layerEnds: this.layerEnds,
      size: { x: x2 - x1, y: y2 - y1, z },
      center: { x: (x1 + x2) / 2, y: (y1 + y2) / 2 },
      damagedLines: this.damagedLines,
    };
  }

  private comment(raw: string) {
    if (LAYER.test(raw)) {
      if (!this.marked) {
        // Everything before the first layer is the slicer's start code: heating, priming.
        this.marked = true;
        this.count = 0;
        this.layerEnds = [];
        this.layerZ = 0;
      } else if (this.count > (this.layerEnds.at(-1) ?? 0)) {
        this.layerEnds.push(this.count);
      }
      this.newLayer = true;
      return;
    }
    const type = TYPE.exec(raw)?.[1];
    if (type) {
      this.skip = NOT_PART.test(type);
      this.isInside = HIDDEN_INSIDE.test(type);
    } else if (raw.startsWith(';HEIGHT:')) {
      this.givenHeight = Number(raw.slice(8)) || 0;
    }
  }

  private at(value: number | undefined, current: number, relative: boolean): number {
    if (value === undefined || !Number.isFinite(value)) return current;
    return relative ? current + value * this.scale : value * this.scale;
  }

  private move(v: Partial<Record<string, number>>, end: number) {
    const { x, y, e } = this;
    this.x = this.at(v['X'], x, this.relative);
    this.y = this.at(v['Y'], y, this.relative);
    this.z = this.at(v['Z'], this.z, this.relative);
    this.e = this.at(v['E'], e, this.relativeE);
    if (this.e > e) this.bead(x, y, this.x, this.y, this.e - e, end);
  }

  private arc(v: Partial<Record<string, number>>, end: number, clockwise: boolean) {
    const { x, y, e } = this;
    const cx = x + (v['I'] ?? 0) * this.scale;
    const cy = y + (v['J'] ?? 0) * this.scale;
    this.x = this.at(v['X'], x, this.relative);
    this.y = this.at(v['Y'], y, this.relative);
    this.z = this.at(v['Z'], this.z, this.relative);
    this.e = this.at(v['E'], e, this.relativeE);
    const extruded = this.e - e;
    if (extruded <= 0) return;
    const r = Math.hypot(x - cx, y - cy);
    const from = Math.atan2(y - cy, x - cx);
    let sweep = Math.atan2(this.y - cy, this.x - cx) - from;
    if (clockwise && sweep >= -1e-6) sweep -= 2 * Math.PI;
    if (!clockwise && sweep <= 1e-6) sweep += 2 * Math.PI;
    const steps = Math.min(180, Math.max(1, Math.ceil(Math.max(Math.abs(sweep) * r, Math.abs(sweep) * 6))));
    let [px, py] = [x, y];
    for (let i = 1; i <= steps; i++) {
      const a = from + (sweep * i) / steps;
      const [nx, ny] = i === steps ? [this.x, this.y] : [cx + r * Math.cos(a), cy + r * Math.sin(a)];
      this.bead(px, py, nx, ny, extruded / steps, end);
      [px, py] = [nx, ny];
    }
  }

  private bead(x1: number, y1: number, x2: number, y2: number, filament: number, end: number) {
    const length = Math.hypot(x2 - x1, y2 - y1);
    if (this.skip || length < 0.01) return;
    if (this.marked ? this.newLayer : Math.abs(this.z - this.layerZ) > 0.02) this.startLayer();
    const height = this.givenHeight || this.height;
    let width = Math.min(3, Math.max(0.2, (filament * FILAMENT_AREA) / (length * height)));
    // Coordinates are rounded, so the width of a tiny move can come out many times too large and would stick out as a block.
    if (length < 0.2) width = Math.min(width, this.width);
    else this.width = width;
    if (this.extendLast(x1, y1, x2, y2, width, end)) return;
    if (this.count === this.offsets.length) this.grow();
    this.data.set([x1, y1, x2, y2, this.z, width, height], this.count * STRIDE);
    this.offsets[this.count] = end;
    this.inside[this.count++] = Number(this.isInside);
  }

  private startLayer() {
    const height = this.z - this.layerZ;
    if (height > 0.03 && height < 2) this.height = height;
    if (!this.marked && this.count > (this.layerEnds.at(-1) ?? 0)) this.layerEnds.push(this.count);
    this.layerZ = this.z;
    this.newLayer = false;
  }

  /** Curves come as many tiny moves; those that continue in a line become one bead. */
  private extendLast(x1: number, y1: number, x2: number, y2: number, width: number, end: number): boolean {
    if (this.count <= (this.layerEnds.at(-1) ?? 0)) return false;
    const i = (this.count - 1) * STRIDE;
    const d = this.data;
    if (Math.abs(d[i + 2] - x1) > 0.001 || Math.abs(d[i + 3] - y1) > 0.001 || d[i + 4] !== Math.fround(this.z)) return false;
    if (Math.abs(d[i + 5] - width) > 0.08 || this.inside[this.count - 1] !== Number(this.isInside)) return false;
    const [ax, ay, bx, by] = [x1 - d[i], y1 - d[i + 1], x2 - d[i], y2 - d[i + 1]];
    const total = Math.hypot(bx, by);
    if (ax * (x2 - x1) + ay * (y2 - y1) <= 0 || Math.abs(ax * by - ay * bx) / total > 0.01) return false;
    d[i + 2] = x2;
    d[i + 3] = y2;
    this.offsets[this.count - 1] = end;
    return true;
  }

  private grow() {
    const [d, o, s] = [this.data, this.offsets, this.inside];
    (this.data = new Float32Array(d.length * 2)).set(d);
    (this.offsets = new Uint32Array(o.length * 2)).set(o);
    (this.inside = new Uint8Array(s.length * 2)).set(s);
  }

  /** Very large files: infill and inner walls are not visible from outside. */
  private dropInside() {
    let to = 0;
    let layer = 0;
    const ends = [...this.layerEnds];
    for (let i = 0; i <= this.count; i++) {
      while (layer < ends.length && ends[layer] === i) this.layerEnds[layer++] = to;
      if (i === this.count || this.inside[i]) continue;
      this.data.copyWithin(to * STRIDE, i * STRIDE, (i + 1) * STRIDE);
      this.offsets[to++] = this.offsets[i];
    }
    this.count = to;
  }
}
