import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { test } from "node:test";
import assert from "node:assert/strict";

const SRC = resolve(import.meta.dirname, "../src");
const SHARED = "shared";
const IMPORT_SPECIFIER = /(?:from\s+|import\s*\(\s*)["']([^"']+)["']/g;

type SourceFile = { path: string; text: string };

const listSourceFiles = (directory: string): string[] =>
  readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) return listSourceFiles(path);
    return path.endsWith(".ts") ? [path] : [];
  });

const owner = (path: string): string => relative(SRC, path).split(sep)[0] ?? "";

export const findViolations = (files: SourceFile[]): string[] =>
  files.flatMap(({ path, text }) => {
    const fileOwner = owner(path);
    return [...text.matchAll(IMPORT_SPECIFIER)].flatMap((match) => {
      const specifier = match[1] ?? "";
      if (!specifier.startsWith(".")) return [];
      const targetOwner = owner(resolve(dirname(path), specifier));
      const allowed =
        fileOwner === SHARED
          ? targetOwner === SHARED
          : targetOwner === fileOwner || targetOwner === SHARED;
      return allowed
        ? []
        : [`${relative(SRC, path)} → ${specifier} (${fileOwner} cannot import ${targetOwner})`];
    });
  });

test("기능 폴더는 자기 폴더와 shared만 import하고, shared는 기능 폴더를 import하지 않는다", () => {
  const files = listSourceFiles(SRC).map((path) => ({ path, text: readFileSync(path, "utf8") }));
  assert.deepEqual(findViolations(files), []);
});

test("검사기는 다른 기능 폴더 import를 위반으로 잡는다", () => {
  const violations = findViolations([
    { path: join(SRC, "scoring/a.ts"), text: `import { x } from "../report/b.ts";` },
    { path: join(SRC, "shared/claim/c.ts"), text: `import { y } from "../../scoring/a.ts";` },
    { path: join(SRC, "scoring/ok.ts"), text: `import { z } from "../shared/claim/c.ts";` },
  ]);
  assert.equal(violations.length, 2);
});

test("src는 cli를 import하지 않는다", () => {
  const files = listSourceFiles(SRC).map((path) => ({ path, text: readFileSync(path, "utf8") }));
  const offenders = files.filter(({ text }) => /from\s+["'](?:\.\.\/)+cli\//.test(text)).map(({ path }) => relative(SRC, path));
  assert.deepEqual(offenders, []);
});
