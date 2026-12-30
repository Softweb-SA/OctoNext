import { OctoprintFile } from '../models/files.model';
import { en } from '../i18n/en';
import { de } from '../i18n/de';
import { el } from '../i18n/el';
import { es } from '../i18n/es';
import { fr } from '../i18n/fr';
import { ru } from '../i18n/ru';
import { countUpTo } from '../services/layers.service';
import { chartPaths, mergeSamples } from './chart';
import { flattenFiles, folderPaths, printTimeOf, searchRows, summarizeHistory, treeRows } from './files';
import { clamp, formatBytes, formatClock, formatShort } from './format';

const file = (path: string, more: Partial<OctoprintFile> = {}): OctoprintFile => ({ name: path.split('/').pop()!, path, type: 'machinecode', ...more });
const tree: OctoprintFile[] = [
  file('b.gcode', { date: 1, size: 5, prints: { success: 2, failure: 1, last: { date: 10, printTime: 100 } }, statistics: { averagePrintTime: { _default: 100 } } }),
  file('a.gcode', { date: 2, size: 1, gcodeAnalysis: { estimatedPrintTime: 60 } }),
  { name: 'toys', path: 'toys', type: 'folder', children: [file('toys/c.gco', { prints: { success: 1, last: { date: 20, printTime: 400 } }, statistics: { averagePrintTime: { _default: 400 } } }), file('toys/model.stl')] },
];

describe('files', () => {
  it('shows folders first and children only when expanded', () => {
    expect(treeRows(tree, new Set(), 'name').map((r) => r.path)).toEqual(['toys', 'a.gcode', 'b.gcode']);
    expect(treeRows(tree, new Set(['toys']), 'date').map((r) => `${r.depth}${r.path}`)).toEqual(['0toys', '1toys/c.gco', '0a.gcode', '0b.gcode']);
  });

  it('searches in all folders and ignores files that cannot be printed', () => {
    expect(searchRows(tree, 'C.G', 'name').map((r) => r.path)).toEqual(['a.gcode', 'b.gcode', 'toys/c.gco'].filter((p) => p.includes('c.g')));
    expect(flattenFiles(tree).length).toBe(3);
    expect(folderPaths(tree)).toEqual(['toys']);
  });

  it('prefers measured times and weighs the average by prints', () => {
    expect(printTimeOf(tree[0])).toEqual({ seconds: 100, measured: true });
    expect(printTimeOf(tree[1])).toEqual({ seconds: 60, measured: false });
    expect(summarizeHistory(tree)).toEqual({ last: { name: 'c.gco', date: 20, printTime: 400 }, averageSeconds: 200, count: 4 });
  });
});

describe('format', () => {
  it('formats times and sizes', () => {
    expect(formatClock(3725)).toBe('1:02:05');
    expect(formatClock(null)).toBe('0:00:00');
    expect([formatShort(59), formatShort(3725), formatShort(undefined)]).toEqual(['59s', '1h 2m', '']);
    expect([formatBytes(0), formatBytes(1023), formatBytes(1536), formatBytes(5 * 1024 ** 3)]).toEqual(['0 B', '1023 B', '1.5 KB', '5.0 GB']);
  });

  it('turns empty number fields into the minimum', () => {
    expect([clamp(null, 0, 300), clamp(NaN, 1, 5), clamp(999, 0, 300)]).toEqual([0, 1, 300]);
  });
});

describe('chart', () => {
  it('breaks the line where a value is missing and drops old samples', () => {
    const s = (time: number, tool: number | null) => ({ time, tool, toolTarget: 0, bed: 0, bedTarget: 0 });
    const c = chartPaths([s(-500, 90), s(0, 0), s(50, null), s(100, 45)], 100, 100, 100, 100);
    expect(c.max).toBe(50);
    expect(c.tool).toBe('M0.0 100.0M100.0 10.0');
  });

  it('joins the log of the server with live samples', () => {
    const s = (time: number) => ({ time, tool: 1, toolTarget: 0, bed: 0, bedTarget: 0 });
    const live = [s(60000), s(61000), s(62000)];
    expect(mergeSamples(live, [s(10000), s(50000), s(60500)], 45000).map((x) => x.time)).toEqual([50000, 60000, 62000]);
    expect(mergeSamples([], [], 1000)).toEqual([]);
  });
});

describe('layers', () => {
  it('counts the markers that were passed', () => {
    const offsets = [10, 20, 30];
    expect([5, 10, 25, 99].map((p) => countUpTo(offsets, p))).toEqual([0, 1, 2, 3]);
  });
});

describe('translations', () => {
  const all = { de, el, es, fr, ru };
  const names = (t: string) => (t.match(/\{\w+\}/g) ?? []).sort().join();

  it('use the same placeholders in every language', () => {
    for (const [language, texts] of Object.entries(all)) {
      for (const key of Object.keys(en) as (keyof typeof en)[]) expect(`${language} ${key} ${names(texts[key])}`).toBe(`${language} ${key} ${names(en[key])}`);
    }
  });

  it('contain no typographic dashes or middle dots', () => {
    expect([en, ...Object.values(all)].flatMap((d) => Object.values(d)).filter((t) => /[\u2013\u2014\u00b7\u0387]/.test(t))).toEqual([]);
  });
});
