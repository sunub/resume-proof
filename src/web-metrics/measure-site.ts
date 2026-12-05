import { type Browser, chromium } from "playwright";
import type { MeasureOptions, SiteMetrics } from "./types.ts";

const SETTLE_MS = 500;

const READ_VITALS = `new Promise((resolve) => {
  let lcp = 0;
  let cls = 0;
  new PerformanceObserver((list) => {
    const entries = list.getEntries();
    if (entries.length > 0) lcp = entries[entries.length - 1].startTime;
  }).observe({ type: "largest-contentful-paint", buffered: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (!entry.hadRecentInput) cls += entry.value;
    }
  }).observe({ type: "layout-shift", buffered: true });
  setTimeout(() => {
    resolve({
      lcp,
      cls,
      loadMs: performance.getEntriesByType("navigation")[0].duration,
    });
  }, 100);
})`;

const READ_MOBILE = `(() => {
  const selector = 'a[href], button, input:not([type=hidden]), select, textarea, [role=button], [role=link], [tabindex]:not([tabindex="-1"])';
  const describe = (el) => {
    const id = el.id ? "#" + el.id : "";
    const cls = typeof el.className === "string" && el.className.trim()
      ? "." + el.className.trim().split(/\\s+/).join(".")
      : "";
    return (el.tagName.toLowerCase() + id + cls).slice(0, 60);
  };
  let total = 0;
  let below24 = 0;
  let below44 = 0;
  const samples = [];
  for (const el of document.querySelectorAll(selector)) {
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    total += 1;
    if (rect.width < 44 || rect.height < 44) below44 += 1;
    if (rect.width < 24 || rect.height < 24) {
      below24 += 1;
      if (samples.length < 5) samples.push(describe(el));
    }
  }
  return {
    horizontalScroll:
      document.documentElement.scrollWidth > document.documentElement.clientWidth,
    total,
    below24,
    below44,
    samples,
  };
})()`;

type Vitals = { lcp: number; cls: number; loadMs: number };
type MobileReading = {
  horizontalScroll: boolean;
  total: number;
  below24: number;
  below44: number;
  samples: string[];
};

function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length === 0) return 0;
  if (sorted.length % 2 === 1) return sorted[mid] as number;
  return ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2;
}

async function navigate(
  browser: Browser,
  url: string,
  timeoutMs: number,
  viewport: { width: number; height: number },
) {
  const context = await browser.newContext({ viewport, isMobile: false });
  const page = await context.newPage();
  try {
    await page.goto(url, { waitUntil: "load", timeout: timeoutMs });
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    throw new Error(`Failed to load ${url}: ${reason}`);
  }
  await page.waitForTimeout(SETTLE_MS);
  return { context, page };
}

export async function measureSite(
  url: string,
  options: MeasureOptions = {},
): Promise<SiteMetrics> {
  const runs = options.runs ?? 3;
  const timeoutMs = options.timeoutMs ?? 30000;
  const browser = await chromium.launch({ headless: true });
  try {
    const vitals: Vitals[] = [];
    for (let i = 0; i < runs; i += 1) {
      const { context, page } = await navigate(browser, url, timeoutMs, {
        width: 1280,
        height: 800,
      });
      try {
        vitals.push((await page.evaluate(READ_VITALS)) as Vitals);
      } finally {
        await context.close();
      }
    }

    const mobile = await navigate(browser, url, timeoutMs, {
      width: 320,
      height: 640,
    });
    let reading: MobileReading;
    try {
      reading = (await mobile.page.evaluate(READ_MOBILE)) as MobileReading;
    } finally {
      await mobile.context.close();
    }

    return {
      url,
      runs,
      lcpMs: {
        median: median(vitals.map((v) => v.lcp)),
        samples: vitals.map((v) => v.lcp),
      },
      cls: {
        median: median(vitals.map((v) => v.cls)),
        samples: vitals.map((v) => v.cls),
      },
      desktop: { loadMs: median(vitals.map((v) => v.loadMs)) },
      mobile: {
        viewportWidth: 320,
        horizontalScroll: reading.horizontalScroll,
        smallTargets: {
          total: reading.total,
          below24: reading.below24,
          below44: reading.below44,
          samples: reading.samples,
        },
      },
    };
  } finally {
    await browser.close();
  }
}
