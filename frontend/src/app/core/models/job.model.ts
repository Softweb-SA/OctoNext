export interface JobFile {
  name?: string;
  path?: string;
  display?: string;
  origin?: string;
  size?: number;
  date?: number;
}

export interface JobInfo {
  file?: JobFile;
  estimatedPrintTime?: number | null;
  averagePrintTime?: number | null;
  lastPrintTime?: number | null;
  filament?: Record<string, { length?: number; volume?: number }>;
}

export interface JobProgress {
  completion?: number | null;
  filepos?: number | null;
  printTime?: number | null;
  printTimeLeft?: number | null;
  printTimeLeftOrigin?: string | null;
}

export interface JobResponse {
  job?: JobInfo;
  progress?: JobProgress;
  state?: string;
}
