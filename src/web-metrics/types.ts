export type MeasureOptions = { runs?: number; timeoutMs?: number };

export type SiteMetrics = {
  url: string;
  runs: number;
  lcpMs: { median: number; samples: number[] };
  cls: { median: number; samples: number[] };
  desktop: { loadMs: number };
  mobile: {
    viewportWidth: 320;
    horizontalScroll: boolean;
    smallTargets: {
      total: number;
      below24: number;
      below44: number;
      samples: string[];
    };
  };
};
