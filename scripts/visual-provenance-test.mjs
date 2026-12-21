import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";

const provenance = await readFile(new URL("../docs/visual-provenance.md", import.meta.url), "utf8");
const assetsDir = new URL("../dist/assets/", import.meta.url);
const assetNames = (await readdir(assetsDir)).filter((name) => name.endsWith(".svg")).sort();

assert.deepEqual(assetNames, [
  "bathroom.svg",
  "courtyard.svg",
  "kitchen.svg",
  "library.svg",
  "limestone.svg",
  "linen.svg",
  "morrow-mark.svg",
  "oak.svg",
  "sage-tile.svg"
]);
assert.match(provenance, /first-party, code-native asset/i);
assert.match(provenance, /no remote image hosts/i);
assert.match(provenance, /independent pre-launch product preview/i);
assert.match(provenance, /new rights\/provenance review/i);

for (const name of assetNames) {
  const svg = await readFile(new URL("../dist/assets/" + name, import.meta.url), "utf8");
  assert.match(svg, /^<svg\b/);
  assert.match(svg, /<title\b/);
  assert.match(svg, /<desc\b/);
  assert.doesNotMatch(svg, /(?:href|src)=['"][^'"]*https?:\/\//i);
}

const kitchen = await readFile(new URL("../dist/assets/morrow-kitchen-reference.webp", import.meta.url));
assert.ok(kitchen.byteLength > 100_000, "The kitchen reference must be a real locally served image");
assert.equal(kitchen.toString("ascii", 0, 4), "RIFF");
assert.equal(kitchen.toString("ascii", 8, 12), "WEBP");
assert.match(provenance, /GoodLifeConstruction/i);
assert.match(provenance, /unsplash\.com\/license/i);
assert.match(provenance, /not a completed Morrow & Mason project/i);
