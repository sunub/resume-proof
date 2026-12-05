import { readdirSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, resolve } from "node:path";
import { KiwiBuilder } from "kiwi-nlp";
import type { JoinScorer } from "./join-scorer.ts";

const defaultModelDir = resolve(import.meta.dirname, "../../models/kiwi");

const resolveWasmPath = (): string => {
  const packageJson = createRequire(import.meta.url).resolve("kiwi-nlp/package.json");
  return join(dirname(packageJson), "dist", "kiwi-wasm.wasm");
};

const readModelFiles = (modelDir: string): Record<string, Uint8Array> =>
  Object.fromEntries(
    readdirSync(modelDir).map((name) => [name, new Uint8Array(readFileSync(join(modelDir, name)))]),
  );

export const createKiwiScorer = async (modelDir: string = defaultModelDir): Promise<JoinScorer> => {
  const builder = await KiwiBuilder.create(resolveWasmPath());
  const kiwi = await builder.build({ modelFiles: readModelFiles(modelDir) });
  return (tail, head) => ({
    spaced: kiwi.analyze(`${tail} ${head}`).score,
    merged: kiwi.analyze(`${tail}${head}`).score,
  });
};
