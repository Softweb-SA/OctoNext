export interface GcodeAnalysis {
  estimatedPrintTime?: number;
  filament?: Record<string, { length?: number; volume?: number }>;
  dimensions?: { depth?: number; height?: number; width?: number };
}

export interface PrintHistoryEntry {
  timestamp?: number;
  printTime?: number;
  success?: boolean;
  printerProfile?: string;
}

export interface PrintsSummary {
  failure?: number;
  success?: number;
  last?: { date?: number; printTime?: number; success?: boolean };
}

export interface FileStatistics {
  averagePrintTime?: Record<string, number>;
  lastPrintTime?: Record<string, number>;
}

export interface OctoprintFile {
  name: string;
  path: string;
  type: string;
  display?: string;
  date?: number;
  size?: number;
  origin?: string;
  children?: OctoprintFile[];
  gcodeAnalysis?: GcodeAnalysis;
  statistics?: FileStatistics;
  history?: PrintHistoryEntry[];
  prints?: PrintsSummary;
}

export interface FilesResponse {
  files?: OctoprintFile[];
}
