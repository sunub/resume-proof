import assert from "node:assert/strict";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { after, before, test } from "node:test";
import { measureSite } from "./index.ts";

const pages: Record<string, string> = {
  "/good": `<!doctype html><html><head><meta name="viewport" content="width=device-width"></head>
<body style="margin:0"><p style="max-width:100%;word-wrap:break-word">Hello responsive world</p>
<button style="width:48px;height:48px">A</button><button style="width:48px;height:48px">B</button></body></html>`,
  "/bad": `<!doctype html><html><body style="margin:0">
<div style="width:600px;height:20px;background:#ccc"></div>
<button style="width:16px;height:16px;padding:0">A</button>
<button style="width:16px;height:16px;padding:0">B</button></body></html>`,
  "/shift": `<!doctype html><html><body style="margin:0"><h1>Content</h1><p>Body text</p>
<script>setTimeout(() => {
  const block = document.createElement("div");
  block.style.height = "300px";
  document.body.insertBefore(block, document.body.firstChild);
}, 100);</script></body></html>`,
  "/sizes": `<!doctype html><html><body style="margin:0">
<button style="display:block;width:20px;height:20px;padding:0">a</button>
<button style="display:block;width:24px;height:24px;padding:0">b</button>
<button style="display:block;width:30px;height:30px;padding:0">c</button>
<button style="display:block;width:44px;height:44px;padding:0">d</button></body></html>`,
  "/static": `<!doctype html><html><body style="margin:0"><h1>Static</h1><p>Body text</p></body></html>`,
};

let server: Server;
let base: string;

before(async () => {
  server = createServer((req, res) => {
    const body = pages[req.url ?? ""];
    if (body === undefined) {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { "content-type": "text/html" }).end(body);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

after(async () => {
  await new Promise<void>((resolve) => server.close(() => resolve()));
});

test("good page has no horizontal scroll or small targets", { timeout: 30000 }, async () => {
  const metrics = await measureSite(`${base}/good`, { runs: 1 });
  assert.equal(metrics.mobile.horizontalScroll, false);
  assert.equal(metrics.mobile.smallTargets.below24, 0);
  assert.equal(metrics.mobile.viewportWidth, 320);
});

test("bad page scrolls horizontally and has small targets", { timeout: 30000 }, async () => {
  const metrics = await measureSite(`${base}/bad`, { runs: 1 });
  assert.equal(metrics.mobile.horizontalScroll, true);
  assert.ok(metrics.mobile.smallTargets.below24 >= 2);
  assert.ok(metrics.mobile.smallTargets.samples.length >= 2);
});

test("delayed layout shift is reflected in cls", { timeout: 30000 }, async () => {
  const metrics = await measureSite(`${base}/shift`, { runs: 1 });
  assert.ok(metrics.cls.median > 0.01);
});

test("static page has zero cls", { timeout: 30000 }, async () => {
  const metrics = await measureSite(`${base}/static`, { runs: 1 });
  assert.equal(metrics.cls.median, 0);
});

test("target size thresholds are exact at 24 and 44 px", { timeout: 30000 }, async () => {
  const metrics = await measureSite(`${base}/sizes`, { runs: 1 });
  assert.equal(metrics.mobile.smallTargets.total, 4);
  assert.equal(metrics.mobile.smallTargets.below24, 1);
  assert.equal(metrics.mobile.smallTargets.below44, 3);
  assert.equal(metrics.mobile.smallTargets.samples.length, 1);
});

test("runs defaults to 3", { timeout: 30000 }, async () => {
  const metrics = await measureSite(`${base}/static`);
  assert.equal(metrics.runs, 3);
  assert.equal(metrics.lcpMs.samples.length, 3);
  assert.equal(metrics.cls.samples.length, 3);
});

test("unreachable url rejects", { timeout: 30000 }, async () => {
  await assert.rejects(measureSite("http://127.0.0.1:1/", { runs: 1 }));
});
