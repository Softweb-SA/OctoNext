import { OctoprintFile } from '../models/files.model';

export type SortKey = 'name' | 'date' | 'size' | 'time';

export interface FolderRow { kind: 'folder'; path: string; name: string; depth: number; expanded: boolean; childCount: number; }
export interface FileRow { kind: 'file'; path: string; name: string; depth: number; data: OctoprintFile; }
export type Row = FolderRow | FileRow;

export const isFolder = (n: OctoprintFile) => n.type === 'folder';
export const isPrintable = (n: OctoprintFile) => !isFolder(n) && /\.(gcode|gco|g)$/i.test(n.path || n.name);
const label = (n: OctoprintFile) => n.display || n.name;

/** Every printable file, at any depth. */
export function flattenFiles(nodes: OctoprintFile[]): OctoprintFile[] {
  return nodes.flatMap((n) => (isFolder(n) ? flattenFiles(n.children ?? []) : isPrintable(n) ? [n] : []));
}

export function folderPaths(nodes: OctoprintFile[]): string[] {
  return nodes.filter(isFolder).flatMap((n) => [n.path, ...folderPaths(n.children ?? [])]).sort();
}

/** Real time of earlier prints when known, otherwise the estimate. */
export function printTimeOf(file: OctoprintFile): { seconds: number; measured: boolean } | null {
  const stats = file.statistics?.lastPrintTime ?? file.statistics?.averagePrintTime ?? {};
  const measured = Object.values(stats).find(Number.isFinite) ?? file.prints?.last?.printTime;
  if (measured) return { seconds: measured, measured: true };
  const estimate = file.gcodeAnalysis?.estimatedPrintTime;
  return estimate ? { seconds: estimate, measured: false } : null;
}

function compareFiles(key: SortKey): (a: OctoprintFile, b: OctoprintFile) => number {
  switch (key) {
    case 'name': return (a, b) => label(a).localeCompare(label(b));
    case 'size': return (a, b) => (b.size ?? 0) - (a.size ?? 0);
    case 'time': return (a, b) => (printTimeOf(b)?.seconds ?? 0) - (printTimeOf(a)?.seconds ?? 0);
    case 'date': return (a, b) => (b.date ?? 0) - (a.date ?? 0);
  }
}

const fileRow = (data: OctoprintFile, depth: number): FileRow => ({ kind: 'file', path: data.path, name: label(data), depth, data });

/** Visible rows of the tree: folders first, then files, children only below expanded folders. */
export function treeRows(nodes: OctoprintFile[], expanded: ReadonlySet<string>, key: SortKey, depth = 0): Row[] {
  const folders = nodes.filter(isFolder).sort((a, b) => label(a).localeCompare(label(b)));
  const files = nodes.filter(isPrintable).sort(compareFiles(key));
  return [
    ...folders.flatMap((n): Row[] => {
      const children = n.children ?? [];
      const open = expanded.has(n.path);
      return [
        { kind: 'folder', path: n.path, name: label(n), depth, expanded: open, childCount: flattenFiles(children).length },
        ...(open ? treeRows(children, expanded, key, depth + 1) : []),
      ];
    }),
    ...files.map((f) => fileRow(f, depth)),
  ];
}

export function searchRows(nodes: OctoprintFile[], query: string, key: SortKey): Row[] {
  const q = query.toLowerCase();
  return flattenFiles(nodes)
    .filter((f) => `${f.path} ${label(f)}`.toLowerCase().includes(q))
    .sort(compareFiles(key))
    .map((f) => fileRow(f, 0));
}

export interface PrintHistorySummary { last: { name: string; date: number; printTime: number } | null; averageSeconds: number; count: number; }

export function summarizeHistory(nodes: OctoprintFile[]): PrintHistorySummary {
  let last: PrintHistorySummary['last'] = null;
  let count = 0;
  let total = 0;
  let weight = 0;
  for (const f of flattenFiles(nodes)) {
    const { success = 0, failure = 0, last: l } = f.prints ?? {};
    count += success + failure;
    if (l?.date && l.printTime && l.date > (last?.date ?? 0)) last = { name: label(f), date: l.date, printTime: l.printTime };
    for (const v of Object.values(f.statistics?.averagePrintTime ?? {})) {
      if (Number.isFinite(v) && success > 0) {
        total += v * success;
        weight += success;
      }
    }
  }
  return { last, averageSeconds: weight ? total / weight : 0, count };
}
