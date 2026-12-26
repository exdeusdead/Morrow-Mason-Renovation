import assert from "node:assert/strict";
import worker from "../dist/server/index.js";

const base = "https://morrow.example/r/morrow-mason-renovation";
const security = {
  "content-security-policy": "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'none'; connect-src 'none'; img-src 'self'; script-src 'self'; style-src 'self'",
  "cross-origin-resource-policy": "same-origin",
  "permissions-policy": "camera=(), microphone=(), geolocation=()",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-content-type-options": "nosniff",
  "x-frame-options": "DENY",
  "x-robots-tag": "noindex, nofollow"
};

function checkSecurity(response) {
  for (const [name, value] of Object.entries(security)) {
    assert.equal(response.headers.get(name), value, `${name} must be present on ${response.status}`);
  }
}

const page = await worker.fetch(new Request(base + "/?view=home&lang=en"));
assert.equal(page.status, 200);
checkSecurity(page);
assert.equal(page.headers.get("cache-control"), "private, no-store");
const homeHtml = await page.text();
assert.match(homeHtml, /direct contact route agreed with the client/);
assert.match(homeHtml, /This preview has no live contact route/);
assert.match(homeHtml, /the published site links to your chosen contact channel/);

const spanishPage = await worker.fetch(new Request(base + "/?view=home&lang=es"));
assert.equal(spanishPage.status, 200);
checkSecurity(spanishPage);
const spanishHomeHtml = await spanishPage.text();
assert.match(spanishHomeHtml, /vía directa de contacto acordada con el cliente/);
assert.match(spanishHomeHtml, /Esta vista previa no tiene una vía real de contacto/);
assert.match(spanishHomeHtml, /el sitio publicado enlaza con el canal que elijas/);

const materials = await worker.fetch(new Request(base + "/?view=materials&lang=en"));
assert.equal(materials.status, 200);
checkSecurity(materials);
assert.doesNotMatch(await materials.text(), /\sstyle\s*=/i);

const assetUrl = base + "/styles.css";
const firstAsset = await worker.fetch(new Request(assetUrl));
assert.equal(firstAsset.status, 200);
checkSecurity(firstAsset);
assert.equal(firstAsset.headers.get("cache-control"), "private, max-age=0, must-revalidate");
const etag = firstAsset.headers.get("etag");
assert.match(etag, /^W\/"[a-f0-9]{64}"$/);
const assetBody = await firstAsset.text();
assert.ok(assetBody.includes("--ink:"));

for (const validator of [etag, etag.replace(/^W\//, ""), `"other", ${etag}`]) {
  const revalidated = await worker.fetch(new Request(assetUrl, { headers: { "If-None-Match": validator } }));
  assert.equal(revalidated.status, 304);
  checkSecurity(revalidated);
  assert.equal(revalidated.headers.get("etag"), etag);
  assert.equal(revalidated.headers.get("cache-control"), "private, max-age=0, must-revalidate");
  assert.equal(await revalidated.text(), "");
}

const staleAsset = await worker.fetch(new Request(assetUrl, { headers: { "If-None-Match": 'W/"stale"' } }));
assert.equal(staleAsset.status, 200);
assert.equal(await staleAsset.text(), assetBody);

const head = await worker.fetch(new Request(base + "/assets/morrow-mark.svg", { method: "HEAD" }));
assert.equal(head.status, 200);
checkSecurity(head);
assert.equal(await head.text(), "");

const photo = await worker.fetch(new Request(base + "/assets/morrow-kitchen-reference.webp"));
assert.equal(photo.status, 200);
checkSecurity(photo);
assert.equal(photo.headers.get("content-type"), "image/webp");
const photoBytes = new Uint8Array(await photo.arrayBuffer());
assert.equal(String.fromCharCode(...photoBytes.slice(0, 4)), "RIFF");
assert.equal(String.fromCharCode(...photoBytes.slice(8, 12)), "WEBP");

for (const [name, maxBytes] of [["morrow-kitchen-reference-720.webp", 70_000], ["morrow-kitchen-reference-1280.webp", 180_000]]) {
  const response = await worker.fetch(new Request(base + "/assets/" + name));
  assert.equal(response.status, 200, name);
  checkSecurity(response);
  assert.equal(response.headers.get("content-type"), "image/webp", name);
  assert.match(response.headers.get("etag") || "", /^W\/"[a-f0-9]{64}"$/, name);
  assert.ok((await response.arrayBuffer()).byteLength < maxBytes, name + " must stay within its response budget");
}


const missing = await worker.fetch(new Request(base + "/missing.html"));
assert.equal(missing.status, 404);
checkSecurity(missing);

const rejected = await worker.fetch(new Request(base + "/", { method: "POST" }));
assert.equal(rejected.status, 405);
assert.equal(rejected.headers.get("allow"), "GET, HEAD");
checkSecurity(rejected);

const redirect = await worker.fetch(new Request("https://morrow.example/r/morrow-mason-renovation"));
assert.equal(redirect.status, 308);
assert.equal(redirect.headers.get("location"), base + "/");
checkSecurity(redirect);

console.log("Morrow & Mason Worker response checks PASS: security headers, validators and status paths");
