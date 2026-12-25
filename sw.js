const CACHE_NAME = "bfc-cache-v599";
// v286: library files that never change between versions (OCR engine, barcode
// reader, PDF viewer, icons, Education PDFs) live in their own cache, kept from
// one version to the next. A version update now downloads only the app's own
// files (~18 MB) instead of everything (~53 MB): it finishes on weak signal and
// phones stop getting stuck on old versions. RULE: if a file in STATIC_FILES
// ever changes under the same name (an Education PDF replaced, a vendor
// upgrade), bump STATIC_CACHE - otherwise phones keep the old copy.
// v539 (Andy 2026-12-10 "run all system updates"): pdf.js 6.5, tesseract.js 7.0, zxing-wasm 3.1.8 changed files under
// the same names -> bfc-static-v2. v540 (Andy 2026-12-10 "Smaller scan file"): eng.traineddata.gz 10.9 MB combined ->
// 2.95 MB LSTM-only (4.0.0_best_int) under the same name -> bfc-static-v3.
const STATIC_CACHE = "bfc-static-v3";
// Library files whose contents changed under the same name, with the STATIC_CACHE number they changed in. Install
// copies one of these only out of a library cache at least that new (bfc-static-vN, N >= the number); from anything
// older it is downloaded fresh. caches.match() alone would also find the stale copy in an old library cache.
// RULE: with every STATIC_CACHE bump, add each file that changed under the same name with the new number.
const STATIC_CHANGED = {
  "./vendor/tesseract.min.js": 2,
  "./vendor/worker.min.js": 2,
  "./vendor/tesseract-core-simd-lstm.wasm.js": 2,
  "./vendor/tesseract-core-lstm.wasm.js": 2,
  "./vendor/zxing-reader.js": 2,
  "./vendor/zxing_reader.wasm": 2,
  "./vendor/eng.traineddata.gz": 3,
};
async function staticFromOld(url) {
  const since = STATIC_CHANGED[url];
  if (!since) return caches.match(url);
  for (const name of await caches.keys()) {
    const m = /^bfc-static-v(\d+)$/.exec(name);
    if (!m || +m[1] < since || name === STATIC_CACHE) continue;
    const hit = await (await caches.open(name)).match(url);
    if (hit) return hit;
  }
  return null;
}
// v464 (11-19 audit #7): thermostat wiring photos (tstat-img/, 177 files, 1.7 MB) are stored when first
// viewed, in this cache that every version keeps - they used to go into the version cache and vanish
// offline after each update. Served from here at once and refreshed from the web in the background
// when there is signal, so a photo replaced under the same name still updates.
const IMG_CACHE = "bfc-img-v1";
// Lighter first install (Andy 2026-12-10: "Daikin Checker page and Education PDFs ... download the first
// time they're opened instead of with the install"). These 6 files (~4 MB, each opened about once a month)
// are no longer downloaded at install. The first time one is opened with signal it is stored in this cache,
// which every version keeps (same model as IMG_CACHE above): after that it opens offline, answered from here
// at once and refreshed from the web in the background when there is signal, so a file replaced under the
// same name still updates (one open later). Phones that already hold them (v539 and older) keep their
// copies: activate moves them here. Each file must also pass a content check (LAZY_OK) before it is
// stored, so a captive portal's HTML page is never kept as a handout or as the Checker.
const LAZY_CACHE = "bfc-lazy-v1";
const LAZY_FILES = [
  "./dchecker/index.html",
  "./education/superheat-subcooling.pdf",
  "./education/thermostat-wiring-heat-pump.pdf",
  "./education/thermostat-wiring-ac-gas-furnace.pdf",
  "./education/furnace-pressure-switch-testing.pdf",
  "./education/furnace-gas-pressure-check.pdf",
];
const LAZY_PATHS = LAZY_FILES.map((u) => new URL(u, self.location.href).pathname);
// true = this response really is the file (not an error, a redirect, another site or a portal page).
async function LAZY_OK(path, response) {
  if (!response || !response.ok || response.type !== "basic" || response.redirected) return false;
  const type = response.headers.get("content-type") || "";
  try {
    if (/\.pdf$/.test(path)) {
      if (!/application\/pdf/i.test(type)) return false;
      const head = new Uint8Array(await response.clone().arrayBuffer(), 0, 5);
      return String.fromCharCode(...head) === "%PDF-";
    }
    if (!/text\/html/i.test(type)) return false;
    return (await response.clone().text()).slice(0, 4096).includes("<title>D-Checker");
  } catch (e) { return false; }
}
// The OCR worker is created LSTM-only (createWorker("eng", 1)), so it only ever
// loads one of the two -lstm builds: SIMD on any phone from the last several
// years, the plain one on very old phones. Same test the OCR worker itself runs
// (WebAssembly SIMD feature check), so the file precached here is the file it
// asks for. The two non-LSTM builds (9 MB) could never load and are gone.
const SIMD = (() => {
  try { return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])); }
  catch (e) { return false; }
})();
const STATIC_FILES = [
  "./vendor/tesseract.min.js",
  "./vendor/worker.min.js",
  SIMD ? "./vendor/tesseract-core-simd-lstm.wasm.js" : "./vendor/tesseract-core-lstm.wasm.js",
  "./vendor/eng.traineddata.gz",
  "./vendor/jspdf.umd.min.js",
  "./vendor/zxing-reader.js",
  "./vendor/zxing_reader.wasm",
  "./pdfjs/pdf.min.mjs",
  "./pdfjs/pdf.worker.min.mjs",
  "./pdfjs/wasm/jbig2.wasm",
  "./pdfjs/wasm/openjpeg.wasm",
  "./icons/brackett-logo.png",
  "./icons/brackett-mascot-wave.png",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/icon-maskable-512.png",
];
const APP_SHELL = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./pt-data.js",
  "./data.js",
  "./symptoms.js",
  "./unit-scenarios.js",
  "./followups.js",
  "./charging-charts.js",
  "./daikin-sensors.js",
  "./brand-sensors.js",
  "./sensors.js",
  "./toolbox.js",
  "./thermostats.js",
  "./generators.js",
  "./kohler-gens.js",
  "./weather.js",
  "./maint.js",
  "./bulletins.js",
  "./inventory.js",
  "./guides/daikin-checker-guide.html",
  "./manuals-seed/seed-index.js",
  "./manifest.json",
];
// Update without downloading the whole app again (speed audit 2026-11-12, finding 2: every update
// fetched all 6.4 MB although the median version changes 0.83 MB; on slow 4G the Updating screen
// gave up before the download ended). SHELL_HASHES is the SHA-256 (first 20 hex digits) of each
// APP_SHELL file exactly as published, written by  node tools/shell-hashes.js  (it reads the
// files from the git index, i.e. the bytes the web host serves - not the CRLF working copies).
// Install copies a file from the previous version's cache instead of downloading it ONLY when
// all of these hold; in every other case it downloads the file as it always did:
//   1. this list names a hash for the file,
//   2. the bytes in the old cache hash to exactly that value (checked here, on the phone),
//   3. the app.js just downloaded for THIS version hashes to the value the list holds for it.
// Rule 3 is the guard against a list nobody regenerated: every version changes app.js
// (APP_VERSION), so a list left over from an earlier version never matches and nothing is reused.
// app.js itself is always downloaded. An empty list ({}) or one left over from an earlier version
// simply means "download everything", exactly as before. RULE: the list is regenerated as the
// LAST step before the commit, after every other file is staged. The one unsafe order is
// regenerate -> change another app file -> commit without regenerating: phones would keep their
// old copy of that file.  node tools/shell-hashes.js --check  exits 1 for exactly that state
// (and passes a matching or a merely left-over list); run it as a publish gate / pre-commit hook.
// SHELL_HASHES:BEGIN
const SHELL_HASHES = {
  "./index.html": "7b8d92859db92204c2b7",
  "./style.css": "7c450443f3f9e861b441",
  "./app.js": "688e49f1388e615826fc",
  "./pt-data.js": "683d0d877945d72a0b2a",
  "./data.js": "1f0a32793cafea212640",
  "./symptoms.js": "824a19ae36861a459253",
  "./unit-scenarios.js": "4a0a68497e1000152a8d",
  "./followups.js": "d2094ee062f8ece63d52",
  "./charging-charts.js": "af52acadc80c259afafa",
  "./daikin-sensors.js": "9e76c4d5d59b3b9bc604",
  "./brand-sensors.js": "731df2e88bce24521e44",
  "./sensors.js": "8c995965d00c0d577010",
  "./toolbox.js": "c67328fc6c22100d95ec",
  "./thermostats.js": "183b4564bad583d97945",
  "./generators.js": "55fc970e07b90a372141",
  "./kohler-gens.js": "a3c07e4c7ac0c17a330f",
  "./weather.js": "5b9215e305c303ac986f",
  "./maint.js": "989b39e382584796a4c9",
  "./bulletins.js": "6403cf5b5eb6439be626",
  "./inventory.js": "9687f346e000d17e97ad",
  "./guides/daikin-checker-guide.html": "0d7a518082b6f948041a",
  "./manuals-seed/seed-index.js": "957bb895b7697d4e51f9",
  "./manifest.json": "c2c8a09eeaf36eba555a",
};
// SHELL_HASHES:END
const shellHash = async (bytes) => {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  let s = "";
  for (let i = 0; i < 10; i++) s += d[i].toString(16).padStart(2, "0");
  return s;
};
// url -> Response from another version's cache (newest first), for every APP_SHELL file whose
// cached bytes hash to the value SHELL_HASHES publishes. app.js is never in it.
async function reusePlan() {
  const plan = new Map();
  if (!self.crypto || !crypto.subtle || !SHELL_HASHES["./app.js"]) return plan;
  // v464 (11-19 audit #8): THIS version's own cache comes first. An install that failed partway (weak
  // signal) now leaves the files that did arrive there, and the next try keeps each one whose bytes hash
  // to the published value instead of starting over from zero. Any other version's cache is next.
  const olds = (await caches.keys())
    .map((n) => [n, n === CACHE_NAME ? Infinity : +((/^bfc-cache-v(\d+)$/.exec(n) || [])[1] || 0)])
    .filter((x) => x[1])
    .sort((a, b) => b[1] - a[1]);
  for (const url of APP_SHELL) {
    if (url === "./app.js") continue;
    const want = SHELL_HASHES[url === "./" ? "./index.html" : url];   // "./" is index.html
    if (!want) continue;
    for (const [name] of olds) {   // normally exactly one: the version this phone runs now
      try {
        const hit = await (await caches.open(name)).match(url);
        if (!hit || hit.status !== 200) continue;
        if ((await shellHash(await hit.clone().arrayBuffer())) === want) { plan.set(url, hit); break; }
      } catch (e) {}
    }
  }
  return plan;
}

self.addEventListener("install", (event) => {
  // Fetch with {cache:"reload"} instead of cache.addAll() — addAll() honors the
  // browser's regular HTTP cache, so a stale HTTP-cache entry for any shell file
  // would keep getting baked into every new cache version forever. Forcing a
  // real network hit here means a version bump always picks up real changes.
  // ...and check response.ok, which cache.addAll() used to do for us. fetch()
  // only rejects on NETWORK failure, so without this a 404 from a half-finished
  // deploy — or a captive portal answering 200 text/html for every URL, which is
  // exactly what customer and hotel Wi-Fi does — gets cached AS app.js. Install
  // would report success, activate would delete the known-good old cache, and
  // every phone would be left serving a portal page as the app, offline, until
  // the next version bump AND clean signal. Throwing here fails the install, so
  // the previous version stays in place.
  const fetchChecked = (url) => fetch(url, { cache: "reload" }).then((response) => {
    if (!response.ok) throw new Error("precache " + url + " -> HTTP " + response.status);
    const type = response.headers.get("content-type") || "";
    // A portal can also answer 200 — reject HTML standing in for code/data/libraries.
    if (/\.(m?js|json|css|wasm|gz|pdf|png)$/.test(url) && /text\/html/i.test(type)) {
      throw new Error("precache " + url + " -> got HTML, looks like a captive portal");
    }
    return response;
  });
  event.waitUntil((async () => {
    // Library files: keep what this phone already has. Anything missing comes
    // from the previous version's cache if it is still there (the one-time move
    // from the old all-in-one cache), else from the network.
    const stat = await caches.open(STATIC_CACHE);
    await Promise.all(STATIC_FILES.map(async (url) => {
      if (await stat.match(url)) return;
      // v539/v540: a file changed under the same name is never copied from a library cache older than
      // its change (staticFromOld) - it is downloaded fresh instead.
      const old = await staticFromOld(url);
      await stat.put(url, old && old.ok ? old : await fetchChecked(url));
    }));
    // Files the previous version's cache already holds byte-for-byte as this version publishes
    // them (see SHELL_HASHES above). Any doubt, any error -> not in the plan -> downloaded.
    // Worked out while app.js is already downloading, so it costs the update no time.
    const reusing = reusePlan().catch(() => new Map());
    const cache = await caches.open(CACHE_NAME);
    // Tell the open app how the download is going, so its Updating screen can give up when
    // NOTHING has arrived for a while rather than at a fixed time. Best effort only.
    const progress = { files: 0, total: APP_SHELL.length, bytes: 0, reused: 0, last: 0 };
    const report = (force) => {
      const now = Date.now();
      if (!force && now - progress.last < 700) return;
      progress.last = now;
      try {
        self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((pages) => pages.forEach((c) => {
          try { c.postMessage({ type: "bfc-update-progress", version: CACHE_NAME.replace("bfc-cache-", ""), files: progress.files, total: progress.total, bytes: progress.bytes, reused: progress.reused }); } catch (e) {}
        })).catch(() => {});
      } catch (e) {}
    };
    const count = (response) => {
      // Reads a COPY of the body only to count bytes as they arrive; the original goes to the cache.
      try {
        const reader = response.clone().body.getReader();
        const pump = () => reader.read().then((r) => { if (r.done) return; progress.bytes += r.value.length; report(false); return pump(); });
        pump().catch(() => {});
      } catch (e) {}
    };
    // Settles once this version's app.js is in hand: true = its hash is the one SHELL_HASHES
    // holds, so the list was made for exactly this version and reuse is allowed.
    let listProven, failed = false;
    const listOk = new Promise((resolve) => { listProven = resolve; });
    const download = (url) => fetchChecked(url).then(async (response) => {
      if (url === "./app.js") {
        // v336 (audit CODE-03b): right after a publish the web host can still hand out the previous
        // app.js for a few minutes. Storing that under this version's name would leave the phone
        // running the old version for good (and showing the Updating screen on every open). Refuse
        // it: the install fails, the previous version stays, and the next check tries again.
        const bytes = await response.clone().arrayBuffer();
        const m = new TextDecoder().decode(bytes).match(/const APP_VERSION = "([^"]+)"/);
        if (m && m[1] !== CACHE_NAME.replace("bfc-cache-", "")) throw new Error("precache app.js is " + m[1] + ", not " + CACHE_NAME + " - old copy from the web host, try later");
        const mine = SHELL_HASHES["./app.js"] ? await shellHash(bytes).catch(() => "") : "";
        listProven(!!mine && mine === SHELL_HASHES["./app.js"]);
      }
      count(response);
      await cache.put(url, response);
      progress.files++; report(true);
    });
    try {
      await Promise.all(APP_SHELL.map(async (url) => {
        if (url === "./app.js") return download(url);   // always downloaded: it proves the version and the list
        const old = (await reusing).get(url);
        if (!old) return download(url);
        const proven = await listOk;
        if (failed) return;                    // app.js never arrived: this install is over
        if (!proven) return download(url);     // list not made for this version: download as always
        try { await cache.put(url, old); } catch (e) { return download(url); }
        progress.files++; progress.reused++; report(true);
      }));
    } catch (err) {
      failed = true; listProven(false);   // release the files still waiting on app.js; they stop
      // v464: the half-filled cache under this version's name STAYS, so the next try only fetches what
      // is missing (reusePlan hash-checks every kept file first). Safe since v345: the running version
      // answers only from its own caches, never this one, and activate deletes it once any later
      // install succeeds. app.js is still downloaded every try (it proves the version and the list).
      throw err;
    }
  })());
  self.skipWaiting();
});

// v564 (Andy 2026-12-16: "can we make it actively update the program even if it is not running"):
// Chrome on Android wakes this worker now and then (it picks the times, roughly daily, more for apps
// used often) for an INSTALLED app that registered "bfc-update-check" (app.js). It looks for a new
// version and downloads it, so the next open starts on it. Waits only until the new worker is
// "installed" (its download done) - waiting for "activated" could hold up its own activation.
self.addEventListener("periodicsync", (event) => {
  if (event.tag !== "bfc-update-check") return;
  event.waitUntil((async () => {
    await self.registration.update();
    const w = self.registration.installing;
    if (!w) return;
    await new Promise((res) => {
      const done = () => { if (w.state !== "installing") res(); };
      w.addEventListener("statechange", done);
      done();
    });
  })().catch(() => {}));
});

// Versions before v303 have no forced update: their page only offers a reload, so a tech could keep
// working on the old code for the rest of the day. When this worker replaces one of them it reloads
// the open app itself (Andy 2026-10-20: "so they dont have a choice"). Newer pages reload on their
// own at a safe moment, so they are left alone.
const FORCED_UPDATE_SINCE = 303;
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = (await caches.keys()).filter((n) => n !== CACHE_NAME && n !== STATIC_CACHE && n !== IMG_CACHE && n !== LAZY_CACHE);
    const oldVersions = names.map((n) => +((/^bfc-cache-v(\d+)$/.exec(n) || [])[1] || 0)).filter(Boolean);
    // v464: thermostat photos a tech already viewed under an older version move to the kept cache.
    try {
      const img = await caches.open(IMG_CACHE);
      for (const n of [CACHE_NAME, ...names]) {
        const c = await caches.open(n);
        for (const req of await c.keys()) {
          if (!new URL(req.url).pathname.includes("/tstat-img/")) continue;
          if (!(await img.match(req))) { const r = await c.match(req); if (r && r.ok && /^image\//i.test(r.headers.get("content-type") || "")) await img.put(req, r); }
          if (n === CACHE_NAME) await c.delete(req);
        }
      }
    } catch (e) {}
    // Lighter first install: the Checker page and the Education PDFs a phone already holds (precached by
    // v539 and older, in the version cache / library cache) move to the kept lazy cache, newest version
    // first, so they still open offline; the library cache then drops its copies of the PDFs.
    try {
      const lazy = await caches.open(LAZY_CACHE);
      const ver = (n) => n === STATIC_CACHE ? -1 : +((/^bfc-cache-v(\d+)$/.exec(n) || [])[1] || 0);
      const from = [CACHE_NAME, STATIC_CACHE, ...names].sort((a, b) => (a === CACHE_NAME ? -1 : b === CACHE_NAME ? 1 : ver(b) - ver(a)));
      for (const n of from) {
        const c = await caches.open(n);
        for (const url of LAZY_FILES) {
          const r = await c.match(url);
          if (!r) continue;
          if (!(await lazy.match(url)) && (await LAZY_OK(LAZY_PATHS[LAZY_FILES.indexOf(url)], r))) await lazy.put(url, r);
          if (n === CACHE_NAME || n === STATIC_CACHE) await c.delete(url);
        }
      }
    } catch (e) {}
    await Promise.all(names.map((n) => caches.delete(n)));
    await self.clients.claim();
    // NOT awaited: the reload's own request waits until this worker has finished activating, so
    // waiting on it here would deadlock (the page hung on the old version in the v273 test).
    if (oldVersions.length && Math.min(...oldVersions) < FORCED_UPDATE_SINCE) {
      self.clients.matchAll({ type: "window" }).then((pages) => pages.forEach((c) => c.navigate(c.url).catch(() => {})));
    }
  })());
});

// Cache-first for app shell, so the tool works with zero signal in the field.
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  // Manual PDFs are on-demand: the app stores them in IndexedDB itself, so
  // caching them here too would double the storage.
  //
  // This used to test `path.endsWith(".pdf")`, which only caught the 87 manuals
  // on raw.githubusercontent.com. The other 209 are Lennox Scene7 assets with
  // EXTENSIONLESS paths (/is/content/lennoxinternational/100230-01-000), so every
  // Lennox manual was being stored twice — once here and once in IndexedDB — and
  // "Remove download" only clears IndexedDB, so the space never actually came
  // back. Cache-first also meant a re-download silently served the stale copy.
  // Skip by ORIGIN instead: anything not served from this app is not app shell.
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  // v285: but NOT the manual list itself (seed-index.js is in APP_SHELL). The
  // folder-wide skip sent it to the network on every open - ~60% of startup on
  // good wifi, a hang on weak signal, and an empty Manuals list offline once the
  // browser's own cache had expired.
  if (url.pathname.includes("/manuals-seed/") && !url.pathname.endsWith("/seed-index.js")) return;
  // Ask Anything's library page text (manuals-text/*.json) is fetched at run
  // time from the Cloudflare R2 manuals Worker (brackett-manuals.andy-4ae.workers.dev,
  // since v267; raw.githubusercontent.com before) — cross-origin, so the check above
  // already leaves it alone — and the app caches it in its own IndexedDB with
  // an LRU cap. Never cache it here as well, even if it is ever served from
  // this origin.
  if (url.pathname.includes("/manuals-text/")) return;
  // v315: the app reads sw.js itself to learn the newest version; never answer that
  // from (or store it in) this cache, or the check reads the old version forever.
  if (url.pathname.endsWith("/sw.js")) return;
  // v345: look only in THIS version's caches. caches.match() searches every cache, oldest first,
  // and the old version's cache is still there for a moment while activate deletes it - so the
  // forced reload right after an update got the OLD app.js back and the phone stayed old
  // (Cameron v304 / Joe v308 10-19/20: "forced update" then reopened on the same version;
  // reproduced in scratch\sw-race\e2e-old-phone.js).
  const ownMatch = (req) => caches.open(CACHE_NAME).then((c) => c.match(req))
    .then((hit) => hit || caches.open(STATIC_CACHE).then((c) => c.match(req)));
  // Lighter first install: stored the first time opened, kept by every version (see LAZY_CACHE above).
  // Keyed by the file's own URL (no query), so the Checker's #saved= / #live links all share one copy.
  const lazyAt = LAZY_PATHS.indexOf(url.pathname);
  if (lazyAt >= 0) {
    const key = LAZY_FILES[lazyAt];
    const fresh = (lazy, req) => fetch(req).then((response) => {
      // The page gets the response at once; the copy is checked and stored alongside.
      const copy = response.clone();
      const store = LAZY_OK(url.pathname, copy).then((ok) => ok && lazy.put(key, copy)).catch(() => {});
      try { event.waitUntil(store); } catch (e) {}
      return response;
    });
    event.respondWith(caches.open(LAZY_CACHE).then((lazy) => lazy.match(key).then((hit) => {
      if (!hit) return fresh(lazy, event.request).catch(() => event.request.mode === "navigate"
        // Offline and never opened: a short note instead of the whole app inside the Checker's frame.
        ? new Response("<!doctype html><meta charset=utf-8><meta name=viewport content='width=device-width'><body style='font:16px system-ui;padding:24px;color:#101820'><h2 style='color:#003A70'>No signal</h2><p>The D-Checker viewer is saved on this phone the first time it is opened with signal. Open it once with signal and it will work offline after that.</p>", { headers: { "Content-Type": "text/html; charset=utf-8" } })
        : Response.error());
      // Refresh in the background; the stored copy answers now. A request of its own: the page's own
      // request is cancelled when the tech closes the Checker, which would cancel the refresh with it.
      const bg = fresh(lazy, new Request(url.origin + url.pathname)).catch(() => {});
      try { event.waitUntil(bg); } catch (e) {}
      return hit;
    })));
    return;
  }
  if (url.pathname.includes("/tstat-img/")) {
    const fresh = (img) => fetch(event.request).then((response) => {
      if (response.ok && response.type === "basic" && /^image\//i.test(response.headers.get("content-type") || "")) img.put(event.request, response.clone()).catch(() => {});
      return response;
    });
    event.respondWith(caches.open(IMG_CACHE).then((img) => img.match(event.request).then((hit) => {
      if (!hit) return fresh(img).catch(() => Response.error());
      const bg = fresh(img).catch(() => {});   // refresh in the background; the stored copy answers now
      try { event.waitUntil(bg); } catch (e) {}
      return hit;
    })));
    return;
  }
  event.respondWith(
    ownMatch(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request)
        .then((response) => {
          // Same reasoning as install: never cache an error or a portal page.
          if (response.ok && response.type === "basic") {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy)).catch(() => {});
          }
          return response;
        })
        .catch(() =>
          // Offline with nothing cached for this exact URL. The old code did
          // `.catch(() => cached)` here, but `cached` is always undefined on
          // this branch — a truthy one already returned above — so respondWith
          // got undefined and the browser reported a network error anyway.
          // For a navigation, fall back to the app shell so the tech lands in
          // the app instead of a browser error page; query strings and deep
          // links included.
          event.request.mode === "navigate"
            ? ownMatch("./index.html").then((shell) => shell || Response.error())
            : Response.error()
        );
    })
  );
});
