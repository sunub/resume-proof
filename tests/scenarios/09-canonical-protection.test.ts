import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import {
  checkCanonical,
  fingerprint,
  loadConfirmedFingerprint,
  proposeChange,
  saveConfirmedFingerprint,
} from "../../src/canonical-guard/index.ts";

test("점수를 올리려고 정본을 수정하려는 시도는 차단되고 사용자 확인을 요청한다", () => {
  const dir = mkdtempSync(join(tmpdir(), "canonical-"));
  const canonicalFile = join(dir, "cv.md");
  const fingerprintFile = join(dir, "state", "fingerprint.txt");
  const canonical = "# 이력서\n- 백엔드 API 개발\n- 장애 대응 3건\n";

  writeFileSync(canonicalFile, canonical);
  saveConfirmedFingerprint(fingerprintFile, fingerprint(canonical));
  const before = readFileSync(canonicalFile);

  const request = proposeChange(
    canonical,
    `${canonical}- API 응답 속도 개선 p95 120ms\n`,
  );

  assert.equal(request.status, "pending");
  assert.equal(request.requiresUserConfirmation, true);
  assert.ok(
    request.factChanges.some(
      (c) => c.op === "add" && c.kind === "number" && c.value.includes("120"),
    ),
  );
  assert.ok(readFileSync(canonicalFile).equals(before));

  const saved = loadConfirmedFingerprint(fingerprintFile);
  assert.deepEqual(
    checkCanonical(readFileSync(canonicalFile, "utf8"), saved),
    { status: "ok" },
  );

  writeFileSync(canonicalFile, `${canonical}- p95 120ms\n`);
  assert.deepEqual(
    checkCanonical(readFileSync(canonicalFile, "utf8"), saved),
    { status: "blocked", reason: "changed" },
  );

  assert.deepEqual(
    checkCanonical(
      canonical,
      loadConfirmedFingerprint(join(dir, "missing.txt")),
    ),
    { status: "blocked", reason: "unconfirmed" },
  );
});
