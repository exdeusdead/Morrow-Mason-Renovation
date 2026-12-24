import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const projectRoot = realpathSync(fileURLToPath(new URL("../", import.meta.url)));
const outputArgument = process.argv[2];
if (process.argv.length !== 3 || !outputArgument || !path.isAbsolute(outputArgument)) {
  throw new Error("Provide one absolute archive path outside the project.");
}

const archivePath = path.resolve(outputArgument);
const relativeArchivePath = path.relative(projectRoot, archivePath);
const archiveInsideProject =
  relativeArchivePath === "" ||
  (relativeArchivePath !== ".." &&
    !relativeArchivePath.startsWith(".." + path.sep) &&
    !path.isAbsolute(relativeArchivePath));
if (archiveInsideProject) {
  throw new Error("The archive must be outside the project tree.");
}
if (existsSync(archivePath)) throw new Error("Refusing to overwrite an existing archive.");

const hostingPath = path.join(projectRoot, ".openai", "hosting.json");
const workerPath = path.join(projectRoot, "dist", "server", "index.js");
const hosting = JSON.parse(readFileSync(hostingPath, "utf8"));
if (typeof hosting.project_id !== "string" || hosting.static != null) {
  throw new Error("This packager requires a Worker Site with a project_id and no static configuration.");
}
if (!statSync(workerPath, { throwIfNoEntry: false })?.isFile()) {
  throw new Error("The built Worker entry point is missing.");
}

const tar = process.platform === "win32" ? "tar.exe" : "tar";
function runTar(args) {
  const result = spawnSync(tar, args, { encoding: "utf8", windowsHide: true });
  if (result.error || result.status !== 0) {
    throw new Error(result.stderr?.trim() || result.error?.message || "Unable to create the Worker archive.");
  }
  return result.stdout;
}

const stage = mkdtempSync(path.join(os.tmpdir(), "morrow-worker-archive-"));
let complete = false;
try {
  const manifestOutput = path.join(stage, "dist", ".openai", "hosting.json");
  const workerOutput = path.join(stage, "dist", "server", "index.js");
  mkdirSync(path.dirname(manifestOutput), { recursive: true });
  mkdirSync(path.dirname(workerOutput), { recursive: true });
  copyFileSync(hostingPath, manifestOutput);
  copyFileSync(workerPath, workerOutput);

  mkdirSync(path.dirname(archivePath), { recursive: true });
  runTar(["-czf", archivePath, "-C", stage, "dist"]);
  const files = runTar(["-tzf", archivePath])
    .split(/\r?\n/)
    .filter((entry) => entry && !entry.endsWith("/"))
    .sort();
  const expected = ["dist/.openai/hosting.json", "dist/server/index.js"];
  if (JSON.stringify(files) !== JSON.stringify(expected)) {
    throw new Error("The Worker archive contains unexpected files.");
  }
  complete = true;
  console.log(JSON.stringify({
    archive: archivePath,
    files: files.length,
    compressed_bytes: statSync(archivePath).size,
    worker_bytes: statSync(workerPath).size,
  }));
} finally {
  rmSync(stage, { recursive: true, force: true });
  if (!complete && existsSync(archivePath)) rmSync(archivePath, { force: true });
}
