export interface TemperaturePoint {
  actual: number | null;
  target: number | null;
}

export interface TemperatureSnapshot {
  bed: TemperaturePoint;
  tool0: TemperaturePoint;
}

/** One point of the chart. Time in milliseconds. */
export interface TemperatureSample {
  time: number;
  tool: number | null;
  toolTarget: number | null;
  bed: number | null;
  bedTarget: number | null;
}
