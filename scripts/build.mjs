import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { runInNewContext } from "node:vm";

const dist = new URL("../dist/", import.meta.url);
const read = (path) => readFile(new URL(path, dist), "utf8");
const app = await read("site.js");
const source = runInNewContext(app + "\n({ COPY, state, WORK, MATERIALS, DEFAULT_MATERIALS, MATERIAL_GROUPS, legalLinkLabels, PRODUCT_PRICE_LABELS, POLICY_PAGES, viewMetadata, renderHome, renderWork, renderMaterials, renderPackageSection, renderPolicyContent, esc });", { URLSearchParams });
const { COPY, state, WORK, MATERIALS, DEFAULT_MATERIALS, MATERIAL_GROUPS, legalLinkLabels, PRODUCT_PRICE_LABELS, POLICY_PAGES, viewMetadata, esc } = source;
const templates = { home: await read("index.html") };
for (const page of Object.keys(POLICY_PAGES)) templates[page] = await read(page + ".html");

function shell(template, lang, activeView, main, metadata) {
  const c = COPY[lang];
  const isSpanish = lang === "es";
  const other = isSpanish ? ["en", "English"] : ["es", "Español"];
  const legalPages = ["policies", "privacy", "terms", "cookies", "scope", "accessibility"];
  const activeLegalPage = template !== templates.home && legalPages.includes(activeView) ? activeView : null;
  let navIndex = 0;
  return template
    .replace('<html lang="en">', '<html lang="' + lang + '">')
    .replace('<body>', '<body class="no-js">')
    .replace(/<title>[^<]*<\/title>/, () => "<title>" + esc(metadata.title) + "</title>")
    .replace(/(<meta name="description" content=")[^"]*/, (_, open) => open + esc(metadata.description))
    .replace(/(<main\b[^>]*>)[\s\S]*?<\/main>/, (_, open) => open + main + "</main>")
    .replace(/(<a class="skip-link"[^>]*>)[^<]+/, (_, open) => open + (isSpanish ? "Saltar al contenido" : "Skip to content"))
    .replace(/(<a class="brand"[^>]*?)aria-label="[^"]*"/, (_, open) =>
      open + 'aria-label="' + esc(c.a11y.home) + '"' + (activeView === "home" ? ' aria-current="page"' : ''))
    .replace(/(<button class="menu-toggle"[^>]*>)[^<]*/, (_, open) => open + esc(c.a11y.menu))
    .replace(/<nav id="primary-nav"[^>]*>[\s\S]*?<\/nav>/, (nav) =>
      nav.replace(/aria-label="[^"]*"/, 'aria-label="' + esc(c.a11y.primary) + '"')
        .replace(/(<a\b[^>]*)(>)[^<]+/g, (_, open) => {
          const view = ["work", "materials", "scope"][navIndex++];
          const cleanOpen = open.replace(/\saria-current="page"/g, "");
          return cleanOpen + (activeView === view ? ' aria-current="page">' : '>') + esc(c.nav[view]);
        }))
    .replace(/(<a class="brand"[^>]*href="[^"]*lang=)(?:en|es)/, (_, open) => open + lang)
    .replace(/(<nav id="primary-nav"[\s\S]*?<\/nav>)/, (nav) =>
      nav.replace(/(href="[^"]*lang=)(?:en|es)/g, (_, open) => open + lang))
    .replace(/(<span class="sr-only">)Language/, (_, open) => open + esc(c.a11y.language))
    .replace('id="language-select" aria-label="Language"', 'id="language-select" aria-label="' + esc(c.a11y.language) + '"')
    .replace(/<option value="en"[^>]*>EN<\/option>/, '<option value="en"' + (lang === "en" ? " selected" : "") + '>EN</option>')
    .replace(/<option value="es"[^>]*>ES<\/option>/, '<option value="es"' + (lang === "es" ? " selected" : "") + '>ES</option>')
    .replace(/<a class="static-language"[^>]*>[^<]*<\/a>/g, "")
    .replace(/<\/select><\/label>/, '</select></label><a class="static-language" href="?lang=' + other[0] +
      '" lang="' + other[0] + '" hreflang="' + other[0] + '">' + other[1] + "</a>")
    .replace(/(<a class="button button-small button-dark"[^>]*href="[^"]*lang=)(?:en|es)/, (_, open) => open + lang)
    .replace(/(<a class="button button-small button-dark"[^>]*>)[^<]*/, (_, open) => open + esc(c.nav.build))
    .replace("<span>Renovation studio</span>", "<span>" + (isSpanish ? "Estudio de renovación" : "Renovation studio") + "</span>")
    .replace("<p>Independent product preview. Real project delivery, vendors, contracts and policy activation require owner approval.</p>", "<p>" + esc(c.footer) + "</p>")
    .replace(/<nav aria-label="Legal links">[\s\S]*?<\/nav>/, () =>
      '<nav aria-label="' + (isSpanish ? "Enlaces legales" : "Legal links") + '">' +
      legalPages.map((page, index) => '<a href="' + page + '.html?lang=' + lang + '"' + (activeLegalPage === page ? ' aria-current="page"' : '') + '>' +
        esc(legalLinkLabels[lang][index]) + '</a>').join("") + '</nav>');
}

function scopePreview(lang) {
  const copy = COPY[lang].scope;
  return '<section class="view-hero scope-hero section-shell"><div><p class="eyebrow">' + esc(copy.eyebrow) +
    '</p><h1>' + esc(copy.title) + '</h1></div><div><p>' + esc(copy.lede) +
    '</p><p class="view-note">' + esc(copy.note) + '</p><p class="quote-format">' + esc(copy.priceNote) + '</p></div></section>' +
    '<section class="view-content section-shell"><div class="static-brief-grid"><article class="static-brief-card"><p class="card-kicker">' +
    esc(lang === "es" ? "Qué captura" : "What it captures") + '</p><h2>' + esc(lang === "es" ? "Una conversación mejor preparada" : "A better-prepared conversation") +
    '</h2><p>' + esc(lang === "es" ? "Habitación, escala, tiempo, dirección y prioridades visibles antes de cualquier contacto real." : "Room, scale, timing, direction and priorities made visible before any real contact.") +
    '</p></article><article class="static-brief-card"><p class="card-kicker">' + esc(lang === "es" ? "Entrega" : "Handoff") +
    '</p><h2>' + esc(lang === "es" ? "Resumen local + TXT" : "Local summary + TXT") + '</h2><p>' + esc(lang === "es" ? "La versión con JavaScript permite preparar y descargar un resumen que permanece en este navegador." : "The JavaScript version prepares and downloads a summary that remains in this browser.") +
    '</p></article><article class="static-brief-card"><p class="card-kicker">' + esc(lang === "es" ? "Límite" : "Boundary") +
    '</p><h2>' + esc(lang === "es" ? "No es una cotización" : "Not a quote") + '</h2><p>' + esc(lang === "es" ? "No incluye obra, permisos, materiales, mano de obra, disponibilidad ni precio de proyecto." : "It does not include construction, permits, materials, labor, availability or a project price.") +
    '</p></article></div><p class="static-js-note">' + esc(lang === "es"
      ? "Activa JavaScript para elegir la habitación, los materiales y las prioridades y preparar un resumen local."
      : "Enable JavaScript to choose the room, materials and priorities and prepare a local brief.") +
    '</p><p class="quote-format">' + esc(PRODUCT_PRICE_LABELS[lang]) + '</p><div class="hero-actions"><a class="button button-quiet" href="?view=materials&amp;lang=' +
    lang + '">' + esc(COPY[lang].nav.materials) + '</a><a class="text-link" href="?view=work&amp;filter=kitchen&amp;lang=' + lang + '">' + esc(COPY[lang].nav.work) + '</a></div></section>';
}

const documents = {};
for (const lang of ["en", "es"]) {
  state.language = lang;
  const view = (name, body) => shell(templates.home, lang, name, body, viewMetadata(name, lang));
  const documentsForLanguage = { home: view("home", source.renderHome() + source.renderPackageSection()), scope: view("scope", scopePreview(lang)), work: {}, materials: {}, legal: {} };
  for (const filter of ["all", ...WORK.map((item) => item.type)]) {
    state.currentFilter = filter;
    documentsForLanguage.work[filter] = view("work", source.renderWork(false));
  }
  let sampleSets = [{}];
  for (const group of MATERIAL_GROUPS) {
    sampleSets = sampleSets.flatMap((set) => Object.keys(MATERIALS[group]).map((key) => ({ ...set, [group]: key })));
  }
  for (const set of sampleSets) {
    state.materials = set;
    documentsForLanguage.materials[MATERIAL_GROUPS.map((group) => set[group]).join("/")] =
      view("materials", source.renderMaterials(false));
  }
  for (const [page, localized] of Object.entries(POLICY_PAGES)) {
    const [name, description] = localized[lang];
    documentsForLanguage.legal[page + ".html"] = shell(templates[page], lang, page, source.renderPolicyContent(page, lang),
      { title: name + " | Morrow & Mason", description });
  }
  documents[lang] = documentsForLanguage;
}

for (const [lang, localized] of Object.entries(documents)) {
  for (const [file, html] of Object.entries(localized.legal)) {
    const output = lang === "en" ? file : file.replace(/\.html$/, "-es.html");
    await writeFile(new URL(output, dist), html);
  }
}

const makeAsset = (type, body, hashBody = body, encoding) => ({
  type,
  body,
  ...(encoding ? { encoding } : {}),
  etag: 'W/"' + createHash("sha256").update(hashBody).digest("hex") + '"'
});
const assets = {
  "/site.js": makeAsset("application/javascript; charset=utf-8", app),
  "/styles.css": makeAsset("text/css; charset=utf-8", await read("styles.css"))
};
for (const name of (await readdir(new URL("assets/", dist))).sort()) {
  const assetPath = "/assets/" + name;
  if (name.endsWith(".svg")) {
    assets[assetPath] = makeAsset("image/svg+xml", await read("assets/" + name));
  } else if (name.endsWith(".webp")) {
    const bytes = await readFile(new URL("assets/" + name, dist));
    assets[assetPath] = makeAsset("image/webp", bytes.toString("base64"), bytes, "base64");
  } else {
    throw new Error("Configure a content type for " + name);
  }
}

const config = { groups: MATERIAL_GROUPS, defaults: DEFAULT_MATERIALS, options: Object.fromEntries(
  MATERIAL_GROUPS.map((group) => [group, Object.keys(MATERIALS[group])])) };
const worker = await readFile(new URL("../worker/index.js", import.meta.url), "utf8");
const directory = new URL("server/", dist);
await mkdir(directory, { recursive: true });
const data = { documents, assets, config };
await writeFile(new URL("index.js", directory), "// Generated by scripts/build.mjs\n" +
  Object.entries(data).map(([name, value]) => "const " + name + " = " + JSON.stringify(value) + ";\n").join("") + worker);

