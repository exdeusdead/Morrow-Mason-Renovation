const portalPrefix = "/r/morrow-mason-renovation";
const views = ["home", "work", "materials", "scope"];
const securityHeaders = {
  "Content-Security-Policy": "default-src 'self'; base-uri 'self'; object-src 'none'; frame-ancestors 'none'; form-action 'none'; connect-src 'none'; img-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "X-Robots-Tag": "noindex, nofollow"
};

function secureResponse(body, status = 200, headers = {}) {
  return new Response(body, { status, headers: { ...securityHeaders, ...headers } });
}

function matchesEntityTag(header, etag) {
  if (!header) return false;
  const expected = etag.replace(/^W\//, "");
  return header.split(",").some((candidate) => {
    const value = candidate.trim();
    return value === "*" || value.replace(/^W\//, "") === expected;
  });
}

function pageFor(path, url, lang) {
  const pages = documents[lang];
  if (path !== "/" && path !== "/index.html") {
    const filename = path.slice(1);
    const legalAlias = filename.match(/^(policies|privacy|terms|cookies|scope|accessibility)-es\.html$/);
    if (legalAlias) return documents.es.legal[legalAlias[1] + ".html"] || null;
    return Object.hasOwn(pages.legal, filename) ? pages.legal[filename] : null;
  }
  const view = url.searchParams.get("view");
  if (view === "scope") return pages.scope;
  if (view === "work") {
    const filter = url.searchParams.get("filter");
    return Object.hasOwn(pages.work, filter) ? pages.work[filter] : pages.work.all;
  }
  if (view === "materials") {
    const values = config.groups.map((group) => {
      const key = url.searchParams.get(group);
      return config.options[group].includes(key) ? key : config.defaults[group];
    });
    return pages.materials[values.join("/")];
  }
  return pages.home;
}

function withNavigationContext(html, url, lang) {
  return html.replace(/<a\b[^>]*\shref="(?:\?[^"]+|[a-z]+\.html[^"]*)"/g, (markup) => {
    const raw = markup.match(/\shref="([^"]+)"/)[1].replaceAll("&amp;", "&");
    const target = new URL(raw, url);
    const languageSwitch = markup.includes('class="static-language"');
    if (!languageSwitch) target.searchParams.set("lang", lang);
    const keys = languageSwitch ? ["qa", "cache", "view", "filter", ...config.groups] : ["qa", "cache"];
    for (const key of keys) {
      if (key === "view" && !views.includes(url.searchParams.get(key))) continue;
      for (const value of url.searchParams.getAll(key)) target.searchParams.append(key, value);
    }
    const path = raw.startsWith("?") ? "" : target.pathname.split("/").pop();
    const href = (path + target.search + target.hash).replaceAll("&", "&amp;").replaceAll('"', "&quot;");
    return markup.replace(/\shref="[^"]*"/, ' href="' + href + '"');
  });
}

export default {
  fetch(request) {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return secureResponse(null, 405, { Allow: "GET, HEAD" });
    }
    const url = new URL(request.url);
    if (url.pathname === portalPrefix) {
      url.pathname += "/";
      return secureResponse(null, 308, { Location: url.toString() });
    }
    const path = url.pathname.startsWith(portalPrefix + "/") ? url.pathname.slice(portalPrefix.length) : url.pathname;
    const head = request.method === "HEAD";
    if (Object.hasOwn(assets, path)) {
      const asset = assets[path];
      const headers = {
        "Cache-Control": "private, max-age=0, must-revalidate",
        "Content-Type": asset.type,
        ETag: asset.etag
      };
      if (matchesEntityTag(request.headers.get("If-None-Match"), asset.etag)) {
        return secureResponse(null, 304, headers);
      }
      const body = asset.encoding === "base64"
        ? Uint8Array.from(atob(asset.body), (character) => character.charCodeAt(0))
        : asset.body;
      return secureResponse(head ? null : body, 200, headers);
    }
    const language = url.searchParams.get("lang") === "es" || /-(?:es)\.html$/i.test(url.pathname) ? "es" : "en";
    const page = pageFor(path, url, language);
    if (!page) return secureResponse(null, 404);
    return secureResponse(head ? null : withNavigationContext(page, url, language), 200, {
      "Content-Type": "text/html; charset=utf-8", "Content-Language": language, "Cache-Control": "private, no-store"
    });
  }
};
