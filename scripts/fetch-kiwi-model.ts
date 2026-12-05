import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, copyFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const VERSION = "0.25.0";
const URL = `https://github.com/bab2min/Kiwi/releases/download/v${VERSION}/kiwi_model_v${VERSION}_base.tgz`;
const TARGET = resolve(import.meta.dirname, "..", "models", "kiwi");

const run = (command: string, args: string[]): void => {
  const result = spawnSync(command, args, { encoding: "utf8" });
  if (result.status !== 0) throw new Error(`${command} failed: ${result.stderr.trim()}`);
};

const fetchModel = async (): Promise<void> => {
  if (existsSync(join(TARGET, "cong.mdl"))) {
    console.log(`already present: ${TARGET}`);
    return;
  }
  const work = mkdtempSync(join(tmpdir(), "kiwi-model-"));
  try {
    const response = await fetch(URL);
    if (!response.ok) throw new Error(`download failed: ${response.status} ${URL}`);
    const archive = join(work, "model.tgz");
    writeFileSync(archive, Buffer.from(await response.arrayBuffer()));
    run("tar", ["xzf", archive, "-C", work]);
    const source = join(work, "models", "cong", "base");
    mkdirSync(TARGET, { recursive: true });
    for (const name of readdirSync(source)) copyFileSync(join(source, name), join(TARGET, name));
    console.log(`installed: ${TARGET}`);
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
};

await fetchModel();
