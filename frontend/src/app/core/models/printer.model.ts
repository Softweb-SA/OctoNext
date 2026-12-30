export interface PrinterStateInfo {
  text: string;
  flags: Record<string, boolean>;
}

export interface RawTemperature {
  time?: number;
  bed?: { actual?: number | null; target?: number | null };
  tool0?: { actual?: number | null; target?: number | null };
}

export interface PrinterResponse {
  temperature?: RawTemperature & { history?: RawTemperature[] };
  state?: PrinterStateInfo;
}
