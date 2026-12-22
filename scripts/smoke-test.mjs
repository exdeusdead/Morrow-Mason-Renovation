import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

const root = new URL("../dist/", import.meta.url);
const required = ["index.html", "styles.css", "site.js", "policies.html", "privacy.html", "terms.html", "cookies.html", "scope.html", "accessibility.html"];
for (const file of required) readFileSync(new URL(file, root), "utf8");

const html = readFileSync(new URL("index.html", root), "utf8");
const js = readFileSync(new URL("site.js", root), "utf8");
const build = readFileSync(new URL("build.mjs", import.meta.url), "utf8");
const css = readFileSync(new URL("styles.css", root), "utf8");
for (const file of readdirSync(new URL(".", root)).filter((name) => name.endsWith(".html"))) {
  const page = readFileSync(new URL(file, root), "utf8");
  if (/aria-current="page"[^>]*aria-current="page"/.test(page)) throw new Error(`Duplicated aria-current in ${file}`);
  const primaryNav = page.match(/<nav id="primary-nav"[\s\S]*?<\/nav>/)?.[0] || "";
  if (/<a\b[^>]*>\s*aria-current="page">/.test(primaryNav) || /<a\b[^>]*>>(?:Work|Material lab|Scope builder|Proyectos|Laboratorio de materiales|Constructor de alcance)\b/.test(primaryNav)) {
    throw new Error(`Primary navigation contains malformed generated link markup in ${file}`);
  }
}
const homeLegalFooter = html.match(/<nav aria-label="Legal links">([\s\S]*?)<\/nav>/)?.[1] || "";
if ((homeLegalFooter.match(/<a /g) || []).length !== 6 || !homeLegalFooter.includes('href="accessibility.html?lang=en"')) {
  throw new Error("Home static fallback must expose the complete legal footer");
}
if (!/body\s*\{\s*min-width:\s*0\s*;\s*\}/.test(css)) throw new Error("Mobile body must shrink to the layout viewport");
function luminance(hex) {
  const channels = [0, 2, 4].map(index => parseInt(hex.slice(index, index + 2), 16) / 255);
  const linear = channels.map(channel => channel <= .03928 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4);
  return .2126 * linear[0] + .7152 * linear[1] + .0722 * linear[2];
}
function contrast(first, second) {
  const brighter = Math.max(luminance(first), luminance(second));
  const darker = Math.min(luminance(first), luminance(second));
  return (brighter + .05) / (darker + .05);
}
const line = css.match(/--line:\s*#([0-9a-f]{6})/i)?.[1];
if (!line) throw new Error("The border token must remain an explicit color");
const tokens = Object.fromEntries(["paper", "cream", "paper-deep"].map((name) => [name, [...css.matchAll(new RegExp("--" + name + ":\\s*#([0-9a-f]{6})", "gi"))].at(-1)?.[1]]));
for (const surface of Object.values(tokens)) {
  if (!surface || contrast(line, surface) < 3) throw new Error("Border contrast is below 3:1 on " + surface);
}
if (/\bun entrega\b|este vista previa|product vista previa|this vista previa/i.test(js)) {
  throw new Error("Mixed-language phrase or incorrect Spanish agreement");
}

for (const phrase of ["Morrow &amp; Mason", "Material Lab", "Scope Builder", "Request a quote", "Precio por cotizar", "aria-pressed", "aria-live"]) {
  if (!html.includes(phrase) && !js.includes(phrase)) throw new Error(`Missing required product signal: ${phrase}`);
}
for (const phrase of ["Explore the material study", "Explorar el estudio de materiales", "Prepare a project brief", "Preparar un resumen de proyecto"]) {
  if (!js.includes(phrase)) throw new Error("Missing bilingual decision route label: " + phrase);
}
if (html.includes("See the work")) throw new Error("Static fallback uses an outdated work destination label");
for (const phrase of ["morrow-kitchen-reference-720.webp 720w", "morrow-kitchen-reference-1280.webp 1280w", 'alt="Sample kitchen with oak cabinetry, pale stone and natural daylight." width="1800" height="1440"', 'kitchen.svg"', 'limestone.svg"', 'aspect-ratio: 1.02']) {
  if (!html.includes(phrase) && !js.includes(phrase) && !css.includes(phrase)) throw new Error("Missing image geometry guard: " + phrase);
}
for (const phrase of ["data-package", "package-scope", "package-format", "package-deliverable", "package-destination", "package-tools", "package-exclusions", "package-acceptance", "package-cta", "CGC development packages", "paquetes de desarrollo de CGC", "Not a quote", "No es una cotización", "US$4,800", "US$10,800", "US$18,500", "one app type you choose", "un tipo de app que eliges"]) {
  if (!html.includes(phrase) && !js.includes(phrase) && !build.includes(phrase)) throw new Error(`Missing comparable package signal: ${phrase}`);
}
if (js.includes("A connected app or operational workflow is separate scope") || js.includes("Una app conectada o un flujo operativo es un alcance separado")) {
  throw new Error("Package copy contradicts the current client-selected app tiers");
}
for (const phrase of ["openMenu", "Escape", "localDateString", "updateUrl", "currentFilter", "data-lang"]) {
  if (!js.includes(phrase)) throw new Error(`Missing interaction guard: ${phrase}`);
}
if (!js.includes("meta[name=\"description\"]") || !js.includes("description.content = entry[1]")) {
  throw new Error("Legal language changes must update the page description metadata");
}
for (const phrase of ["scopeInvalidControls", "invalidateScopeSubmission", "aria-invalid", "aria-labelledby=\"scope-title\"", "aria-describedby=\"scope-note\"", "Update this brief", "Actualizar este resumen"]) {
  if (!js.includes(phrase)) throw new Error(`Missing scope accessibility/state guard: ${phrase}`);
}
if (js.includes("s.reset")) throw new Error("Scope actions must not reuse a single reset label");
if (!css.includes(".eyebrow, .card-kicker, .section-index, .micro-label { color: var(--coral); font-size: .875rem")) throw new Error("Operational eyebrow scale is below 14px");
if (!css.includes(".package-facts dt { color: var(--coral); font-size: .875rem; line-height: 1.3")) throw new Error("Package fact scale is below 14px");
if (!css.includes(".control-block legend, .field-label { display: block; margin-bottom: .65rem; font-size: .875rem")) throw new Error("Scope label scale is below 14px");
if (!js.includes('class="hero-art"') || !js.includes('class="hero-caption"') || !css.includes(".hero-caption {")) {
  throw new Error("Hero reference needs a visible, responsive image caption");
}
for (const phrase of ["Reference image; not a Morrow & Mason project.", "Imagen de referencia; no es una obra de Morrow & Mason."]) {
  if (!js.includes(phrase)) throw new Error("Illustrative image boundary missing: " + phrase);
}
if (css.includes("→") || css.includes("↗")) throw new Error("Decorative arrows are not allowed in styles");
if (/href=["']\/(?!\/)/.test(html) || /src=["']\/(?!\/)/.test(html)) throw new Error("Root-relative asset/link escaped the portal prefix");
for (const file of ["policies.html", "privacy.html", "terms.html", "cookies.html", "scope.html", "accessibility.html"]) {
  const body = readFileSync(new URL(file, root), "utf8");
  if (!body.includes("data-policy-page") || !js.includes("Pre-launch") || !js.includes("not effective")) throw new Error(`Legal gate missing in ${file}`);
  if (!/<main[^>]*data-policy-page="[^"]+">[\s\S]*<article/.test(body)) throw new Error(`Static legal fallback missing in ${file}`);
}
for (const file of ["policies.html", "privacy.html", "terms.html", "cookies.html", "scope.html", "accessibility.html", "policies-es.html", "privacy-es.html", "terms-es.html", "cookies-es.html", "scope-es.html", "accessibility-es.html"]) {
  const body = readFileSync(new URL(file, root), "utf8");
  if ((body.match(/class="static-language"/g) || []).length !== 1) throw new Error(`Language switch duplicated or missing in ${file}`);
  if ((body.match(/<option value="en" selected>/g) || []).length + (body.match(/<option value="es" selected>/g) || []).length !== 1) throw new Error(`Language select has an invalid selected state in ${file}`);
  if ((body.match(/<nav aria-label="(?:Legal links|Enlaces legales)">/g) || []).length !== 1) throw new Error(`Legal footer missing in ${file}`);
  const footer = body.match(/<nav aria-label="(?:Legal links|Enlaces legales)">([\s\S]*?)<\/nav>/)?.[1] || "";
  if ((footer.match(/<a /g) || []).length !== 6) throw new Error(`Legal footer links duplicated or missing in ${file}`);
  const header = body.match(/<header[\s\S]*?<\/header>/)?.[0] || "";
  const expectedLang = file.endsWith("-es.html") ? "es" : "en";
  if (!header.includes(`lang=${expectedLang}`)) throw new Error(`Header language context missing in ${file}`);
  if (file.endsWith("-es.html") && /href="index\.html[^\"]*lang=en"/.test(header)) {
    throw new Error(`Spanish header leaks English internal route in ${file}`);
  }
  const current = body.match(/<nav aria-label="(?:Legal links|Enlaces legales)">([\s\S]*?)<\/nav>/)?.[1].match(/href="([^"]+)"[^>]*aria-current="page"/g) || [];
  const expectedPage = file.replace(/-es\.html$/, ".html");
  if (current.length !== 1 || !current[0].includes(`href="${expectedPage}?lang=`)) {
    throw new Error(`Legal footer must identify the current page in ${file}`);
  }
}
for (const file of ["policies-es.html", "privacy-es.html", "terms-es.html", "cookies-es.html", "scope-es.html", "accessibility-es.html"]) {
  const body = readFileSync(new URL(file, root), "utf8");
  if (!body.includes('<html lang="es">') || !/<main[^>]*data-policy-page="[^"]+">[\s\S]*<article/.test(body)) throw new Error(`Spanish static legal fallback missing in ${file}`);
}
const assets = readdirSync(new URL("assets/", root));
if (assets.filter((name) => name.endsWith(".svg")).length < 6) throw new Error("Expected local visual asset system");
console.log("Morrow & Mason smoke test PASS: shells, bilingual signals, legal gate, assets, and interaction guards");
