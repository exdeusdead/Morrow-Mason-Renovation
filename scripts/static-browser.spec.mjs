import { test, expect } from "playwright/test";
import worker from "../dist/server/index.js";

const base = "https://morrow.example/r/morrow-mason-renovation/";
const paths = [
  ["?view=work", "Rooms with a point of view.", "Habitaciones con criterio.", ".project-card"],
  ["?view=materials", "Compare finishes for a sample kitchen.", "Compara acabados para una cocina de muestra.", ".board-material"],
  ["?view=scope", "Start with the room.", "Empieza por la habitación.", ".view-note"],
  ["policies.html?", "Policy readiness", "Preparación de políticas", ".policy-page article"],
  ["privacy.html?", "Privacy", "Privacidad", ".policy-page article"],
  ["terms.html?", "Terms of use", "Términos de uso", ".policy-page article"],
  ["cookies.html?", "Cookies and technology", "Cookies y tecnología", ".policy-page article"],
  ["scope.html?", "Scope and handoff", "Alcance y entrega", ".policy-page article"],
  ["accessibility.html?", "Accessibility", "Accesibilidad", ".policy-page article"]
];

test.use({ channel: "chrome", javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
test.beforeEach(async ({ context }) => {
  await context.route("**/*", async (route) => {
    if (!route.request().url().startsWith(base)) return route.abort();
    const response = await worker.fetch(new Request(route.request().url(), { method: route.request().method() }));
    await route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers), body: Buffer.from(await response.arrayBuffer()) });
  });
});

for (const [path, english, spanish, content] of paths) {
  test("Direct entry and return in both languages for " + path, async ({ page }) => {
    const params = path.includes("=") ? "&" : "";
    await page.goto(base + path + params + "lang=en&qa=check&cache=test");
    const h1 = page.getByRole("heading", { level: 1 });
    await expect(h1).toHaveCount(1);
    await expect(h1).toContainText(english);
    await expect(page.locator(content).first()).toBeVisible();
    const description = page.locator('meta[name="description"]');
    const enDescription = await description.getAttribute("content");
    const enTitle = await page.title();
    const spanishLink = page.getByRole("link", { name: "Español", exact: true });
    await spanishLink.click();
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await expect(h1).toHaveCount(1);
    await expect(h1).toContainText(spanish);
    await expect(page.locator(content).first()).toBeVisible();
    expect(await page.title()).not.toBe(enTitle);
    await expect(description).not.toHaveAttribute("content", enDescription);
    const current = new URL(page.url());
    expect(current.searchParams.get("lang")).toBe("es");
    expect(current.searchParams.get("qa")).toBe("check");
    expect(current.searchParams.get("cache")).toBe("test");
    if (path.startsWith("?")) expect(current.searchParams.get("view")).toBe(path.split("=")[1]);
    if (path.endsWith(".html?")) {
      await expect(page.locator(".policy-page .eyebrow")).toHaveText("Pre-lanzamiento · no vigente");
    }
    if (path === "?view=scope") {
      await expect(page.getByText("Precio por cotizar")).toBeVisible();
      await expect(page.locator("form")).toHaveCount(0);
    }
    await page.locator("header .brand").click();
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await expect(h1).not.toHaveText(spanish);
    const returned = new URL(page.url());
    expect(returned.searchParams.get("qa")).toBe("check");
    expect(returned.searchParams.get("cache")).toBe("test");
  });
}

test("Spanish legal aliases remain a single-language no-JS document", async ({ page }) => {
  for (const path of ["policies-es.html", "privacy-es.html", "terms-es.html", "cookies-es.html", "scope-es.html", "accessibility-es.html"]) {
    await page.goto(base + path + "?qa=legal&cache=static");
    await expect(page.locator("html")).toHaveAttribute("lang", "es");
    await expect(page.locator("main[data-policy-page]")).toContainText("Pre-lanzamiento · no vigente");
    await expect(page.locator("main[data-policy-page] article").first()).toBeVisible();
    await expect(page.locator("main[data-policy-page]")).not.toContainText("Pre-launch · not effective");
  }
});

test("home separates local renovation samples from CGC development packages", async ({ page }) => {
  for (const [lang, title, expectedPaths] of [
    ["en", "Three useful parts of a renovation website.", ["materials", "work", "scope"]],
    ["es", "Tres partes útiles de un sitio de renovación.", ["materials", "work", "scope"]]
  ]) {
    await page.goto(base + "index.html?lang=" + lang + "&qa=packages&cache=test");
    const heroPath = await page.locator(".hero-photo").evaluate((image) => new URL(image.currentSrc).pathname);
    expect(heroPath).toBe(new URL("assets/morrow-kitchen-reference-720.webp", base).pathname);
    if (lang === "es") {
      await expect(page.locator("h1")).toHaveText("Mira qué cambia con cada acabado.");
      await expect(page.locator("body")).toContainText("Demo de sitio web CGC");
    }
    await expect(page.locator("#package-title")).toHaveText(title);
    await expect(page.locator(".home-grid .offer-price")).toHaveCount(0);
    await expect(page.locator(".home-grid .feature-detail")).toHaveCount(3);
    await expect(page.locator(".home-grid")).toHaveAttribute("aria-label", lang === "es" ? "Rutas de muestra para una renovación" : "Renovation planning samples");
    await expect(page.getByRole("link", { name: lang === "es" ? "Explorar el estudio de materiales" : "Explore the material study" })).toBeVisible();
    await expect(page.locator("[data-package]")).toHaveCount(3);
    expect(await page.locator(".detail-packages .offer-price").allTextContents()).toEqual(["US$4,800", "US$10,800", "US$18,500"]);
    await expect(page.locator(".detail-packages")).toContainText(lang === "es" ? "no son precios de renovación" : "not renovation prices");
    await expect(page.locator(".detail-packages")).toContainText(lang === "es" ? "opción solo web" : "website only");
    await expect(page.locator(".detail-packages")).toContainText(lang === "es" ? "un tipo de app que eliges" : "one app type you choose");
    await expect(page.locator(".package-scope")).toHaveCount(3);
    await expect(page.locator(".package-format")).toHaveCount(3);
    await expect(page.locator(".package-deliverable")).toHaveCount(3);
    await expect(page.locator(".package-destination")).toHaveCount(3);
    await expect(page.locator(".package-tools")).toHaveCount(3);
    await expect(page.locator(".package-exclusions")).toHaveCount(3);
    await expect(page.locator(".package-acceptance")).toHaveCount(3);
    await expect(page.locator(".package-cta")).toHaveCount(3);
    const packageHrefs = await page.locator("[data-package]").evaluateAll((cards) => cards.map((card) => card.querySelector(".package-cta")?.getAttribute("href")));
    expect(new Set(packageHrefs).size).toBe(3);
    const links = await page.locator(".home-grid > a").evaluateAll((anchors) => anchors.map((anchor) => anchor.getAttribute("href")));
    expect(links.map((href) => new URL(href, base).searchParams.get("view"))).toEqual(expectedPaths);
    expect(links[1]).toContain("filter=kitchen");
    expect(links.join(" ")).not.toMatch(/\$|€|\bUSD\b/i);
    expect(await page.locator('meta[name="description"]').getAttribute("content")).toBeTruthy();
  }
});

test("home keeps the primary decision visible in a short desktop viewport", async ({ page }) => {
  await page.setViewportSize({ width: 1272, height: 674 });
  for (const lang of ["en", "es"]) {
    await page.goto(base + "index.html?lang=" + lang + "&qa=viewport&cache=test");
    const actions = page.locator(".hero-actions");
    await expect(actions).toBeVisible();
    const box = await actions.boundingBox();
    expect(box).not.toBeNull();
    expect(box.y + box.height).toBeLessThanOrEqual(674);
  }
});

test("hero selects local WebP candidates for mobile and high-density desktop", async ({ browser }) => {
  for (const [width, height, deviceScaleFactor, expectedWidth] of [
    [390, 844, 1, 720],
    [1440, 900, 2, 1280]
  ]) {
    const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor, javaScriptEnabled: false });
    try {
      await context.route("**/*", async (route) => {
        if (!route.request().url().startsWith(base)) return route.abort();
        const response = await worker.fetch(new Request(route.request().url(), { method: route.request().method() }));
        return route.fulfill({ status: response.status, headers: Object.fromEntries(response.headers), body: Buffer.from(await response.arrayBuffer()) });
      });
      const page = await context.newPage();
      const imageResponses = [];
      page.on("response", (response) => {
        if (response.url().includes("morrow-kitchen-reference")) imageResponses.push(response);
      });
      await page.goto(base + "index.html?lang=en&qa=responsive-image");
      const image = page.locator(".hero-photo");
      const currentPath = await image.evaluate((element) => new URL(element.currentSrc).pathname);
      expect(currentPath).toBe(new URL("assets/morrow-kitchen-reference-" + expectedWidth + ".webp", base).pathname);
      const response = imageResponses.find((candidate) => candidate.url().endsWith("morrow-kitchen-reference-" + expectedWidth + ".webp"));
      expect(response).toBeDefined();
      expect((await response.body()).byteLength).toBeLessThan(expectedWidth === 720 ? 70_000 : 180_000);
    } finally {
      await context.close();
    }
  }
});

test("scope fallback explains the local handoff and construction boundary", async ({ page }) => {
  for (const [lang, heading, boundary] of [
    ["en", "A better-prepared conversation", "Not a quote"],
    ["es", "Una conversación mejor preparada", "No es una cotización"]
  ]) {
    await page.goto(base + "index.html?view=scope&lang=" + lang + "&qa=scope&cache=static");
    await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    await expect(page.getByRole("heading", { name: boundary })).toBeVisible();
    await expect(page.locator(".static-js-note")).toBeVisible();
    await expect(page.locator(".static-brief-grid")).toBeVisible();
  }
});
