import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import { promisify } from "node:util";
import { after, before, test } from "node:test";
import type { SiteMetrics } from "../../src/web-metrics/index.ts";
import { UsageError } from "../io.ts";
import { run } from "./metrics-web.ts";

const execFileAsync = promisify(execFile);

let server: Server;
let base: string;

before(async () => {
  server = createServer((_request, response) => {
    response.setHeader("content-type", "text/html");
    response.end(`<!doctype html><html><body style="margin:0"><h1>Tiny</h1><button style="width:48px;height:48px">A</button></body></html>`);
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
});

after(() => {
  server.close();
});

test("로컬 페이지를 runs 1로 측정한다", async () => {
  const metrics = (await run([base, "--runs", "1"])) as SiteMetrics;
  assert.equal(metrics.url, base);
  assert.equal(metrics.runs, 1);
  assert.equal(metrics.lcpMs.samples.length, 1);
});

test("닿지 않는 URL은 거절된다", async () => {
  await assert.rejects(run(["http://127.0.0.1:1/", "--runs", "1", "--timeout-ms", "3000"]), /Failed to load/);
});

test("--runs abc는 UsageError다", async () => {
  await assert.rejects(run([base, "--runs", "abc"]), UsageError);
});

test("metrics-web은 main을 통해 JSON을 낸다", async () => {
  const { stdout } = await execFileAsync("node", ["cli/main.ts", "metrics-web", base, "--runs", "1"]);
  assert.equal((JSON.parse(stdout) as SiteMetrics).runs, 1);
});
