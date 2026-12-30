export interface TimelapseFile {
  name: string;
  bytes: number;
  date: string;
  url: string;
}

export interface UnrenderedTimelapse {
  name: string;
  bytes: number;
  date: string;
  processing: boolean;
}

export type TimelapseType = 'off' | 'timed' | 'zchange';

export interface TimelapseConfig {
  type: TimelapseType;
  interval?: number;
  fps?: number;
  postRoll?: number;
  retractionZHop?: number;
  minDelay?: number;
}

export interface TimelapseResponse {
  config: TimelapseConfig;
  enabled: boolean;
  files: TimelapseFile[];
  unrendered?: UnrenderedTimelapse[];
}
