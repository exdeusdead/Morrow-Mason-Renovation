import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = fileURLToPath(new URL("../", import.meta.url));
const temporaryRoot = mkdtempSync(path.join(os.tmpdir(), "morrow-worker-package-test-"));
const archivePath = path.join(temporaryRoot, "worker.tar.gz");
const tar = process.platform === "win32" ? "tar.exe" : "tar";

try {
  const result = spawnSync(process.execPath, [
    path.join(projectRoot, "scripts", "package-worker-archive.mjs"),
    archivePath,
  ], { encoding: "utf8", windowsHide: true });
  assert.equal(result.status, 0, result.stderr || "Worker archive packager failed.");

  const files = execFileSync(tar, ["-tzf", archivePath], { encoding: "utf8" })
    .split(/\r?\n/)
    .filter((entry) => entry && !entry.endsWith("/"))
    .sort();
  assert.deepEqual(files, ["dist/.openai/hosting.json", "dist/server/index.js"]);

  const manifest = execFileSync(tar, ["-xOf", archivePath, "dist/.openai/hosting.json"]);
  assert.deepEqual(manifest, readFileSync(path.join(projectRoot, ".openai", "hosting.json")));
  const worker = execFileSync(tar, ["-xOf", archivePath, "dist/server/index.js"], {
    maxBuffer: 16 * 1024 * 1024,
  });
  assert.deepEqual(worker, readFileSync(path.join(projectRoot, "dist", "server", "index.js")));
  console.log("Morrow & Mason Worker package PASS: manifest and self-contained Worker only");
} finally {
  rmSync(temporaryRoot, { recursive: true, force: true });
}
