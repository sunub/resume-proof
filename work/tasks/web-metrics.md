# Task: portfolio site metrics measured with Playwright
ALLOW: src/web-metrics/
SCENARIOS:

Create the feature folder `src/web-metrics/`. It may import only its own files, `src/shared/`, and external packages. `playwright` is already installed (Chromium is installed); import `chromium` from `playwright`. Do not modify package.json and do not add dependencies. Do not edit anything under tests/.

## API
`measureSite(url: string, options?: MeasureOptions): Promise<SiteMetrics>` in `measure-site.ts`, exported from `index.ts` with the types. `MeasureOptions = { runs?: number; timeoutMs?: number }` (defaults `runs = 3`, `timeoutMs = 30000`). `SiteMetrics`:
```
{
  url: string;
  runs: number;
  lcpMs: { median: number; samples: number[] };
  cls: { median: number; samples: number[] };
  desktop: { loadMs: number };
  mobile: {
    viewportWidth: 320;
    horizontalScroll: boolean;
    smallTargets: { total: number; below24: number; below44: number; samples: string[] };
  };
}
```
Behavior:
- Launch one headless Chromium per call (close it in a `finally`). Block navigation to nothing special; allow any http(s)/file URL.
- For `runs` times: new context at 1280x800, navigate with `waitUntil: "load"`, then wait for the page to settle for 500 ms, then read LCP and CLS with `PerformanceObserver` (`largest-contentful-paint` and `layout-shift` with `buffered: true`, ignoring layout shifts that have `hadRecentInput`); LCP is the last entry's `startTime`, CLS is the sum of shift values. Also record `loadMs` as `performance.timing`-free navigation duration: `performance.getEntriesByType("navigation")[0].duration`. Median over runs (median of an even count is the mean of the two middle values). If there are no LCP entries use 0.
- Mobile: one context at 320x640, `isMobile: false`. `horizontalScroll` is `document.documentElement.scrollWidth > document.documentElement.clientWidth`. Targets are visible elements matching `a[href], button, input:not([type=hidden]), select, textarea, [role=button], [role=link], [tabindex]:not([tabindex="-1"])`; use `getBoundingClientRect()` and skip elements with zero width or height. `below24` counts targets with width < 24 or height < 24 CSS px; `below44` counts width < 44 or height < 44. `samples` holds up to 5 short descriptors (`tag#id.class` truncated to 60 chars) of the below-24 targets.
- Throw an `Error` with a clear message when navigation fails or times out. Never leave the browser open.

## Tests (colocated, src/web-metrics/*.test.ts)
Serve fixture HTML from a local `node:http` server on port 0 created in the test (close it in `after`). Do not use the network. Fixtures (inline strings): a "good" page (responsive, buttons 48x48, text fits at 320 px) and a "bad" page (a 600px-wide fixed element so that horizontal scroll appears at 320 px, buttons 16x16). Assert good: `horizontalScroll === false`, `below24 === 0`; bad: `horizontalScroll === true`, `below24 >= 2`. A page with a delayed layout shift (insert a 300px block above content after 100 ms) gives `cls.median > 0.01`; a static page gives 0 CLS. `runs` default is 3 (assert `samples.length`). An unreachable URL (`http://127.0.0.1:1/`) rejects. Keep each test under 30 seconds; share one server across tests. Use `runs: 1` in most tests to keep it fast.
