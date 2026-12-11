const STATIC_CACHE = "academique-shell-v42";
const PDF_CACHE = "academique-pdf-v2";
const APP_FILES = [
  "./",
  "./index.html",
  "./styles.css",
  "./sun-ia.css",
  "./sun-understanding.js",
  "./sun-language.js",
  "./sun-language-corpus.js",
  "./sun-memory.js",
  "./sun-evidence.js",
  "./sun-response.js",
  "./sun-generator.js",
  "./sun-training-corpus.js",
  "./sun-autoregressive.js",
  "./sun-learning.js",
  "./sun-reasoning.js",
  "./sun-v1-loader.js",
  "./sun-v1-runtime.js.gz",
  "./sun-code.js",
  "./sun-deliberation.js",
  "./sun-brain.js",
  "./sun-ia.js",
  "./app.js",
  "./manifest.webmanifest",
  "./icon.svg",
  "./pdf/lecon-01-reader.html",
  "./pdf/lecon-01-content.md.gz.b64",
  "./pdf/reader.html",
  "./courses/catalog.json",
  "./knowledge/catalog.json",
  "./pdf/lecon-01.md",
  "./pdf/lecon-02.md",
  "./pdf/lecon-03.md",
  "./pdf/lecon-04.md",
  "./courses/ia/lesson-01.md",
  "./courses/ia/lesson-02.md",
  "./courses/ia/lesson-03.md",
  "./courses/ia/lesson-04.md",
  "./courses/ia/lesson-05.md",
  "./courses/ia/lesson-06.md",
  "./courses/ia/lesson-07.md",
  "./courses/ia/lesson-08.md",
  "./courses/ia/lesson-09.md",
  "./courses/ia/lesson-10.md",
  "./courses/python/lesson-05.md",
  "./courses/python/lesson-06.md",
  "./courses/python/lesson-07.md",
  "./courses/python/lesson-08.md",
  "./courses/python/lesson-09.md",
  "./courses/python/lesson-10.md",
  "./courses/python/lesson-11.md",
  "./courses/python/lesson-12.md",
  "./courses/python/lesson-13.md",
  "./courses/discord/lesson-01.md",
  "./courses/discord/lesson-02.md",
  "./courses/discord/lesson-03.md",
  "./courses/discord/lesson-04.md",
  "./courses/discord/lesson-05.md",
  "./courses/discord/lesson-06.md",
  "./courses/discord/lesson-07.md",
  "./courses/discord/lesson-08.md",
  "./courses/discord/lesson-09.md",
  "./courses/discord/lesson-10.md",
  "./courses/web/lesson-01.md",
  "./courses/web/lesson-02.md",
  "./courses/web/lesson-03.md",
  "./courses/web/lesson-04.md",
  "./courses/web/lesson-05.md",
  "./courses/web/lesson-06.md",
  "./courses/web/lesson-07.md",
  "./courses/web/lesson-08.md",
  "./courses/web/lesson-09.md",
  "./courses/web/lesson-10.md",
  "./knowledge/python-practice.md",
  "./knowledge/ia-foundations.md",
  "./knowledge/web-practices.md",
  "./knowledge/discord-development.md",
  "./knowledge/security-and-privacy.md",
  "./knowledge/french-math-foundations.md",
  "./apps/python-console-3/index.html",
  "./apps/python-console-3/styles.css",
  "./apps/python-console-3/app.js",
  "./apps/python-console-3/python.worker.js",
  "./apps/python-console-3/sw.js",
  "./apps/python-console-3/manifest.webmanifest",
  "./apps/python-console-3/icon.svg"
];

function isVerifiedPublicDocument(item) {
    const nonEmpty = value => typeof value === "string" && value.trim().length > 0;
    const isIsoDate = value => {
      const match = String(value || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
      if (!match) return false;
      const year = Number(match[1]);
      const month = Number(match[2]);
      const day = Number(match[3]);
      if (year < 1 || month < 1 || month > 12 || day < 1) return false;
      const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
      const daysPerMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
      return day <= daysPerMonth[month - 1];
    };
    const reservedHosts = new Set([
      "example.com", "example.net", "example.org", "example.test",
      "example.invalid", "localhost"
    ]);
    const isHttpsUrl = value => {
      try {
        const url = new URL(value);
        const host = url.hostname.toLowerCase().replace(/\.$/, "");
        return url.protocol === "https:" && Boolean(host) &&
          !url.username && !url.password &&
          !reservedHosts.has(host) &&
          ![".example", ".test", ".invalid", ".localhost"].some(suffix => host.endsWith(suffix)) &&
          !Array.from(reservedHosts).some(reserved => host.endsWith("." + reserved));
      } catch (_) {
        return false;
      }
    };
    const placeholderLicenses = new Set([
      "inconnue", "unknown", "n/a", "à vérifier", "a verifier",
      "licence ou autorisation de redistribution", "non précisée",
      "non precisee", "nom exact de la licence", "licence exacte", "licence"
    ]);
    const license = String(item && item.license || "").trim().toLowerCase();
    return Boolean(item &&
      item.approved === true &&
      item.reviewed === true &&
      item.verification_status === "manual_review_complete_approved_for_publication" &&
      typeof item.path === "string" &&
      /^knowledge\/imported\/[a-z0-9][a-z0-9.-]*\.md$/i.test(item.path) &&
      !item.path.includes("..") &&
      nonEmpty(item.title) &&
      nonEmpty(item.discipline) &&
      nonEmpty(item.author_organization) &&
      isHttpsUrl(item.canonical_source_url) &&
      /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(String(item.language || "")) &&
      nonEmpty(item.license) &&
      !placeholderLicenses.has(license) &&
      isHttpsUrl(item.license_url) &&
      item.format === "pdf" &&
      item.extraction_status === "text_layer_extracted" &&
      item.extraction_method === "pypdf" &&
      /^[a-f0-9]{64}$/i.test(String(item.sha256 || "")) &&
      isIsoDate(item.collection_date) &&
      (!nonEmpty(item.publication_date) || isIsoDate(item.publication_date))
    );
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE)
      .then((cache) => cache.addAll(APP_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => key.startsWith("academique-shell-") && key !== STATIC_CACHE)
        .map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.endsWith("/courses/catalog.json")) {
    event.respondWith(
      fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      }).catch(() => caches.match(request).then((cached) => cached || new Response(
        '{"version":1,"subjects":[]}',
        { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" } }
      )))
    );
    return;
  }

  if (url.pathname.endsWith("/knowledge/catalog.json")) {
    const update = fetch(request).then(async (response) => {
      if (!response.ok) return response;
      const catalogCopy = response.clone();
      await caches.open(STATIC_CACHE).then((cache) => cache.put(request, catalogCopy));

      let catalog;
      try {
        catalog = await response.clone().json();
      } catch (_) {
        return response;
      }
      const approved = Array.isArray(catalog.documents)
        ? catalog.documents.filter(isVerifiedPublicDocument)
        : [];
      const assets = [];
      approved.slice(0, 50).forEach((item) => {
        if (typeof item.path === "string" &&
            /^knowledge\/imported\/[a-z0-9][a-z0-9.-]*\.md$/i.test(item.path) &&
            !item.path.includes("..")) assets.push({ path: item.path, cache: STATIC_CACHE });
        if (typeof item.pdf === "string" &&
            /^knowledge\/pdfs\/(?:imported\/)?[a-z0-9][a-z0-9.-]*\.pdf$/i.test(item.pdf) &&
            !item.pdf.includes("..")) assets.push({ path: item.pdf, cache: PDF_CACHE });
      });

      await Promise.all(assets.map(async (asset) => {
        const target = new URL("./" + asset.path, self.location.href);
        if (target.origin !== self.location.origin) return;
        try {
          const stored = await fetch(target.href, { credentials: "same-origin" });
          if (!stored.ok) return;
          await caches.open(asset.cache).then((cache) => cache.put(target.href, stored.clone()));
        } catch (_) {
          // L'application reste utilisable même si un document supplémentaire est absent.
        }
      }));
      return response;
    });
    event.waitUntil(update.then(() => undefined).catch(() => undefined));
    event.respondWith(update.catch(() => caches.match(request).then((cached) => cached || new Response(
      '{"version":1,"documents":[]}',
      { status: 200, headers: { "Content-Type": "application/json; charset=utf-8" } }
    ))));
    return;
  }

  if (url.pathname.toLowerCase().endsWith(".pdf")) {
    const update = fetch(request).then((response) => {
      if (response.ok) {
        return caches.open(PDF_CACHE).then((cache) => cache.put(request, response.clone())).then(() => response);
      }
      return response;
    }).catch(() => null);

    event.waitUntil(update.then(() => undefined));
    event.respondWith(
      caches.open(PDF_CACHE).then((cache) => cache.match(request)).then((cached) => {
        if (cached) return cached;
        return update.then((response) => response || new Response(
          "Ce document n’est pas encore disponible hors connexion. Reconnecte-toi pour le télécharger.",
          { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } }
        ));
      })
    );
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      }).catch(() => caches.match(request).then((cached) => cached || caches.match("./index.html")))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(STATIC_CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});