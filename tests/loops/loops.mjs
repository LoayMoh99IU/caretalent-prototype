// Feature-loop tests for the role-page prototype (docs/feature-loops.md, L1-L27),
// plus link and not-found checks. Runs in a headless browser against the two static sites
// that scripts/build-site.sh makes: the nurse site, and the team's copy under /team.
//
//   NURSE_URL          nurse site, built with NEXT_PUBLIC_PROTO_DB=local  (default http://localhost:4310/caretalent-prototype/)
//   BASE_URL           the team's copy from the same build                (default http://localhost:4310/caretalent-prototype/team/)
//   OFFLINE_NURSE_URL, OFFLINE_BASE_URL  the same two built with NEXT_PUBLIC_PROTO_DB=offline (default port 4311), for L14
//   NURSE_OUT          folder with the built files behind NURSE_URL, for L15 (default tests/loops/.builds/local/out)
//   CT_CHROME_PATH    Chrome/Chromium to use; if unset, @sparticuz/chromium's executablePath()
//   CT_PW_DIR         folder whose node_modules has playwright-core (and @sparticuz/chromium); default: this project, then /home/user/pw
//   LOOPS             optional comma list to run only some, e.g. LOOPS=L6,L7,X1
//
// One browser context per loop, so the nurse and recruiter pages share localStorage
// (in local mode they talk through it). Nurse pages use 390x844, recruiter pages 1280x800.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { join } from "node:path";
import { readdir, readFile } from "node:fs/promises";

const NURSE_URL = process.env.NURSE_URL ?? "http://localhost:4310/caretalent-prototype/";
const BASE_URL = process.env.BASE_URL ?? "http://localhost:4310/caretalent-prototype/team/";
const OFFLINE_NURSE_URL = process.env.OFFLINE_NURSE_URL ?? "http://localhost:4311/caretalent-prototype/";
const OFFLINE_BASE_URL = process.env.OFFLINE_BASE_URL ?? "http://localhost:4311/caretalent-prototype/team/";
const NURSE_OUT = process.env.NURSE_OUT ?? "tests/loops/.builds/local/out";
const ONLY = process.env.LOOPS ? process.env.LOOPS.split(",").map((s) => s.trim().toUpperCase()) : null;
const NURSE_VP = { width: 390, height: 844 };
const REC_VP = { width: 1280, height: 800 };

const ROLES = [
  { slug: "icu-night-rn", title: "ICU Night RN" },
  { slug: "ed-rn", title: "Emergency Department RN" },
  { slug: "med-surg-night-rn", title: "Med-Surg Night RN" },
];
const TOOLKIT = ["vent", "drips", "rhythm", "triage", "trauma", "discharge", "precept", "charge", "teams", "sheets", "ai"];
const SENT_GUIDES = ["new-grad", "end-of-life"];
const JOBS = ["charge", "manager", "case", "clinic", "educator", "informatics"];
const NURSE_PAGES = ["/nurse", ...ROLES.flatMap((r) => [`/nurse/${r.slug}`, `/nurse/${r.slug}/apply`, `/nurse/${r.slug}/prep`]), "/nurse/status",
  "/nurse/match", "/nurse/talk", "/nurse/jobs", ...JOBS.map((j) => `/nurse/jobs/${j}`), "/nurse/sample", "/nurse/toolkit", ...TOOLKIT.map((s) => `/nurse/toolkit/${s}`), ...SENT_GUIDES.map((g) => `/nurse/guides/${g}`)];

// ---------- load playwright-core (+ @sparticuz/chromium) ----------
async function importFrom(name) {
  const dirs = [process.cwd(), process.env.CT_PW_DIR, "/home/user/pw"].filter(Boolean);
  for (const d of dirs) {
    try { return await import(pathToFileURL(createRequire(join(d, "package.json")).resolve(name)).href); } catch { /* next */ }
  }
  throw new Error(`can't find ${name}; set CT_PW_DIR to a folder with it in node_modules`);
}
const pwMod = await importFrom("playwright-core").catch(() => importFrom("playwright"));
const pw = pwMod.chromium ?? pwMod.default?.chromium;
let executablePath = process.env.CT_CHROME_PATH;
let args = [];
if (!executablePath) {
  // On a laptop with Playwright's own Chromium installed (npx playwright install chromium),
  // this is left empty and Playwright finds it. @sparticuz/chromium is for machines where
  // browser downloads are blocked.
  const spMod = await importFrom("@sparticuz/chromium").catch(() => null);
  if (spMod) {
    const sp = spMod.default ?? spMod;
    executablePath = await sp.executablePath();
    // --single-process makes this Chromium crash when several pages navigate in one run, so leave it out
    args = sp.args.filter((a) => a !== "--single-process");
    // This build also crashes when a page asks if it can turn speech into words on the device, as /nurse/talk does,
    // so that one question is left out, as in browsers that don't have it. Its other speech tools stay.
    args.push("--disable-blink-features=OnDeviceWebSpeechAvailable");
  }
}
// a stand-in microphone and camera, for the recorder (L20, L21)
args.push("--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream");
const browser = await pw.launch({ ...(executablePath ? { executablePath } : {}), args, headless: true });
// With --single-process (used by @sparticuz/chromium) the browser can exit when the last page closes,
// so one idle page stays open for the whole run.
const keepAlive = await (await browser.newContext()).newPage();

// ---------- small helpers ----------
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, ms = 5000, step = 100) {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    try { const v = await fn(); if (v) return v; } catch { /* retry */ }
    await sleep(step);
  }
  return false;
}
const squash = (s) => (s ?? "").replace(/\s+/g, " ").trim();
const short = (s, n = 140) => { s = squash(s); return s.length > n ? s.slice(0, n) + "…" : s; };

function makeBase(baseUrl) {
  const b = new URL(baseUrl);
  const bp = b.pathname.replace(/\/$/, "");
  return {
    origin: b.origin, bp,
    url: (p) => b.origin + bp + p,
    // app path for a full URL: base path removed, no trailing slash; null if outside the base path
    path(u) {
      const x = new URL(u, b.origin);
      if (x.origin !== b.origin) return null;
      let p = x.pathname;
      if (bp && !(p === bp || p.startsWith(bp + "/"))) return null;
      p = p.slice(bp.length) || "/";
      if (p.length > 1) p = p.replace(/\/$/, "");
      return p;
    },
  };
}

async function ready(page) {
  await page.waitForLoadState("networkidle").catch(() => {});
  await sleep(150); // let React hydrate before clicking buttons
}

// Next.js loads the pages behind the links on screen ahead of time. A test that jumps to another address
// while that's going on cuts those requests off, and Next logs "Failed to fetch RSC payload" as an error.
// A person can't cause it by reading the page, so jumps wait until the page has gone quiet; the message
// itself is never ignored.
function settleBeforeJumps(page) {
  const open = new Set();
  let last = Date.now();
  page.on("request", (r) => { if (r.method() === "GET" && r.resourceType() !== "document" && !r.url().startsWith("blob:")) { open.add(r); last = Date.now(); } });
  for (const e of ["requestfinished", "requestfailed"]) page.on(e, (r) => { if (open.delete(r)) last = Date.now(); });
  page.on("framenavigated", (f) => { if (f === page.mainFrame() && !page.url().includes("#")) last = Date.now(); });
  const quiet = async () => {
    // the page's own idle moment first: on a busy machine, the next request may still be waiting its turn
    await Promise.race([page.evaluate(() => new Promise((r) => (window.requestIdleCallback ?? setTimeout)(r))).catch(() => {}), sleep(2000)]);
    await until(() => !open.size && Date.now() - last > 300, 5000, 25);
  };
  for (const jump of ["goto", "reload", "goBack", "close"]) {
    const go = page[jump].bind(page);
    page[jump] = async (...a) => { await quiet(); open.clear(); return go(...a); };
  }
}

// ---------- loop runner ----------
const results = [];

// L.B is the copy a loop is working in (the team's, unless it switches), L.N is the nurse site.
async function loop(id, title, fn, { baseUrl = BASE_URL, nurseUrl = NURSE_URL, info = false } = {}) {
  if (ONLY && !ONLY.includes(id)) return;
  const B = makeBase(baseUrl);
  const ctx = await browser.newContext({ viewport: NURSE_VP });
  const N = makeBase(nurseUrl);
  // an address the way a report should show it: app path, marked when it's on the nurse site
  const at = (u) => { const t = B.path(u); if (t !== null) return t; const n = N.path(u); return n === null ? u : `${n} (nurse site)`; };
  const L = { B, T: B, N, at, ctx, fails: [], nav: new Map(), errors: [], external: new Set() };
  // /v1 always calls Supabase, which this machine can't reach: those calls (and the console
  // errors their failures log) are expected on /v1 only. Anything else on /v1 still counts.
  const onV1 = (pageUrl) => { try { return B.path(pageUrl) === "/v1"; } catch { return false; } };
  const isSupabase = (host) => /(^|\.)supabase\.co$/.test(host);
  L.onV1 = onV1; L.isSupabase = isSupabase;
  await ctx.route("**/*", async (route) => {
    const u = new URL(route.request().url());
    if (u.origin === B.origin) return route.continue();
    let from = ""; try { from = route.request().frame().url(); } catch { /* no frame */ }
    if (isSupabase(u.hostname) && onV1(from)) return route.abort();
    // Google Fonts can't be reached from the test machine: answer with an empty file so it isn't noise
    if (/fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) return route.fulfill({ status: 200, contentType: u.hostname.includes("googleapis") ? "text/css" : "font/woff2", body: "" });
    L.external.add(u.hostname);
    return route.abort();
  });
  // WebSockets (Supabase realtime on /v1) bypass ctx.route, so close any that leave the site
  if (ctx.routeWebSocket) await ctx.routeWebSocket(/.*/, (ws) => {
    const u = new URL(ws.url());
    if (u.host === new URL(B.origin).host) return ws.connectToServer();
    // a WebSocket carries no page, so it's exempt only while a page of this loop is on /v1
    if (isSupabase(u.hostname) && ctx.pages().some((pg) => onV1(pg.url()))) return ws.close();
    L.external.add(u.hostname + " (websocket)");
    ws.close();
  });
  const attach = (page) => {
    page.on("pageerror", (e) => L.errors.push(`page error on ${at(page.url())}: ${short(e.message, 160)}`));
    page.on("console", (m) => {
      if (m.type() !== "error") return;
      // a page we opened on purpose at an unknown address logs its own 404; that status is checked directly
      if (m.location()?.url === page.url() && /404/.test(m.text())) return;
      // a failed Supabase call on /v1 (network error, or the realtime socket) is expected here
      const locHost = (() => { try { return new URL(m.location()?.url ?? "").hostname; } catch { return ""; } })();
      if (L.onV1(page.url()) && (L.isSupabase(locHost) || (/supabase\.co/.test(m.text()) && /WebSocket|ERR_|Failed to fetch|failed/i.test(m.text())))) return;
      const src = m.location()?.url ? ` [${new URL(m.location().url).pathname}]` : "";
      L.errors.push(`console error on ${at(page.url())}: ${short(m.text(), 120)}${src}`);
    });
    page.on("response", (r) => {
      const u = new URL(r.url());
      if (u.origin === B.origin && r.status() >= 400 && r.request().resourceType() !== "document") L.errors.push(`HTTP ${r.status()} for ${u.pathname} (on ${at(page.url())})`);
    });
  };
  L.page = async (vp) => { const p = await ctx.newPage(); await p.setViewportSize(vp); attach(p); settleBeforeJumps(p); return p; };
  L.nurse = () => L.page(NURSE_VP);
  L.rec = () => L.page(REC_VP);
  L.check = (ok, expected, saw) => { if (!ok) L.fails.push(`${expected} / ${typeof saw === "function" ? saw() : saw}`); return !!ok; };
  L.go = async (page, p, base = L.B) => { const r = await page.goto(base.url(p)); await ready(page); await navCheck(L, page); return r; };
  // runs the same steps in the team's copy and then on the nurse site
  L.both = async (steps) => {
    for (const base of [L.T, L.N]) {
      L.B = base;
      const n = L.fails.length;
      await steps(base === L.N ? "nurse site" : "team copy");
      if (base === L.N) L.fails.splice(n, L.fails.length, ...L.fails.slice(n).map((x) => "nurse site: " + x));
    }
    L.B = L.T;
  };
  try { await fn(L); } catch (e) { L.fails.push(`stopped: ${short(e.message.split("\n")[0], 200)}`); }
  await ctx.close();
  const parts = L.fails.length ? [...L.fails] : ["steps OK"];
  if (L.nav.size) parts.push("navigation: " + [...L.nav.entries()].map(([p, m]) => `${p} ${m}`).join("; "));
  if (L.errors.length) parts.push("errors: " + [...new Set(L.errors)].slice(0, 6).join("; "));
  if (L.external.size) parts.push("requests outside the site: " + [...L.external].join(", "));
  const bad = info ? "INFO" : "FAIL"; // INFO checks go beyond the spec and don't fail the run
  const clean = !L.fails.length && parts.length === 1;
  const line = !clean ? `${bad} ${id} ${title}: ${parts.join(" | ")}` : `PASS ${id} ${title}`;
  results.push({ id, ok: clean || info });
  console.log(line);
}

// The app path and copy of an address; null when it's in neither.
function where(L, u) {
  const t = L.T.path(u);
  if (t !== null) return { site: "team", path: t };
  const n = L.N.path(u);
  return n === null ? null : { site: "nurse", path: n };
}

// Links on a nurse page that lead anywhere but the nurse pages of the same copy.
async function strayLinks(L, page, site) {
  // links to a place on the same page (Skip to content) lead nowhere else, so they are left out
  const hrefs = await page.$$eval("a[href]:not([href^=\"#\"])", (as) => as.map((a) => a.href)).catch(() => []);
  return [...new Set(hrefs.filter((h) => {
    const w = where(L, h);
    return !(w && w.site === site && (NURSE_PAGES.includes(w.path) || (site === "nurse" && w.path === "/")));
  }))];
}

// Nurse pages need a way to the open roles (/nurse) and may link to nothing but nurse pages of their own copy.
// The team's other pages need a way home (/): the start page links to both sides, recruiter pages to the nurse side.
async function navCheck(L, page) {
  const w = where(L, page.url());
  if (!w) return;
  const { site, path } = w;
  const hrefs = await page.$$eval("a[href]:not([href^=\"#\"])", (as) => as.map((a) => a.href)).catch(() => []);
  const paths = hrefs.map((h) => where(L, h)).filter((x) => x && x.site === site).map((x) => x.path);
  const miss = [];
  if (site === "nurse" || path.startsWith("/nurse")) {
    if (!paths.includes("/nurse")) miss.push("has no link to the open roles (/nurse)");
    const stray = await strayLinks(L, page, site);
    if (stray.length) miss.push(`links outside the nurse pages: ${stray.join(", ")}`);
  } else {
    const side = path === "/" ? "home" : path.startsWith("/recruiter") ? "recruiter" : "other";
    const toNurse = paths.some((p) => p.startsWith("/nurse"));
    const toRec = paths.some((p) => p.startsWith("/recruiter"));
    if (side !== "home" && !paths.includes("/")) miss.push("has no link to /");
    if (side === "recruiter" && !toNurse) miss.push("has no link to the nurse side");
    if (side === "home" && !(toNurse && toRec)) miss.push("doesn't link to both sides");
    if (side === "other" && !toNurse && !toRec) miss.push("has no link to either side");
  }
  if (miss.length) L.nav.set(L.at(page.url()), miss.join(" and "));
}

// ---------- app actions ----------
const h1 = async (page) => squash(await page.locator("main h1").first().innerText().catch(() => ""));

// The commitment step, between the fit questions and "Your details". talkAbout: labels to tick "I'd like to talk about this" for.
const COMMIT = "Does this job work for you?";
const termCard = (page, label) => page.locator("main .ct-card").filter({ has: page.getByRole("heading", { name: label, exact: true }) });
async function commit(page, talkAbout = []) {
  for (const t of talkAbout) await termCard(page, t).getByLabel("I'd like to talk about this").check();
  await page.getByRole("button", { name: talkAbout.length ? "Continue, and talk about it first" : "Yes, this works for me", exact: true }).click();
  return until(async () => (await h1(page)) === "Your details", 3000);
}

// Answers the fit questions, up to the commitment step; choose(questionText) returns "Yes" or "No".
async function answerFit(page, choose = () => "Yes") {
  for (let i = 0; i < 10; i++) {
    const q = await h1(page);
    if (q === COMMIT) return true;
    await page.getByRole("button", { name: choose(q), exact: true }).click();
    const moved = await until(async () => (await h1(page)) !== q, 3000);
    if (!moved) return false;
  }
  return false;
}
// The fit questions and the commitment step. Returns true on the details step.
const answerQuestions = async (page, choose, talkAbout) => (await answerFit(page, choose)) && commit(page, talkAbout);

async function fillDetails(page, { name, email = "loop.tester@example.com", license = "IN-RN-12345", resume = true, terms = true, source } = {}) {
  if (name !== undefined) await page.getByLabel("Full name").fill(name);
  if (email !== undefined) await page.getByLabel("Email", { exact: true }).fill(email);
  if (license !== undefined) await page.getByLabel("RN license number").fill(license);
  if (resume) await page.locator('input[type="file"]').setInputFiles({ name: "resume.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 loop test") });
  if (source) await page.locator("select").selectOption({ label: source });
  if (terms) await page.getByLabel(/I agree to the candidate terms/).check();
}

// Full apply from the role page. Returns true when /nurse/status is reached.
async function applyAs(L, page, slug, name, { choose, source, talkAbout } = {}) {
  await L.go(page, `/nurse/${slug}`);
  await page.getByRole("link", { name: /Check if you fit/ }).click();
  await page.waitForURL((u) => L.B.path(u.href) === `/nurse/${slug}/apply`, { timeout: 5000 });
  await ready(page);
  await navCheck(L, page);
  if (!L.check(await answerQuestions(page, choose, talkAbout), `${slug}: reach "Your details" after answering`, `stuck on "${await h1(page)}"`)) return false;
  await fillDetails(page, { name, source });
  await page.getByRole("button", { name: "Send application" }).click();
  const ok = await page.waitForURL((u) => L.B.path(u.href) === "/nurse/status", { timeout: 6000 }).then(() => true, () => false);
  if (!L.check(ok, `${slug}: sending goes to /nurse/status`, async () => `stayed on ${L.B.path(page.url())}`)) return false;
  await ready(page);
  await navCheck(L, page);
  return true;
}

const statusCallout = async (page) => squash(await page.locator(".ct-status [role=status]").first().innerText({ timeout: 4000 }).catch(() => ""));
const currentStep = async (page) => squash(await page.locator('.ct-timeline [aria-current="step"]').first().innerText({ timeout: 4000 }).catch(() => ""));

const applicantRow = (page, name) => page.locator("tbody tr").filter({ has: page.getByRole("rowheader", { name: new RegExp(name) }) });
const rowStatus = async (page, name) => squash(await applicantRow(page, name).locator("td").nth(3).innerText({ timeout: 4000 }).catch(() => "(row not found)"));
async function waitRowStatus(page, name, want) {
  await until(async () => (await rowStatus(page, name)) === want, 4000);
  return rowStatus(page, name);
}

async function dashCells(page, roleTitle, board) {
  const sec = page.locator("section.ct-card").filter({ has: page.getByRole("heading", { name: roleTitle, exact: true }) });
  const row = sec.locator("tbody tr").filter({ has: page.getByRole("rowheader", { name: board, exact: true }) });
  const t = await row.locator("td").allInnerTexts();
  return { visits: Number(t[0]), applicants: Number(t[1]), qualified: Number(t[2]) };
}
async function waitDash(page, roleTitle, board, pred) {
  await until(async () => pred(await dashCells(page, roleTitle, board)), 3000);
  return dashCells(page, roleTitle, board);
}

// ---------- stand-ins for the microphone and the browser's speech tools ----------
const allowRecording = (L) => L.ctx.grantPermissions(["microphone", "camera"], { origin: L.N.origin });
// Runs in the page: keeps every track the page opens, so a test can see that all of them were turned off.
// Setting window.__denyMic makes the browser refuse, as when someone blocks the microphone.
function watchMedia() {
  window.__tracks = []; window.__recordings = new Set(); // recordings the page still holds, as blob: addresses
  const make = URL.createObjectURL.bind(URL), free = URL.revokeObjectURL.bind(URL);
  URL.createObjectURL = (b) => { const u = make(b); window.__recordings.add(u); return u; };
  URL.revokeObjectURL = (u) => { window.__recordings.delete(u); free(u); };
  const md = navigator.mediaDevices;
  if (!md) return;
  const real = md.getUserMedia.bind(md);
  md.getUserMedia = async (c) => {
    if (window.__denyMic) throw new DOMException("Permission denied", typeof window.__denyMic === "string" ? window.__denyMic : "NotAllowedError");
    const s = await real(c);
    window.__tracks.push(...s.getTracks());
    return s;
  };
}
const liveTracks = (page) => page.evaluate(() => window.__tracks.filter((t) => t.readyState === "live").length);
const recordingGone = (page, url) => page.evaluate((u) => !window.__recordings.has(u), url);
const openedTracks = (page) => page.evaluate(() => window.__tracks.map((t) => t.kind).sort().join(","));
// Runs in the page: SpeechRecognition and speechSynthesis that a test can drive. As in Chrome, cutting off
// speech ends it with an "interrupted" error, and a blocked microphone gives "not-allowed" and then ends.
function fakeSpeech() {
  const sp = window.__sp = { spoken: [], speaking: null, live: 0, starts: 0, mic: "ok", rec: null, readMs: 80 };
  class Recognition {
    start() {
      if (this.on) throw new DOMException("already started", "InvalidStateError");
      sp.starts++;
      if (sp.mic === "blocked") { setTimeout(() => { this.onerror?.({ error: "not-allowed" }); this.onend?.(); }, 20); return; }
      this.on = true; this.results = []; sp.live++; sp.rec = this;
    }
    end() { if (!this.on) return; this.on = false; sp.live--; if (sp.rec === this) sp.rec = null; setTimeout(() => this.onend?.(), 10); }
    stop() { this.end(); }
    abort() { if (this.on) setTimeout(() => this.onerror?.({ error: "aborted" }), 0); this.end(); }
  }
  window.SpeechRecognition = Recognition; window.webkitSpeechRecognition = Recognition;
  window.SpeechSynthesisUtterance = class { constructor(text) { this.text = text; } };
  Object.defineProperty(window, "speechSynthesis", { configurable: true, value: {
    speak(u) { sp.spoken.push(u.text); sp.speaking = u; setTimeout(() => { if (sp.speaking === u) { sp.speaking = null; u.onend?.({}); } }, sp.readMs); },
    cancel() { const u = sp.speaking; if (u) { sp.speaking = null; setTimeout(() => u.onerror?.({ error: "interrupted" }), 0); } },
  } });
}
// The nurse says something: guesses first, then the final words.
async function hear(page, words) {
  await until(() => page.evaluate(() => window.__sp.live === 1));
  await page.evaluate((w) => {
    const r = window.__sp.rec, n = r.results.length;
    const send = (text, isFinal) => { r.results[n] = { isFinal, 0: { transcript: text } }; r.onresult?.({ resultIndex: n, results: r.results }); };
    send(w.split(" ").slice(0, 2).join(" "), false); send(w, true);
  }, words);
}
// Is the element where someone can see it, without scrolling and not behind the sticky header?
const onScreen = async (page, loc) => {
  const b = await loc.boundingBox().catch(() => null);
  const top = await page.locator("header.ct-top").evaluate((e) => e.getBoundingClientRect().bottom).catch(() => 0);
  return !!b && b.y + b.height > top + 8 && b.y < page.viewportSize().height - 8;
};
// Everything this browser keeps for the site.
const kept = (page) => page.evaluate(async () => ({
  local: { ...localStorage }, session: { ...sessionStorage },
  db: (await indexedDB.databases?.() ?? []).map((d) => d.name), caches: await caches.keys(), cookies: document.cookie,
}));
// The words of something that may not be there, without waiting for it.
const textOf = async (loc) => ((await loc.count()) ? squash(await loc.first().innerText({ timeout: 1000 }).catch(() => "nothing")) : "nothing");
const button = (page, name) => page.getByRole("button", { name, exact: true });
const mainText = async (page) => squash(await page.locator("main").innerText());
// Finds one visible result card, by the job's title.
const resultCard = (page, title) => page.locator("main li.ct-card").filter({ has: page.getByRole("heading", { name: title, exact: true }) });
const listUnder = async (card, page, heading) => (await card.locator("div").filter({ has: page.getByRole("heading", { name: heading, exact: true }) }).last().locator("li").allInnerTexts().catch(() => [])).map(squash);

const offlineNoStuck = async (page, ms = 2500) => {
  await sleep(ms);
  const main = squash(await page.locator("main").innerText().catch(() => ""));
  return { main, stuck: /Loading…/.test(main), blank: main.length < 5 };
};

// =====================================================================
// L1 Browse roles
await loop("L1", "Browse roles", async (L) => {
  const p = await L.nurse();
  await L.go(p, "/");
  // Nurse card -> ICU Night RN role page
  await p.getByRole("link", { name: /For nurses/ }).click();
  await p.waitForURL((u) => L.B.path(u.href) === "/nurse/icu-night-rn", { timeout: 5000 }).catch(() => {});
  await ready(p); await navCheck(L, p);
  const card = L.check(L.B.path(p.url()) === "/nurse/icu-night-rn", "Nurse card on / opens the ICU Night RN role page", `it opens ${L.B.path(p.url())}`);
  if (card) L.check((await h1(p)) === "ICU Night RN", 'role page from the card has heading "ICU Night RN"', `"${await h1(p)}"`);
  else await L.go(p, "/nurse/icu-night-rn");
  // hospital name in the nurse header -> /nurse
  const hosp = p.locator("header.ct-top").getByRole("link", { name: /Maple Ridge Medical Center/ });
  if (L.check((await hosp.count()) === 1 && L.B.path(await hosp.evaluate((a) => a.href)) === "/nurse", "hospital name in the nurse header links to /nurse",
    (await hosp.count()) ? `links to ${L.B.path(await hosp.evaluate((a) => a.href))}` : "no hospital-name link in the header")) {
    await hosp.click();
    await p.waitForURL((u) => L.B.path(u.href) === "/nurse", { timeout: 5000 }).catch(() => {});
    await ready(p); await navCheck(L, p);
  }
  L.check(L.B.path(p.url()) === "/nurse" && (await p.locator("main ul.ct-list a.ct-role-link").count()) >= 3, "hospital name opens /nurse with the 3 roles", `at ${L.B.path(p.url())}`);
  await L.both(async () => {
    if (L.B.path(p.url()) !== "/nurse") await L.go(p, "/nurse");
    for (const r of ROLES) {
      await p.getByRole("link", { name: new RegExp("^" + r.title.replace(/[-]/g, "\\-")) }).click();
      const ok = await p.waitForURL((u) => L.B.path(u.href) === `/nurse/${r.slug}`, { timeout: 5000 }).then(() => true, () => false);
      if (!L.check(ok, `role link opens /nurse/${r.slug}`, `at ${L.B.path(p.url())}`)) { await L.go(p, "/nurse"); continue; }
      await ready(p); await navCheck(L, p);
      L.check((await h1(p)) === r.title, `${r.slug} heading "${r.title}"`, `"${await h1(p)}"`);
      L.check(/\$\d+ to \$\d+ an hour/.test(squash(await p.locator('[aria-label="Pay"]').innerText().catch(() => ""))), `${r.slug} shows pay`, "no pay range");
      for (const label of ["Shift", "Unit", "Nurse to patient ratio", "Team on shift", "A shift on this unit", "What the interview looks like"]) {
        const hd = p.getByRole("heading", { name: label, exact: true });
        const ok2 = (await hd.count()) > 0;
        L.check(ok2, `${r.slug} has "${label}"`, "missing");
      }
      L.check((await p.locator("main ol.ct-steps li").count()) >= 2, `${r.slug} lists interview steps`, `${await p.locator("main ol.ct-steps li").count()} steps`);
      const ld = await p.$$eval('script[type="application/ld+json"]', (s) => s.map((x) => x.textContent));
      let jp = null; for (const s of ld) { try { const j = JSON.parse(s); if (j["@type"] === "JobPosting") jp = j; } catch { /* bad json */ } }
      L.check(jp && jp.title === r.title && jp.baseSalary && jp.hiringOrganization, `${r.slug} has JobPosting JSON-LD for "${r.title}"`, jp ? `title "${jp.title}"` : `${ld.length} ld+json blocks, none a JobPosting`);
      // back to the list, using the page's own link
      const back = p.locator("a[href]");
      const hrefs = await back.evaluateAll((as) => as.map((a) => a.href));
      const idx = hrefs.findIndex((h) => L.B.path(h) === "/nurse");
      if (!L.check(idx >= 0, `${r.slug} has a link back to the list (/nurse)`, "none")) { await L.go(p, "/nurse"); continue; }
      await back.nth(idx).click();
      await p.waitForURL((u) => L.B.path(u.href) === "/nurse", { timeout: 5000 }).catch(() => {});
      await ready(p);
      L.check((await p.locator("main ul.ct-list a.ct-role-link").count()) >= 3, "back on /nurse with all 3 roles", `at ${L.B.path(p.url())}`);
    }
  });
});

// L2 Apply, happy path (each role)
await loop("L2", "Apply, happy path", async (L) => {
  const p = await L.nurse();
  await L.both(async () => {
    for (const r of ROLES) {
      const name = `Avery L2${r.slug.replace(/-/g, "")}`;
      if (!(await applyAs(L, p, r.slug, name))) continue;
      const head = await h1(p);
      L.check(head.includes(r.title), `/nurse/status is for ${r.title}`, `heading "${head}"`);
      const step = await currentStep(p);
      L.check(step === "Received", `${r.slug}: status shows Received`, `current step "${step}"`);
      const msg = await statusCallout(p);
      L.check(/arrived/i.test(msg), `${r.slug}: received message`, `"${short(msg)}"`);
    }
  });
});

// L3 License stop
await loop("L3", "License stop", async (L) => {
  const p = await L.nurse();
  await L.both(async () => {
    await L.go(p, "/nurse/icu-night-rn/apply");
    const q = await h1(p);
    await p.getByRole("button", { name: "No", exact: true }).click();
    const alert = p.locator("main").getByRole("alert"); // main only: Next's route announcer is also role=alert
    L.check(await alert.isVisible().catch(() => false), "a stop message after No to the license question", "no alert");
    L.check(/license/i.test(squash(await alert.innerText().catch(() => ""))), "stop message explains the license", short(await alert.innerText().catch(() => "")));
    L.check((await p.getByRole("button", { name: "Yes", exact: true }).count()) === 0, "can't go on while blocked (no Yes/No)", "Yes still offered");
    const other = alert.getByRole("link", { name: "See other roles" });
    L.check((await other.count()) === 1 && L.B.path(await other.evaluate((a) => a.href)) === "/nurse", '"See other roles" goes to /nurse', (await other.count()) ? L.B.path(await other.evaluate((a) => a.href)) : "missing");
    await alert.getByRole("button", { name: "Change my answer" }).click();
    await sleep(150);
    L.check((await h1(p)) === q && (await p.getByRole("button", { name: "Yes", exact: true }).isVisible()), '"Change my answer" returns to the license question', `heading "${await h1(p)}", alert visible: ${await alert.isVisible().catch(() => false)}`);
    // and answering Yes now moves on
    await p.getByRole("button", { name: "Yes", exact: true }).click();
    await until(async () => (await h1(p)) !== q, 2000);
    L.check((await h1(p)) !== q, "after changing the answer to Yes the next question shows", `still "${await h1(p)}"`);
    // block again and use "See other roles"
    await L.go(p, "/nurse/icu-night-rn/apply");
    await p.getByRole("button", { name: "No", exact: true }).click();
    await p.getByRole("link", { name: "See other roles" }).click();
    await p.waitForURL((u) => L.B.path(u.href) === "/nurse", { timeout: 5000 }).catch(() => {});
    L.check(L.B.path(p.url()) === "/nurse", '"See other roles" opens /nurse', `at ${L.B.path(p.url())}`);
  });
});

// L4 Soft fit flag
await loop("L4", "Soft fit flag", async (L) => {
  const p = await L.nurse();
  const name = "Blake L4soft";
  let askedNo = false;
  const ok = await applyAs(L, p, "icu-night-rn", name, { choose: (q) => (/license/i.test(q) ? "Yes" : (askedNo ? "Yes" : ((askedNo = true), "No"))) });
  if (!L.check(ok, "No to a soft question doesn't block the application", "it was blocked")) return;
  const rp = await L.rec();
  await L.go(rp, "/recruiter/applicants");
  const fit = squash(await applicantRow(rp, name).locator("td").nth(2).innerText({ timeout: 4000 }).catch(() => "(row not found)"));
  L.check(/^Flagged/.test(fit), "recruiter list shows the applicant as Flagged", `fit "${fit}"`);
});

// L5 Form errors
await loop("L5", "Form errors", async (L) => {
  const p = await L.nurse();
  await L.both(async () => {
    await L.go(p, "/nurse/ed-rn/apply");
    if (!L.check(await answerQuestions(p), "reach details", "stuck")) return;
    await p.getByRole("button", { name: "Send application" }).click();
    const items = await p.locator("main").getByRole("alert").locator("li").allInnerTexts().catch(() => []);
    const want = [/name/i, /email/i, /license/i, /resume/i, /terms/i];
    for (const w of want) L.check(items.some((t) => w.test(t)), `empty send lists an error for ${w.source}`, `errors: ${items.map(squash).join(" / ") || "none"}`);
    L.check(L.B.path(p.url()) === "/nurse/ed-rn/apply", "empty form doesn't send", `went to ${L.B.path(p.url())}`);
    // fix all but the email
    await fillDetails(p, { name: "Casey L5form", email: "not-an-email" });
    await p.getByRole("button", { name: "Send application" }).click();
    await sleep(200);
    const items2 = (await p.locator("main").getByRole("alert").locator("li").allInnerTexts().catch(() => [])).map(squash);
    L.check(items2.length === 1 && /email/i.test(items2[0]), "only the email error is left", `errors: ${items2.join(" / ") || "none"}`);
    await p.getByLabel("Email", { exact: true }).fill("casey@example.com");
    await p.getByRole("button", { name: "Send application" }).click();
    const sent = await p.waitForURL((u) => L.B.path(u.href) === "/nurse/status", { timeout: 6000 }).then(() => true, () => false);
    L.check(sent, "after fixing, the application sends", `still on ${L.B.path(p.url())}`);
    if (sent) { await ready(p); await navCheck(L, p); L.check((await currentStep(p)) === "Received", "status Received", await currentStep(p)); }
  });
});

// L6 Status round trip
await loop("L6", "Status round trip", async (L) => {
  const np = await L.nurse();
  const name = "Drew L6trip";
  if (!(await applyAs(L, np, "icu-night-rn", name))) return;
  const rp = await L.rec();
  await L.go(rp, "/recruiter/applicants");
  const seen = new Set();
  const steps = [
    { btn: "Qualified", status: "Qualified", msg: /move forward/i },
    { btn: "Interview", status: "Interview", msg: /interview/i },
    { btn: "Hired", status: "Hired", msg: /offer/i, step: "Hired" },
  ];
  for (const s of steps) {
    await rp.bringToFront();
    const row = applicantRow(rp, name);
    const b = row.getByRole("button", { name: s.btn, exact: true });
    if (!L.check((await b.count()) === 1, `recruiter can move to ${s.status}`, `buttons: ${(await row.getByRole("button").allInnerTexts()).join(", ") || "none"}`)) return;
    await b.click();
    const st = await waitRowStatus(rp, name, s.status);
    L.check(st === s.status, `recruiter row shows ${s.status}`, `"${st}"`);
    const toast = squash(await rp.locator(".ct-toast").innerText().catch(() => ""));
    L.check(toast.length > 0, `toast after moving to ${s.status}`, "no toast");
    await np.bringToFront();
    await L.go(np, "/nurse/status");
    const msg = await statusCallout(np);
    L.check(s.msg.test(msg) && !seen.has(msg), `nurse status shows the ${s.status} message`, `"${short(msg)}"`);
    seen.add(msg);
    if (s.step) L.check((await currentStep(np)) === s.step, "nurse status shows the Hired decision", `current step "${await currentStep(np)}"`);
  }
});

// L7 Not moving forward and undo
// Spec: Undo within 10 s puts the status back; the nurse page never shows the rejection during
// the 10 s window; once the window passes, the rejection is saved (and the nurse sees it).
await loop("L7", "Not moving forward and undo", async (L) => {
  const np = await L.nurse();
  const name = "Emery L7undo";
  if (!(await applyAs(L, np, "ed-rn", name))) return;
  const rp = await L.rec();
  await L.go(rp, "/recruiter/applicants");
  const before = await rowStatus(rp, name);
  const nurseSees = async () => { await np.bringToFront(); await L.go(np, "/nurse/status"); const m = await statusCallout(np); const st = await currentStep(np); await rp.bringToFront(); return { m, st }; };

  // 1) Not moving forward, check the nurse page inside the window, then Undo
  let t0 = Date.now();
  await applicantRow(rp, name).getByRole("button", { name: "Not moving forward" }).click();
  await until(async () => /not moving forward/i.test(await rp.locator(".ct-toast").innerText()), 3000);
  let d = await nurseSees();
  L.check(Date.now() - t0 < 10000, "first nurse check happens inside the 10 s window", `${Date.now() - t0} ms`);
  L.check(!/not to move forward/i.test(d.m) && d.st === "Received", "nurse page still shows the earlier status during the undo window", `nurse sees "${short(d.m)}", step "${d.st}"`);
  const undo = rp.locator(".ct-toast").getByRole("button", { name: "Undo" });
  if (!L.check(await undo.isVisible().catch(() => false), "Undo shows after Not moving forward", "no Undo")) return;
  L.check(Date.now() - t0 < 10000, "Undo pressed within 10 s", `${Date.now() - t0} ms`);
  await undo.click();
  const after = await waitRowStatus(rp, name, before);
  L.check(after === before, `status back to ${before} after Undo`, `"${after}"`);
  const toast = squash(await rp.locator(".ct-toast").innerText().catch(() => ""));
  L.check(/undone/i.test(toast), "toast confirms the undo", `"${toast}"`);
  d = await nurseSees();
  L.check(!/not to move forward/i.test(d.m) && d.st === "Received", "nurse page back at Received, no rejection", `"${short(d.m)}", step "${d.st}"`);
  await rp.reload(); await ready(rp);
  const saved = await waitRowStatus(rp, name, before);
  L.check(saved === before, `after Undo and a reload the recruiter list still shows ${before}`, `"${saved}"`);

  // 2) Not moving forward again and let the 10 s pass (recruiter page stays open on Applicants)
  t0 = Date.now();
  await applicantRow(rp, name).getByRole("button", { name: "Not moving forward" }).click();
  await until(async () => /not moving forward/i.test(await rp.locator(".ct-toast").innerText()), 3000);
  await sleep(Math.max(0, 5000 - (Date.now() - t0)));
  d = await nurseSees();
  const mid = Date.now() - t0;
  L.check(mid < 10000, "second nurse check happens inside the 10 s window", `${mid} ms`);
  L.check(!/not to move forward/i.test(d.m) && d.st === "Received", "nurse page still shows the earlier status during the second window", `at ${mid} ms nurse sees "${short(d.m)}", step "${d.st}"`);
  await sleep(Math.max(0, 11000 - (Date.now() - t0)));
  await sleep(300); // the save itself after the timer
  d = await nurseSees();
  L.check(/not to move forward/i.test(d.m) && d.st === "Not moving forward", "after the 10 s the nurse page shows the rejection", `at ${Date.now() - t0} ms nurse sees "${short(d.m)}", step "${d.st}"`);
  await L.go(rp, "/recruiter/applicants");
  const final = await waitRowStatus(rp, name, "Not moving forward");
  L.check(final === "Not moving forward", "after the 10 s the rejection is saved (recruiter list after reload)", `"${final}"`);
});

// L8 Review and approve
async function approveReview(L, p) {
  await L.go(p, "/recruiter/review");
  const approve = p.getByRole("button", { name: /^Approve/ });
  L.check(await approve.isDisabled(), "Approve locked at first", "enabled");
  const items = p.locator("ul.ct-confirm > li");
  const n = await items.count();
  L.check(n === 4, "4 items to confirm", `${n}`);
  L.check(/4 items to confirm/.test(squash(await p.locator("aside h2").innerText())), 'panel says "4 items to confirm"', squash(await p.locator("aside h2").innerText()));
  for (let i = 0; i < n; i++) {
    const li = items.nth(i);
    if (i % 2 === 0) {
      L.check(await li.getByRole("button", { name: "Confirm", exact: true }).isDisabled(), `item ${i + 1}: Confirm needs a value`, "enabled while empty");
      await li.locator("input").fill(i === 0 ? "$6 an hour" : "Every other holiday");
      await li.getByRole("button", { name: "Confirm", exact: true }).click();
    } else {
      await li.getByRole("button", { name: "Not offered", exact: true }).click();
    }
    await sleep(80);
    if (i < n - 1) L.check(await approve.isDisabled(), `Approve still locked with ${n - i - 1} left`, "enabled early");
  }
  L.check(await approve.isEnabled(), "Approve unlocks when all 4 are done", `label "${squash(await approve.innerText())}"`);
  await approve.click();
  const ok = await until(async () => /final OK/i.test(await h1(p)), 4000);
  L.check(ok, '"Final OK" screen after approving', `heading "${await h1(p)}"`);
  await navCheck(L, p);
  return ok;
}
await loop("L8", "Review and approve", async (L) => {
  const p = await L.rec();
  if (!(await approveReview(L, p))) return;
  await p.reload(); await ready(p);
  L.check(/final OK/i.test(await h1(p)), "stays approved after a reload", `heading "${await h1(p)}"`);
  await p.getByRole("link", { name: "Preview as a nurse" }).click();
  const ok = await p.waitForURL((u) => L.B.path(u.href) === "/nurse/icu-night-rn", { timeout: 5000 }).then(() => true, () => false);
  L.check(ok, '"Preview as a nurse" opens the role page', `at ${L.B.path(p.url())}`);
  if (ok) { await ready(p); L.check((await h1(p)) === "ICU Night RN", "role page shows", `"${await h1(p)}"`); }
});

// L9 Reset
await loop("L9", "Reset", async (L) => {
  const np = await L.nurse();
  const name = "Finley L9reset";
  if (!(await applyAs(L, np, "icu-night-rn", name))) return;
  const rp = await L.rec();
  await L.go(rp, "/recruiter/applicants");
  const sample = "Jordan Ellis";
  const first = await rowStatus(rp, sample);
  await applicantRow(rp, sample).getByRole("button", { name: "Qualified", exact: true }).click();
  L.check((await waitRowStatus(rp, sample, "Qualified")) === "Qualified", "sample moved to Qualified before reset", await rowStatus(rp, sample));
  if (!(await approveReview(L, rp))) return;
  await rp.getByRole("button", { name: "Reset this demo" }).click();
  await sleep(500);
  L.check(/4 items to confirm/.test(squash(await rp.locator("aside h2").innerText().catch(() => ""))), "draft shows again with 4 open items", `heading "${await h1(rp)}"`);
  await rp.reload(); await ready(rp);
  L.check(/4 items to confirm/.test(squash(await rp.locator("aside h2").innerText().catch(() => ""))), "draft still shows after a reload", `heading "${await h1(rp)}"`);
  await L.go(rp, "/recruiter/applicants");
  const st = await waitRowStatus(rp, sample, first);
  L.check(st === first, `samples back to their first status (${sample} ${first})`, `"${st}"`);
  const mineChip = await applicantRow(rp, name).locator(".ct-mine, :text('You, from the nurse view')").count();
  const rowMine = await applicantRow(rp, name).evaluate((tr) => tr.classList.contains("ct-mine")).catch(() => null);
  L.check(rowMine === false && mineChip === 0, "your application no longer marked as yours", rowMine === null ? "row not found" : "still marked");
  await L.go(np, "/nurse/status");
  L.check(/No application yet/.test(await h1(np)), "nurse status no longer shows your application", `heading "${await h1(np)}"`);
  L.check((await np.getByRole("link", { name: /Your application/ }).count()) === 0, 'nurse header has no "Your application" link', "still there");
});

// L10 Tracked link attribution
await loop("L10", "Tracked link attribution", async (L) => {
  const rp = await L.rec();
  await L.go(rp, "/recruiter");
  await sleep(400);
  const before = await dashCells(rp, "ICU Night RN", "LinkedIn");
  await L.go(rp, "/recruiter/links");
  const open = rp.getByRole("link", { name: "Open the LinkedIn link for ICU Night RN" });
  const href = await open.evaluate((a) => a.getAttribute("href"));
  L.check((href.match(new RegExp(L.N.bp.replace(/\//g, "\\/"), "g")) || []).length <= 1, "link has the base path once", href);
  // the nurse who follows a board's link must land on the nurse site, never in the team's copy
  const N = L.N;
  const all = await rp.$$eval("main .ct-links li", (lis) => lis.map((li) => [li.querySelector("a[href]")?.href, li.querySelector("code")?.textContent]));
  L.check(all.length === ROLES.length * 4, "a link per role and job board", `${all.length} links`);
  for (const [h, code] of all) {
    const w = where(L, h);
    L.check(w && w.site === "nurse" && ROLES.some((r) => w.path === `/nurse/${r.slug}`) && new URL(h).searchParams.get("src"), "every board link opens a role on the nurse site", h);
    L.check(code === h, "the address shown is the one the link opens", `shows ${code}, opens ${h}`);
  }
  const shown = squash(await open.locator("xpath=..").locator("code").innerText());
  L.check(shown.startsWith(N.origin + N.bp + "/nurse/icu-night-rn"), "shown link matches the nurse site", shown);
  const np = await L.nurse();
  await np.goto(new URL(href, L.B.origin).href); await ready(np); await navCheck(L, np);
  L.check(N.path(np.url()) === "/nurse/icu-night-rn" && new URL(np.url()).searchParams.get("src") === "linkedin", "link opens the role page with ?src=linkedin", np.url());
  await np.getByRole("link", { name: /Check if you fit/ }).click();
  await np.waitForURL((u) => N.path(u.href) === "/nurse/icu-night-rn/apply").catch(() => {});
  await ready(np);
  await answerQuestions(np);
  const note = squash(await np.locator(".ct-field").filter({ has: np.locator("select") }).innerText().catch(() => ""));
  L.check(/Filled in from the LinkedIn link/.test(note), "apply form says the source came from the LinkedIn link", `"${short(note)}"`);
  L.check((await np.locator("select").inputValue()) === "LinkedIn", "source preselected as LinkedIn", await np.locator("select").inputValue());
  await fillDetails(np, { name: "Gray L10link" });
  await np.getByRole("button", { name: "Send application" }).click();
  await np.waitForURL((u) => N.path(u.href) === "/nurse/status", { timeout: 6000 }).catch(() => {});
  await rp.bringToFront();
  await L.go(rp, "/recruiter");
  const after = await waitDash(rp, "ICU Night RN", "LinkedIn", (c) => c.applicants === before.applicants + 1);
  L.check(after.applicants === before.applicants + 1, "dashboard counts it under LinkedIn", `LinkedIn applicants ${before.applicants} -> ${after.applicants}`);
  const ap = await L.rec(); await L.go(ap, "/recruiter/applicants");
  const src = squash(await applicantRow(ap, "Gray L10link").locator("td").nth(1).innerText().catch(() => ""));
  L.check(src === "LinkedIn", "applicants list shows source LinkedIn", `"${src}"`);
  // the next application, from the same browser without a tracked link, isn't credited to LinkedIn
  await np.bringToFront();
  await L.go(np, "/nurse/icu-night-rn", N);
  L.check(!new URL(np.url()).searchParams.get("src"), "second visit has no tracked link", np.url());
  await np.getByRole("link", { name: /Check if you fit/ }).click();
  await np.waitForURL((u) => N.path(u.href) === "/nurse/icu-night-rn/apply").catch(() => {});
  await ready(np);
  if (!L.check(await answerQuestions(np), "second application reaches the details step", "stuck")) return;
  const note2 = squash(await np.locator(".ct-field").filter({ has: np.locator("select") }).innerText().catch(() => ""));
  L.check(!/Filled in from the .* link/.test(note2), "second apply form doesn't say it came from a link", `"${short(note2)}"`);
  const pre2 = await np.locator("select").inputValue();
  L.check(pre2 !== "LinkedIn", "second apply form isn't preselected as LinkedIn", `preselected "${pre2}"`);
  await fillDetails(np, { name: "Gray L10nolink" });
  await np.getByRole("button", { name: "Send application" }).click();
  const sent2 = await np.waitForURL((u) => N.path(u.href) === "/nurse/status", { timeout: 6000 }).then(() => true, () => false);
  if (!L.check(sent2, "second application sends", `stayed on ${L.at(np.url())}`)) return;
  await rp.bringToFront();
  await L.go(rp, "/recruiter");
  await sleep(400);
  const after2 = await dashCells(rp, "ICU Night RN", "LinkedIn");
  L.check(after2.applicants === before.applicants + 1, "dashboard doesn't credit the untracked application to LinkedIn", `LinkedIn applicants ${before.applicants} -> ${after.applicants} -> ${after2.applicants}`);
  await ap.bringToFront(); await L.go(ap, "/recruiter/applicants");
  const src2 = squash(await applicantRow(ap, "Gray L10nolink").locator("td").nth(1).innerText({ timeout: 4000 }).catch(() => "(row not found)"));
  L.check(src2 !== "LinkedIn" && src2 !== "(row not found)", "applicants list doesn't show LinkedIn for the untracked application", `"${src2}"`);
});

// L11 Dashboard counts
await loop("L11", "Dashboard counts", async (L) => {
  const rp = await L.rec();
  await L.go(rp, "/recruiter");
  await sleep(400);
  const role = "Med-Surg Night RN", board = "Indeed";
  const b0 = await dashCells(rp, role, board);
  const other0 = await dashCells(rp, "ICU Night RN", board);
  const np = await L.nurse();
  if (!(await applyAs(L, np, "med-surg-night-rn", "Harper L11count", { source: board }))) return;
  await rp.bringToFront();
  await L.go(rp, "/recruiter");
  const b1 = await waitDash(rp, role, board, (c) => c.applicants === b0.applicants + 1);
  L.check(b1.applicants === b0.applicants + 1 && b1.qualified === b0.qualified, "Applicants +1, Qualified same after applying", `applicants ${b0.applicants}->${b1.applicants}, qualified ${b0.qualified}->${b1.qualified}`);
  const ap = await L.rec(); await L.go(ap, "/recruiter/applicants");
  await applicantRow(ap, "Harper L11count").getByRole("button", { name: "Qualified", exact: true }).click();
  await waitRowStatus(ap, "Harper L11count", "Qualified");
  await rp.bringToFront();
  await L.go(rp, "/recruiter");
  const b2 = await waitDash(rp, role, board, (c) => c.qualified === b0.qualified + 1);
  L.check(b2.qualified === b0.qualified + 1 && b2.applicants === b0.applicants + 1, "Qualified +1 after marking qualified", `qualified ${b0.qualified}->${b2.qualified}, applicants ${b2.applicants}`);
  const other2 = await dashCells(rp, "ICU Night RN", board);
  L.check(other2.applicants === other0.applicants && other2.qualified === other0.qualified, "other roles unchanged", JSON.stringify(other2));
});

// L12 Find your status again
// Spec: once you've applied, the home and nurse headers ("Your application"), the nurse and recruiter
// footers, and "See what the nurse sees" on your row all open /nurse/status.
await loop("L12", "Find your status again", async (L) => {
  const np = await L.nurse();
  const name = "Indy L12find";
  if (!(await applyAs(L, np, "ed-rn", name))) return;
  // follows the first link to /nurse/status inside `sel` on `path`; textRe, if given, must match its text
  async function tryLink(page, path, where, sel, textRe) {
    await L.go(page, path);
    const links = page.locator(sel).locator("a[href]");
    const info = await links.evaluateAll((as) => as.map((a) => [a.href, a.textContent ?? ""]));
    const i = info.findIndex(([h]) => L.B.path(h) === "/nurse/status");
    if (!L.check(i >= 0, `${path}: ${where} link to your application`, "none")) return;
    if (textRe) L.check(textRe.test(squash(info[i][1])), `${path}: ${where} link reads "Your application"`, `"${squash(info[i][1])}"`);
    await links.nth(i).click();
    await page.waitForURL((u) => L.B.path(u.href) === "/nurse/status", { timeout: 4000 }).catch(() => {});
    await ready(page);
    L.check(L.B.path(page.url()) === "/nurse/status" && (await currentStep(page)) === "Received", `${path}: ${where} link opens your status`, `at ${L.B.path(page.url())}, step "${await currentStep(page)}"`);
  }
  await tryLink(np, "/", "home header", "header.ct-top", /Your application/);
  for (const path of ["/nurse", "/nurse/ed-rn", "/nurse/ed-rn/apply", "/nurse/icu-night-rn", "/nurse/med-surg-night-rn", "/nurse/status"]) {
    await tryLink(np, path, "nurse header", "header.ct-top", /Your application/);
    await tryLink(np, path, "nurse footer", "footer");
  }
  const rp = await L.rec();
  for (const path of ["/recruiter", "/recruiter/review", "/recruiter/applicants", "/recruiter/links"]) {
    await tryLink(rp, path, "recruiter footer", "footer");
  }
  await L.go(rp, "/recruiter/applicants");
  const see = applicantRow(rp, name).getByRole("link", { name: "See what the nurse sees" });
  if (L.check((await see.count()) === 1, '"See what the nurse sees" on your row', "missing")) {
    await see.click();
    await rp.waitForURL((u) => L.B.path(u.href) === "/nurse/status", { timeout: 4000 }).catch(() => {});
    await ready(rp);
    L.check(L.B.path(rp.url()) === "/nurse/status" && (await currentStep(rp)) === "Received", '"See what the nurse sees" opens your status', `at ${L.B.path(rp.url())}`);
  }
});

// L13 Navigation
const RECRUITER_PAGES = ["/recruiter", "/recruiter/review", "/recruiter/applicants", "/recruiter/links"];
const ALL_PAGES = ["/", ...NURSE_PAGES, ...RECRUITER_PAGES, "/v1"]; // the team's copy
const NURSE_SITE_PAGES = ["/", ...NURSE_PAGES];
// The not-found page is the same for both copies: GitHub Pages serves the root 404.html, which is the nurse site's.
async function notFoundCheck(L, page, base, path) {
  const res = await page.goto(base.url(path)); await ready(page);
  const at = L.at(base.url(path));
  L.check(res.status() === 404, `${at} answers 404`, `HTTP ${res.status()}`);
  const body = squash(await page.locator("body").innerText());
  L.check(/not.*found|couldn.t find that page|404/i.test(body), `${at} shows the not-found page`, `"${short(body)}"`);
  const way = page.locator("main a[href]");
  const hrefs = await way.evaluateAll((as) => as.map((a) => a.href));
  L.check(hrefs.some((h) => L.N.path(h) === "/nurse"), `${at} has a way to the open roles`, `links: ${hrefs.join(", ") || "none"}`);
  const stray = await strayLinks(L, page, "nurse");
  L.check(!stray.length, `${at} links only to nurse pages`, stray.join(", "));
  return body;
}
await loop("L13", "Navigation", async (L) => {
  const np = await L.nurse();
  const rp = await L.rec();
  for (const path of ALL_PAGES) {
    const p = path.startsWith("/recruiter") || path === "/v1" ? rp : np;
    const res = await L.go(p, path);
    L.check(res && res.status() === 200, `${path} loads`, `HTTP ${res && res.status()}`);
  }
  for (const path of NURSE_SITE_PAGES) {
    const res = await L.go(np, path, L.N);
    L.check(res && res.status() === 200, `${path} loads on the nurse site`, `HTTP ${res && res.status()}`);
  }
  // after applying, the status page itself
  await applyAs(L, np, "icu-night-rn", "Jules L13nav");
  await notFoundCheck(L, np, L.T, "/nope");
  await notFoundCheck(L, np, L.N, "/nope");
});

// L14 Errors (offline build)
await loop("L14", "Errors", async (L) => {
  const probe = await fetch(L.B.url("/")).catch(() => null);
  if (!L.check(probe && probe.ok, `offline build served at ${OFFLINE_BASE_URL}`, probe ? `HTTP ${probe.status}` : "not reachable")) return;
  // Apply, in both copies
  const np = await L.nurse();
  await L.both(async () => {
    await L.go(np, "/nurse/icu-night-rn/apply");
    await answerQuestions(np);
    await fillDetails(np, { name: "Kai L14err" });
    await np.getByRole("button", { name: "Send application" }).click();
    await sleep(1500);
    const a = squash(await np.locator("main").getByRole("alert").innerText().catch(() => ""));
    L.check(/couldn.t send/i.test(a) && L.B.path(np.url()) === "/nurse/icu-night-rn/apply", "apply: plain error message", `"${short(a)}" at ${L.B.path(np.url())}`);
    L.check(await np.getByRole("button", { name: "Send application" }).isEnabled().catch(() => false), "apply: button not stuck on Sending…", squash(await np.locator("form button[type=submit]").innerText().catch(() => "")));
  });
  // Load applicants
  const rp = await L.rec();
  await L.go(rp, "/recruiter/applicants");
  let s = await offlineNoStuck(rp);
  L.check(!s.stuck && !s.blank && /couldn.t load/i.test(s.main), "applicants: plain message, not Loading…", `"${short(s.main)}"`);
  // Dashboard (not in the spec's step list, but "a plain message every time")
  await L.go(rp, "/recruiter");
  s = await offlineNoStuck(rp, 1500);
  L.check(/couldn.t load/i.test(s.main), "dashboard: says the latest applications didn't load", "no message");
  // Approve
  await L.go(rp, "/recruiter/review");
  const items = rp.locator("ul.ct-confirm > li");
  for (let i = 0; i < (await items.count()); i++) await items.nth(i).getByRole("button", { name: "Not offered", exact: true }).click();
  await rp.getByRole("button", { name: /^Approve/ }).click();
  await sleep(1500);
  const ra = squash(await rp.locator("main").getByRole("alert").innerText().catch(() => ""));
  L.check(/didn.t save/i.test(ra) && !/final OK/i.test(await h1(rp)), "approve: plain error message, stays on the draft", `"${short(ra)}", heading "${await h1(rp)}"`);
  L.check(await rp.getByRole("button", { name: /^Approve/ }).isEnabled().catch(() => false), "approve: button not stuck on Sending…", "disabled");
  // Open status, with no application and with one this browser remembers, in both copies
  await L.both(async () => {
    await np.evaluate(() => localStorage.clear());
    await L.go(np, "/nurse/status");
    s = await offlineNoStuck(np, 1000);
    L.check(!s.stuck && !s.blank, "status (no application): not blank or Loading…", `"${short(s.main)}"`);
    await np.evaluate(() => localStorage.setItem("ct-proto-v3", JSON.stringify({ approved: false, mineId: "00000000-0000-0000-0000-000000000000", mineSource: "Indeed", arrivedFrom: null })));
    await L.go(np, "/nurse/status");
    s = await offlineNoStuck(np);
    L.check(!s.stuck && !s.blank && /couldn.t load/i.test(s.main), "status (remembered application): plain message", `"${short(s.main)}"`);
  });
}, { baseUrl: OFFLINE_BASE_URL, nurseUrl: OFFLINE_NURSE_URL });

// L15 Nurse-only site
// Spec: the nurse site has no recruiter pages, no links to them and no mention of a "recruiter view";
// typing their addresses gets the not-found page with a way to the open roles and no applicant names.
// What a nurse sends there still reaches the recruiter in the team's copy, and the answer comes back.
const SAMPLE_NAMES = ["Jordan Ellis", "Priya Raman", "Marcus Webb", "Ana Torres", "Sam Okafor"];
await loop("L15", "Nurse-only site", async (L) => {
  L.B = L.N;
  const np = await L.nurse();
  const name = "Kendall L15only";
  if (!(await applyAs(L, np, "icu-night-rn", name))) return;

  // crawl from / and /nurse, with an application sent so the status links show
  const seen = new Set(), queue = ["/", "/nurse"];
  while (queue.length) {
    const path = queue.shift();
    if (seen.has(path)) continue;
    seen.add(path);
    const res = await L.go(np, path); // navCheck reports any link that leaves the nurse pages
    L.check(res.status() === 200, `${path} loads`, `HTTP ${res.status()}`);
    const text = squash(await np.locator("body").innerText()), html = await np.content();
    L.check(!/recruiter view/i.test(text), `${path} doesn't mention the recruiter view`, `"${short(text.match(/.{0,40}recruiter view.{0,40}/i)?.[0])}"`);
    L.check(!/recruiter view|\/recruiter|\/team\b|standalone\.html/i.test(html), `${path} has no trace of the recruiter side in its HTML`, `"${short(html.match(/.{0,40}(recruiter view|\/recruiter|\/team\b|standalone\.html).{0,40}/i)?.[0])}"`);
    for (const h of await np.$$eval("a[href]:not([href^=\"#\"])", (as) => as.map((a) => a.href))) {
      const p = L.N.path(h);
      if (p !== null && NURSE_SITE_PAGES.includes(p) && !seen.has(p)) queue.push(p);
    }
  }
  for (const p of NURSE_SITE_PAGES) L.check(seen.has(p), `${p} reachable on the nurse site`, "not linked from anywhere");

  // typing the team's addresses
  for (const path of [...RECRUITER_PAGES, "/v1", "/standalone.html"]) {
    const body = await notFoundCheck(L, np, L.N, path);
    const html = await np.content();
    const names = [...SAMPLE_NAMES, name].filter((n) => html.includes(n));
    L.check(!names.length, `${path} shows no applicant names`, names.join(", "));
    L.check(!/recruiter view/i.test(body), `${path} doesn't mention the recruiter view`, `"${short(body)}"`);
  }
  for (const path of [...RECRUITER_PAGES, "/v1"]) for (const ext of [".html", ".txt"]) { // the export's other names for a page
    const r = await fetch(L.N.url(path + ext));
    L.check(r.status === 404, `${path + ext} answers 404`, `HTTP ${r.status}`);
  }
  await np.goto(L.N.url("/recruiter")); await ready(np);
  await np.getByRole("link", { name: "See open nursing roles" }).click();
  await np.waitForURL((u) => L.N.path(u.href) === "/nurse", { timeout: 5000 }).catch(() => {});
  await ready(np);
  L.check(L.N.path(np.url()) === "/nurse" && (await np.locator("main ul.ct-list a.ct-role-link").count()) === ROLES.length, "the not-found page's button opens the list of roles", `at ${L.at(np.url())}`);

  // the built files themselves, leaving out the team's copy
  const files = (await readdir(NURSE_OUT, { recursive: true }).catch(() => [])).filter((f) => !/^team([/\\]|$)/.test(f));
  L.check(files.includes("index.html") && files.includes("nurse.html"), `built nurse site found in ${NURSE_OUT}`, `${files.length} files`);
  const pages = files.filter((f) => /(^|[/\\])(recruiter|v1|standalone)([/\\.]|$)/i.test(f));
  L.check(!pages.length, "no recruiter page among the built nurse files", pages.slice(0, 5).join(", "));
  const RECRUITER_ONLY = /recruiter view|\/recruiter\b|See what the nurse sees|Reset this demo|A link for each job board|Qualified applicants per role|Your team decides who moves forward/i;
  for (const f of files.filter((x) => /\.(html|txt|js|json)$/.test(x))) {
    const m = (await readFile(join(NURSE_OUT, f), "utf8")).match(new RegExp(".{0,30}(" + RECRUITER_ONLY.source + ").{0,30}", "i"));
    L.check(!m, `${f} holds nothing from the recruiter side`, `"${short(m?.[0])}"`);
  }

  // happy path across the two: applied on the nurse site, moved to Interview in the team's copy
  const rp = await L.rec();
  await L.go(rp, "/recruiter/applicants", L.T);
  const row = applicantRow(rp, name);
  if (!L.check((await until(async () => (await row.count()) === 1, 4000)) && (await rowStatus(rp, name)) === "Received", "the nurse site's application is in the team's list as Received", await rowStatus(rp, name))) return;
  await row.getByRole("button", { name: "Interview", exact: true }).click();
  L.check((await waitRowStatus(rp, name, "Interview")) === "Interview", "recruiter moves it to Interview", await rowStatus(rp, name));
  await np.bringToFront();
  await L.go(np, "/nurse/status");
  const msg = await statusCallout(np);
  L.check(/invited to interview/i.test(msg) && (await currentStep(np)) === "Interview", "the nurse site shows Interview", `"${short(msg)}", step "${await currentStep(np)}"`);
});

// The nurse features' states in one copy: skills steps, results, talking, recorder, commitment, prep, video scenes, sample.
async function tourNurse(L, p, base, look) {
  const label = (path, state) => L.at(base.url(path)) + ` (${state})`;
  const open = async (path) => { await p.goto(base.url(path)); await ready(p); };
  const press = async (name, scope = p) => { await scope.getByRole("button", { name, exact: typeof name === "string" }).click(); await sleep(120); };
  // skills steps: what's missing on each, then the results
  const M = "/nurse/match";
  await open(M);
  await press("Next"); await look(p, label(M, "step 1, nothing picked"));
  await press("See a sample result"); await look(p, label(M, "sample result"));
  await press("Start with my own skills");
  await p.getByLabel("Somewhere else, or just starting").check(); await p.getByLabel("Less than 1 year").check();
  await press("Next"); await press("Next"); await look(p, label(M, "step 2, nothing ticked"));
  await p.getByLabel("Clear handoffs").check(); await p.getByLabel("Wound care").check();
  await press("Next"); await press("Show my roles"); await look(p, label(M, "step 3, nothing picked"));
  await p.getByLabel("Leave the bedside").check(); await p.getByLabel("Days, not nights").check(); await p.getByLabel("Fewer weekends").check();
  await look(p, label(M, "step 3, picked"));
  await press("Show my roles"); await look(p, label(M, "results"));
  // role page with the skills marked, and the video on its last scene and playing
  const R = "/nurse/med-surg-night-rn", I = "/nurse/icu-night-rn";
  await open(R); await look(p, label(R, "skills marked"));
  await open(I);
  await press(/^7 AM/); await look(p, label(I, "last scene picked"));
  await press("Play again"); await look(p, label(I, "video playing"));
  // talking, with a stand-in for the browser's speech tools (fakeSpeech, below)
  const T = "/nurse/talk";
  await open(T);
  await press("Answer out loud"); await until(() => p.evaluate(() => window.__sp.live === 1)); await look(p, label(T, "listening"));
  await hear(p, "I work in the ICU"); await press("Stop listening"); await until(() => p.getByRole("button", { name: "Say more" }).isVisible());
  await look(p, label(T, "heard"));
  await p.evaluate(() => { window.__sp.mic = "blocked"; });
  await press("Say more"); await until(() => p.locator("main .ct-errtext").isVisible()); await look(p, label(T, "microphone blocked"));
  await press("Next question"); await press("Skip"); await press("Skip"); await press("Skip"); await look(p, label(T, "what we heard"));
  // commitment form and the recorder
  const A = "/nurse/icu-night-rn/apply";
  await open(A);
  if (!L.check(await answerFit(p), "reach the commitment step", `at "${await h1(p)}"`)) return false;
  await look(p, label(A, "commitment"));
  await termCard(p, "Schedule").getByLabel("I'd like to talk about this").check(); await look(p, label(A, "commitment, talk about schedule"));
  await press("Continue, and talk about it first");
  for (const [kind, start] of [["voice", "Record your voice"], ["video", "Record a video"]]) {
    await p.getByRole("radio", { name: start }).check(); await p.locator("main summary").click(); await look(p, label(A, `${kind} resume, sample open`));
    await p.evaluate(() => { window.__denyMic = true; }); await press(start); await until(() => p.locator("main .ct-errtext").isVisible()); await look(p, label(A, `${kind} resume, blocked`));
    await p.evaluate(() => { window.__denyMic = false; }); await press(start);
    if (!L.check(await until(() => p.getByRole("button", { name: "Stop recording" }).isVisible()), `${kind} recording starts`, "no Stop button")) return false;
    await look(p, label(A, `${kind} resume, recording`));
    await sleep(700); await press("Stop recording");
    if (!L.check(await until(() => p.getByRole("button", { name: "Record again" }).isVisible()), `${kind} recording stops`, "no Record again button")) return false;
    await look(p, label(A, `${kind} resume, recorded`));
  }
  // interview prep
  const P = "/nurse/icu-night-rn/prep";
  await open(P);
  await p.locator("main summary").click(); await look(p, label(P, "sample answer open"));
  await press("Record your voice"); await until(() => p.getByRole("button", { name: "Stop recording" }).isVisible()); await look(p, label(P, "recording"));
  await sleep(700); await press("Stop recording"); await until(() => p.getByRole("button", { name: "Record again" }).isVisible()); await look(p, label(P, "recorded"));
  await press("Next question");
  for (const box of await p.locator('main input[type="checkbox"]').all()) await box.check();
  await look(p, label(P, "question 2, checklist done"));
  const S = "/nurse/sample";
  await open(S); await p.getByLabel("I've read it").check(); await look(p, label(S, "guide read"));
  await p.evaluate(() => localStorage.clear());
  return true;
}

// Every screen worth looking at in both copies, in the states a person can reach: calls look(page, label) on each.
async function tour(L, vp, look) {
  await allowRecording(L);
  await L.ctx.addInitScript(fakeSpeech);
  await L.ctx.addInitScript(watchMedia);
  const p = await L.page(vp);
  const see = async (base, path, state = "") => { await p.goto(base.url(path)); await ready(p); await look(p, L.at(base.url(path)) + state); };
  for (const base of [L.N, L.T]) {
    const label = (path, state) => L.at(base.url(path)) + ` (${state})`;
    await p.goto(base.url("/")); await p.evaluate(() => localStorage.clear());
    for (const path of base === L.N ? NURSE_SITE_PAGES : ["/", ...NURSE_PAGES]) await see(base, path);
    if (!(await tourNurse(L, p, base, look))) return;
    // apply: license stop, details, errors; then the status page and the header link
    const applyPath = "/nurse/icu-night-rn/apply";
    await p.goto(base.url(applyPath)); await ready(p);
    await p.getByRole("button", { name: "No", exact: true }).click(); await sleep(100);
    await look(p, label(applyPath, "license stop"));
    await p.getByRole("button", { name: "Change my answer" }).click();
    await p.getByRole("button", { name: "Yes", exact: true }).click(); await sleep(100);
    await look(p, label(applyPath, "second question"));
    if (!L.check(await answerQuestions(p), "reach details", "stuck")) return;
    await p.getByRole("button", { name: "Send application" }).click(); await sleep(100);
    await look(p, label(applyPath, "details with errors"));
    await fillDetails(p, { name: "Lane Tour" });
    await p.getByRole("button", { name: "Send application" }).click();
    await p.waitForURL((u) => base.path(u.href) === "/nurse/status", { timeout: 6000 }).catch(() => {});
    await ready(p);
    await look(p, label("/nurse/status", "received"));
  }
  await see(L.N, "/nope"); await see(L.N, "/recruiter");
  // recruiter side
  for (const path of RECRUITER_PAGES) await see(L.T, path);
  await see(L.T, "/recruiter/applicants");
  const row = applicantRow(p, "Lane Tour").first();
  await row.getByRole("button", { name: "Not moving forward" }).click(); await sleep(150);
  await look(p, "/recruiter/applicants (undo showing)");
  await p.locator(".ct-toast").getByRole("button", { name: "Undo" }).click(); await sleep(150);
  await row.getByRole("button", { name: "Interview", exact: true }).click(); await sleep(300);
  await look(p, "/recruiter/applicants (after a change)");
  await row.locator("select").selectOption({ label: "Joining an interview on Teams" }); await sleep(150);
  await look(p, "/recruiter/applicants (guide sent)");
  await p.goto(L.T.url("/recruiter/review")); await ready(p);
  const items = p.locator("ul.ct-confirm > li");
  await items.nth(0).locator("input").fill("$6 an hour");
  await items.nth(0).getByRole("button", { name: "Confirm", exact: true }).click();
  await look(p, "/recruiter/review (one confirmed)");
  for (let i = 1; i < 4; i++) await items.nth(i).getByRole("button", { name: "Not offered", exact: true }).click();
  await look(p, "/recruiter/review (all confirmed)");
  await p.getByRole("button", { name: /^Approve/ }).click();
  await until(async () => /final OK/i.test(await h1(p)), 4000);
  await look(p, "/recruiter/review (approved)");
  await p.getByRole("button", { name: /^Take off.*ICU/ }).click(); await p.getByRole("button", { name: /^See scenes.*Med-Surg/ }).click(); await sleep(100);
  await look(p, "/recruiter/review (a video taken off, scenes open)");
  await p.getByRole("button", { name: "Play", exact: true }).click(); await sleep(100);
  await look(p, "/recruiter/review (scenes playing)");
  await see(L.T, "/nurse/icu-night-rn", " (after the recruiter's approval)");
  return p;
}
// One line per problem, with the screens it shows on, so a site-wide slip doesn't print fifty times.
function reportOnce(L, found) {
  for (const [what, places] of found) L.fails.push(`${what} / on ${places.size} screens: ${[...places].slice(0, 3).join(", ")}${places.size > 3 ? "…" : ""}`);
}
const collector = () => { const m = new Map(); return { m, add: (what, place) => { if (!m.has(what)) m.set(what, new Set()); m.get(what).add(place); } }; };

// L16 Skip to content (design.md section 9): there for keyboard and screen-reader users, out of sight for everyone else
await loop("L16", "Skip to content", async (L) => {
  const { m, add } = collector();
  const shownNow = (p) => p.evaluate(() => { const e = document.querySelector("a.ct-skip"); if (!e) return null; const r = e.getBoundingClientRect(); return r.right > 0 && r.left < innerWidth && r.bottom > 0 && r.top < innerHeight; });
  const active = (p) => p.evaluate(() => {
    const e = document.activeElement;
    if (!e || e === document.body) return { ok: false, skip: false, what: "nothing" };
    const r = e.getBoundingClientRect(), cs = getComputedStyle(e);
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    const ok = r.width > 1 && r.height > 1 && r.x >= 0 && r.y >= 0 && r.right <= innerWidth && r.bottom <= innerHeight && cs.visibility === "visible" && Number(cs.opacity) > 0 && !!hit && (e.contains(hit) || hit.contains(e));
    const main = document.querySelector("main");
    const inContent = !!main && (main.contains(e) || !!(main.compareDocumentPosition(e) & Node.DOCUMENT_POSITION_FOLLOWING));
    return { ok, skip: e.matches("a.ct-skip"), inContent, what: `${e.tagName.toLowerCase()} "${(e.getAttribute("aria-label") || e.textContent || "").trim().slice(0, 40)}" at ${Math.round(r.x)},${Math.round(r.y)}` };
  });
  for (const [vp, open] of [[NURSE_VP, L.nurse], [REC_VP, L.rec]]) {
    const q = await open();
    for (const url of [...NURSE_SITE_PAGES.map((x) => L.N.url(x)), L.N.url("/nope"), ...ALL_PAGES.map((x) => L.T.url(x))]) {
      await q.goto(url); await ready(q);
      const label = `${L.at(url)} at ${vp.width} px`;
      if (L.T.path(url) === "/v1") await until(async () => (await q.locator("h1").count()) > 0, 8000);
      const n = await q.evaluate(() => ({ h1: [...document.querySelectorAll("h1")].filter((e) => e.checkVisibility()).length, main: document.querySelectorAll("main").length, skip: document.querySelectorAll("a.ct-skip").length }));
      if (n.h1 !== 1) add(`${n.h1} h1s, should be one`, label);
      if (n.main !== 1) add(`${n.main} mains, should be one`, label);
      if (n.skip !== 1) add(`${n.skip} "Skip to content" links, should be one`, label);
      if (await shownNow(q)) add('"Skip to content" shows before anyone presses Tab', label);
      await q.keyboard.press("Tab");
      const f = await active(q);
      if (!f.ok) add(`the first Tab lands on something that can't be seen (${f.what})`, label);
      if (!n.skip) continue;
      if (!f.skip) { add(`the first Tab lands on ${f.what}, not "Skip to content"`, label); continue; }
      await q.keyboard.press("Enter"); await sleep(100);
      await q.keyboard.press("Tab");
      const g = await active(q);
      if (!g.inContent) add(`after following it, Tab lands on ${g.what}, not in the content`, label);
      if (await shownNow(q)) add('"Skip to content" stays on screen after it is used', label);
    }
  }
  // Tapping through: Next.js moves focus after an in-app navigation, which once made the link pop up by itself
  const t = await L.nurse();
  const quiet = async (step) => { await ready(t); if (await shownNow(t)) add('"Skip to content" pops up without Tab', `after ${step}`); };
  await t.goto(L.N.url("/")); await quiet("loading the list");
  await t.getByRole("link", { name: /^ICU Night RN/ }).click(); await t.waitForURL(/icu-night-rn$/); await quiet("tapping a role");
  await t.getByRole("link", { name: /Check if you fit/ }).click(); await t.waitForURL(/apply$/); await quiet("tapping Check if you fit");
  await answerQuestions(t); await quiet("answering the questions");
  await fillDetails(t, { name: "Parker L16skip" });
  await t.getByRole("button", { name: "Send application" }).click(); await t.waitForURL(/status$/); await quiet("sending the application");
  await t.getByRole("link", { name: "Open your prep guide" }).click(); await t.waitForURL(/prep$/); await quiet("opening the prep guide");
  await t.getByRole("button", { name: "Next question" }).click(); await quiet("the next practice question");
  await t.goto(L.N.url("/nurse")); await quiet("the roles");
  await t.getByRole("link", { name: /^Start from your skills/ }).click(); await t.waitForURL(/match$/); await quiet("tapping Start from your skills");
  await t.getByLabel("ICU", { exact: true }).check(); await t.getByLabel("1 to 2 years").check();
  await t.getByRole("button", { name: "Next" }).click(); await quiet("skills step 1");
  await t.getByRole("button", { name: "Next" }).click(); await quiet("skills step 2");
  await t.getByLabel("I'm not sure yet").check(); await t.getByRole("button", { name: "Show my roles" }).click(); await quiet("the results");
  await t.locator("main").getByRole("link", { name: "Triage", exact: true }).first().click(); await t.waitForURL(/toolkit\/triage$/); await quiet("opening a guide");
  await t.goto(L.N.url("/nurse")); await quiet("the roles again");
  await t.getByRole("link", { name: /^Curious about other nursing jobs/ }).click(); await t.waitForURL(/jobs$/); await quiet("opening the other jobs");
  await t.getByRole("link", { name: /^Case manager/ }).click(); await t.waitForURL(/jobs\/case$/); await quiet("opening a job");
  const r = await L.rec();
  await r.goto(L.T.url("/recruiter")); await ready(r);
  for (const tab of ["Role pages", "Applicants", "Job board links", "Dashboard"]) {
    await r.getByRole("navigation").getByRole("link", { name: tab, exact: true }).click(); await ready(r);
    if (await shownNow(r)) add('"Skip to content" pops up without Tab', `after tapping ${tab}`);
  }
  reportOnce(L, m);
});

// L17 Brand (design.md sections 2, 3.1, 3.2 and 3.3, and the contrast in section 11)
// Colors as in the table in section 3.1, the proposed status colors included.
const PALETTE = {
  "#364AE2": "primary", "#2563EB": "primary-hover", "#00B4A6": "teal", "#008075": "teal-deep", "#7C3AED": "violet", "#5B4BDB": "indigo",
  "#DEF7F5": "teal-pale", "#0E1225": "ink", "#566376": "slate", "#F4F6FA": "bg", "#DEE2ED": "border", "#FFFFFF": "surface",
  "#B42318": "danger", "#FEF3F2": "danger-bg", "#8A5A00": "warning", "#FFF4E0": "warning-bg", "#027A48": "success", "#ECFDF3": "success-bg",
};
// The two gradients in the table, and the tints the wash behind the headings may be made of (any strength; realContrast says if it's too much).
const GRADIENT = ["#00B4A6", "#2563EB", "#5B4BDB", "#7C3AED"], GRADIENT_TEXT = ["#008075", ...GRADIENT.slice(1)], WASH = ["#00B4A6", "#7C3AED"];
// Runs in the page. Left out: the browser's own checkbox and the file input's "Choose file" button.
function inspectBrand({ palette, desktop, gradient, gradientText, wash }) {
  const out = []; const bad = (s) => out.push(s);
  const parse = (c) => { const n = (c.match(/[\d.]+/g) || []).map(Number); return /^rgba?\(/.test(c) ? { r: n[0], g: n[1], b: n[2], a: n[3] ?? 1 } : null; };
  const hex = ({ r, g, b }) => "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase();
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const over = (t, u) => ({ r: t.r * t.a + u.r * (1 - t.a), g: t.g * t.a + u.g * (1 - t.a), b: t.b * t.a + u.b * (1 - t.a), a: 1 });
  const name = (e) => e.tagName.toLowerCase() + (typeof e.className === "string" && e.className ? "." + e.className.trim().split(/\s+/).join(".") : "");
  const inPalette = (c, what, e) => {
    const v = parse(c);
    if (!v) return bad(`${what} of ${name(e)} is ${c}, can't be read`);
    if (v.a === 0) return;
    if (v.a < 1 || !palette.includes(hex(v))) bad(`${what} of ${name(e)} is ${hex(v)}${v.a < 1 ? ` at ${v.a}` : ""}, not in the palette`);
  };
  // Gradients (section 3.1): thin accent bars in --ct-gradient, accent words in --ct-gradient-text, and the wash, whose layer is the body's own.
  const linear = (image) => { const k = image.match(/^linear-gradient\(90deg, (rgb\([^)]*\)(?:, )?)+\)$/) && image.match(/rgb\([^)]*\)/g).map((c) => hex(parse(c))); return k ? k.join() : image; };
  const checkGradient = (cs, what, box) => {
    const image = cs.backgroundImage;
    if (image === "none") return;
    const parts = image.match(/rgba?\([^)]*\)/g) ?? [];
    if (what === "body::after" && !/url\(/.test(image) && parts.length && parts.every((c) => wash.includes(hex(parse(c))) && parse(c).a < 1)) return;
    if (linear(image) !== gradient.join()) bad(`${what} has the background ${linear(image)}, not the brand gradient`);
    else if (!(box <= 8)) bad(`${what} has the brand gradient ${box} px high, not as a thin bar`);
  };
  // Accent words: clear text with the gradient showing through it. Only in an h1, only some of its words, only in the text gradient's own stops.
  const accent = (cs) => (cs.backgroundClip === "text" || cs.webkitBackgroundClip === "text") && parse(cs.color)?.a === 0;
  const checkAccent = (e, cs) => {
    const h = e.closest("h1");
    if (!h) bad(`gradient words ${name(e)} aren't in an h1`);
    else if (h.textContent.trim() === e.textContent.trim()) bad(`all of the h1 is in gradient words (${name(e)}), not a few of them`);
    if (linear(cs.backgroundImage) !== gradientText.join()) bad(`gradient words ${name(e)} are in ${linear(cs.backgroundImage)}, not the text gradient ${gradientText.join()}`);
    const need = parseFloat(cs.fontSize) >= 24 ? 3 : 4.5;
    for (const c of gradientText) contrast(`rgb(${[1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)).join(", ")})`, e, "gradient", need, e.parentElement);
  };
  const backdrop = (e) => {
    const layers = [];
    for (let x = e; x; x = x.parentElement) {
      const cs = getComputedStyle(x);
      if (cs.backgroundImage !== "none") bad(`text of ${name(e)} sits on an image or gradient (${name(x)})`);
      const v = parse(cs.backgroundColor);
      if (v && v.a > 0) { layers.push(v); if (v.a === 1) break; }
    }
    return layers.reverse().reduce((u, t) => over(t, u), { r: 255, g: 255, b: 255, a: 1 });
  };
  const contrast = (c, e, what, need = 4.5, on = e) => {
    const bg = backdrop(on), fg = over(parse(c), bg), a = lum(fg), b = lum(bg);
    const k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    if (k < need) bad(`${what} of ${name(e)} has contrast ${k.toFixed(2)}:1 (${hex(fg)} on ${hex(bg)})`);
  };
  const shown = [...document.body.querySelectorAll("*")].filter((e) => e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && !["SCRIPT", "STYLE", "OPTION"].includes(e.tagName) && !e.closest("next-route-announcer") && e.getBoundingClientRect().width > 0);
  let labels = 0;
  for (const e of [document.body, ...shown]) {
    const cs = getComputedStyle(e);
    const native = e.matches('input[type="checkbox"], input[type="radio"]');
    const field = e.matches("input, select, textarea") && !native;
    const text = field || [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    // --- colors
    if (!native) {
      inPalette(cs.backgroundColor, "background", e);
      for (const s of ["Top", "Right", "Bottom", "Left"]) if (parseFloat(cs[`border${s}Width`]) > 0 && cs[`border${s}Style`] !== "none") inPalette(cs[`border${s}Color`], "border", e);
    }
    const words = accent(cs);
    if (!words) checkGradient(cs, name(e), e.getBoundingClientRect().height);
    for (const part of ["::before", "::after"]) {
      const ps = getComputedStyle(e, part);
      if (ps.content === "none" || ps.content === "normal" || ps.display === "none") continue;
      checkGradient(ps, name(e) + part, parseFloat(ps.height));
      inPalette(ps.backgroundColor, `background of ${part}`, e);
      if (!/^""/.test(ps.content)) { inPalette(ps.color, `text of ${part}`, e); contrast(ps.color, e, `text of ${part}`); }
    }
    if (e.ownerSVGElement) { // drawings and icons; an icon tile's lines need 3:1
      const line = /^(M[-\d. ]+[lhvLHV][-\d. ]+)+$/.test(e.getAttribute("d") ?? ""); // single straight lines have nothing to fill
      for (const s of line ? ["stroke"] : ["fill", "stroke"]) if (cs[s] !== "none") inPalette(cs[s], s, e);
      if (e.closest(".ct-tile")) contrast(cs.stroke, e, "icon", 3);
    }
    if (text) {
      if (words) checkAccent(e, cs);
      else { inPalette(cs.color, "text", e); contrast(cs.color, e, "text"); }
      if (e.matches("[placeholder]") && !e.value) { const c = getComputedStyle(e, "::placeholder").color; inPalette(c, "placeholder", e); contrast(c, e, "placeholder"); }
      // --- type
      const fam = cs.fontFamily.split(",").map((f) => f.trim().replace(/["']/g, ""));
      const mono = fam[0] === "Geist Mono";
      const small = cs.textTransform === "uppercase" && parseFloat(cs.fontSize) <= 12;
      if (small) labels++;
      if (!mono && !(fam[0] === "Geist" && fam[1] === "Arial")) bad(`font of ${name(e)} is ${cs.fontFamily}, not Geist then Arial`);
      if (small && !mono) bad(`small uppercase label ${name(e)} is in ${fam[0]}, not Geist Mono`);
      if (mono && !small && !e.matches("code, td")) bad(`${name(e)} is in Geist Mono, which is for codes, table figures and small labels`);
      if (cs.textTransform === "uppercase" && !small) bad(`${name(e)} is uppercase above label size`);
    }
    if (e.matches("h1, h2")) {
      const got = `${parseFloat(cs.fontSize)}/${parseFloat(cs.lineHeight)} ${cs.fontWeight}`;
      const label = cs.textTransform === "uppercase"; // an h2 set as a small label takes the caption size
      const want = e.matches("h1") ? (desktop ? "36/42 600" : "28/34 600") : label ? "12/16 500" : desktop && !e.closest(".ct-card") ? "28/34 600" : "20/28 600";
      if (got !== want) bad(`${name(e)} is ${got}, should be ${want}`);
    }
    // --- shape
    const h = e.getBoundingClientRect().height, radius = [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius];
    if (e.matches(".ct-card, .ct-btn, .ct-choice, button:not(.ct-link)") || field) { if (radius.some((x) => x !== "12px")) bad(`${name(e)} has radius ${radius[0]}, should be 12px`); }
    else if (e.matches(".ct-chip")) { if (radius.some((x) => parseFloat(x) < h / 2)) bad(`chip ${name(e)} has radius ${radius[0]}, not a pill`); }
    else if (!native && radius.some((x) => x !== "0px" && x !== "12px" && x !== "50%" && parseFloat(x) < h / 2)) bad(`${name(e)} has radius ${radius.join(" ")}, should be 12px or a pill`);
  }
  // --- logo
  const logos = [...document.querySelectorAll('img[src*="caretalent-logo"]')].filter((i) => i.checkVisibility());
  if (!logos.length) bad("no CareTalent AI logo on the screen");
  for (const i of logos) {
    const r = i.getBoundingClientRect();
    if (!i.complete || !i.naturalWidth) { bad("the logo image doesn't load"); continue; }
    if (r.width < 120) bad(`the logo is ${r.width.toFixed(0)} px wide, under 120`);
    if (Math.abs(r.width / r.height / (i.naturalWidth / i.naturalHeight) - 1) > 0.02) bad(`the logo is stretched: ${r.width.toFixed(1)}×${r.height.toFixed(1)} from ${i.naturalWidth}×${i.naturalHeight}`);
    const cs = getComputedStyle(i);
    if (cs.filter !== "none" || cs.opacity !== "1" || cs.boxShadow !== "none") bad("the logo has an effect on it");
    if (!["#FFFFFF", "#F4F6FA"].includes(hex(backdrop(i)))) bad(`the full-color logo sits on ${hex(backdrop(i))}`);
  }
  return { out: [...new Set(out)], labels, fonts: document.head.innerHTML.replaceAll("&amp;", "&"), icon: document.querySelector('link[rel="icon"]')?.href ?? "" };
}
const BRAND = { palette: Object.keys(PALETTE), gradient: GRADIENT, gradientText: GRADIENT_TEXT, wash: WASH };
// The contrast a reader really gets. The check above works from each element's own background, so it can't see the
// wash behind the headings (or anything else painted by a layer of its own). This one takes a picture of the whole page
// with the words made clear, and compares each word's color with every pixel behind it. Text in form fields isn't
// measured here, because a field has its own solid background, which the check above reads.
// Runs in the page: marks what has to change for the picture, and says where the words are and what they need.
function wordsForPicture(gradientText) {
  const name = (e) => e.tagName.toLowerCase() + (typeof e.className === "string" && e.className ? "." + e.className.trim().split(/\s+/).join(".") : "");
  const style = document.createElement("style");
  style.id = "l17-picture";
  style.textContent = `*, *::before, *::after, *::marker, *::placeholder { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; }
    [data-l17~="flow"] { position: relative !important; inset: auto !important; transform: none !important; }`; // bars and toasts that float over other text go back to their place in the page
  const found = [];
  for (const e of document.body.querySelectorAll("*")) {
    const cs = getComputedStyle(e), mark = [];
    const words = (cs.backgroundClip === "text" || cs.webkitBackgroundClip === "text") && cs.color === "rgba(0, 0, 0, 0)";
    if (words) { mark.push("words"); e.style.setProperty("background-image", "none", "important"); }
    if (["fixed", "sticky"].includes(cs.position)) mark.push("flow");
    if (mark.length) e.setAttribute("data-l17", mark.join(" "));
    if (e.closest("script, style, select, textarea, next-route-announcer, .ct-skip") || !e.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    for (const n of e.childNodes) if (n.nodeType === 3 && n.textContent.trim()) found.push({ e, n, colors: words ? gradientText : [cs.color], need: words && parseFloat(cs.fontSize) >= 24 ? 3 : 4.5, words });
  }
  document.head.append(style);
  const spots = [];
  for (const { e, n, ...rest } of found) {
    const r = document.createRange(); r.selectNodeContents(n);
    for (const q of r.getClientRects()) {
      let [x0, y0, x1, y1] = [q.left, q.top, q.right, q.bottom];
      for (let x = e; x && x !== document.body; x = x.parentElement) { // leave out what a scrolling table or a hidden label cuts off
        const cs = getComputedStyle(x), b = x.getBoundingClientRect();
        if (cs.overflowX !== "visible") { x0 = Math.max(x0, b.left + x.clientLeft); x1 = Math.min(x1, b.left + x.clientLeft + x.clientWidth); }
        if (cs.overflowY !== "visible") { y0 = Math.max(y0, b.top + x.clientTop); y1 = Math.min(y1, b.top + x.clientTop + x.clientHeight); }
      }
      [x0, y0, x1, y1] = [Math.ceil(x0 + scrollX), Math.ceil(y0 + scrollY), Math.floor(x1 + scrollX), Math.floor(y1 + scrollY)];
      if (x1 - x0 > 1 && y1 - y0 > 1) spots.push({ x: x0, y: y0, w: x1 - x0, h: y1 - y0, name: name(e), ...rest });
    }
  }
  const main = document.querySelector("main").getBoundingClientRect();
  return { spots, edge: [1, Math.ceil(main.top + scrollY) + 1], height: document.documentElement.scrollHeight };
}
function wordsBack() {
  document.getElementById("l17-picture")?.remove();
  for (const e of document.querySelectorAll("[data-l17]")) { if (e.matches('[data-l17~="words"]')) e.style.removeProperty("background-image"); e.removeAttribute("data-l17"); }
}
// Runs in the idle page, which decodes the picture.
async function measurePicture({ png, spots, edge, height, bg }) {
  const hex = (c) => "#" + c.map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
  const rgb = (c) => (c[0] === "#" ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : c.match(/[\d.]+/g).slice(0, 3).map(Number));
  const lum = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const img = new Image(); img.src = "data:image/png;base64," + png; await img.decode();
  const cv = document.createElement("canvas"); cv.width = img.width; cv.height = img.height;
  const g = cv.getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const low = []; let measured = 0;
  for (const s of spots) {
    const w = Math.min(s.w, img.width - s.x), h = Math.min(s.h, img.height - s.y);
    if (s.x < 0 || s.y < 0 || w < 1 || h < 1) continue; // off the page
    measured++;
    const px = new Set(new Uint32Array(g.getImageData(s.x, s.y, w, h).data.buffer));
    let worst = { k: Infinity };
    for (const v of px) {
      const under = [v & 255, (v >> 8) & 255, (v >> 16) & 255], b = lum(under);
      for (const c of s.colors) { const a = lum(rgb(c)), k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); if (k < worst.k) worst = { k, on: hex(under), text: hex(rgb(c)) }; }
    }
    if (worst.k < s.need) low.push({ ...worst, name: s.name, need: s.need, words: s.words });
  }
  const corner = hex([...g.getImageData(...edge, 1, 1).data].slice(0, 3));
  return { low, measured, tinted: corner !== bg, corner, whole: Math.abs(img.height - height) <= 1 };
}
async function realContrast(p) {
  try {
    const at = await p.evaluate(wordsForPicture, GRADIENT_TEXT);
    const png = (await p.screenshot({ fullPage: true, scale: "css" })).toString("base64");
    return await keepAlive.evaluate(measurePicture, { ...at, png, bg: "#F4F6FA" });
  } finally { await p.evaluate(wordsBack); }
}
// Slips put into a page on purpose, to show that the checks above still catch them.
const SLIPS = [
  ["a wash that's too strong", "body::after { background: linear-gradient(rgba(0,180,166,.6), rgba(0,180,166,.6)) !important; }", /^text of .* under 4\.5:1/],
  ["accent words in plain teal", ".ct-accent { background-image: linear-gradient(90deg, #00b4a6, #2563eb, #5b4bdb, #7c3aed) !important; }", /not the text gradient/],
  ["accent words on a darker patch", "main h1 { background: rgba(0,180,166,.4) !important; }", /^gradient words of .* under 3:1/],
  ["accent words outside an h1", ".ct-lead { background: var(--ct-gradient-text); background-clip: text !important; color: transparent !important; }", /aren't in an h1/],
  ["the brand gradient behind text", ".ct-lead { background: var(--ct-gradient); }", /not as a thin bar/],
  ["no wash", "body::after { display: none !important; }", /no wash/],
];
await loop("L17", "Brand", async (L) => {
  const { m, add } = collector();
  let labels = 0, screens = 0, accents = 0;
  const low = new Map(); // the weakest contrast seen for each kind of text, with its screens
  const picture = async (p, place, say) => {
    const r = await realContrast(p);
    if (!r.whole || !r.measured) say("the picture of the page missed its text or its end");
    if (!r.tinted) say(`no wash at the top of the page (${r.corner})`);
    for (const x of r.low) {
      const key = `${x.words ? "gradient words" : "text"} of ${x.name}, as painted, is under ${x.need}:1`;
      if (!low.has(key)) low.set(key, { k: Infinity, places: new Set() });
      const o = low.get(key); o.places.add(place);
      if (x.k < o.k) Object.assign(o, x);
    }
  };
  const icons = new Set();
  for (const vp of [NURSE_VP, REC_VP]) {
    const look = async (p, label) => {
      const place = `${label} at ${vp.width} px`;
      const r = await p.evaluate(inspectBrand, { ...BRAND, desktop: vp.width >= 1024 });
      for (const x of r.out) add(x, place);
      await picture(p, place, (x) => add(x, place));
      accents += await p.locator("main h1 .ct-accent").count();
      // the stylesheet link, which Next turns into data-href plus inline styles when the build machine is online
      if (!/fonts\.googleapis\.com\/css2\?family=Geist:[^"]*family=Geist\+Mono:/.test(r.fonts)) add("the page doesn't ask for Geist and Geist Mono", place);
      if (r.icon) icons.add(r.icon); else add("no browser tab icon", place);
      labels += r.labels; screens++;
    };
    const p = await tour(L, vp, look);
    if (!p) return;
    // keyboard focus shows in the brand's primary, 2 px (section 9)
    for (const url of [L.N.url("/nurse/icu-night-rn"), L.T.url("/recruiter")]) {
      await p.goto(url); await ready(p); await p.keyboard.press("Tab");
      const o = await p.evaluate(() => { const c = getComputedStyle(document.activeElement); return `${c.outlineWidth} ${c.outlineStyle} ${c.outlineColor}`; });
      L.check(o === "2px solid rgb(54, 74, 226)", `${L.at(url)}: focus ring is 2 px primary`, o);
    }
  }
  for (const i of icons) { const r = await fetch(i); L.check(r.status === 200, "browser tab icon loads", `HTTP ${r.status} for ${i}`); }
  L.check(labels > 0 && accents > 0 && screens >= 250, "looked at labels, accent words and every screen", `${labels} labels and ${accents} accents on ${screens} screens`); // guards against a silent no-op
  for (const [key, o] of low) for (const place of o.places) add(`${key}: ${o.k.toFixed(2)}:1 at worst (${o.text} on ${o.on})`, place);
  // and against a check that no longer sees anything
  const q = await L.page(NURSE_VP);
  await q.goto(L.N.url("/nurse")); await ready(q);
  for (const [what, css, caught] of SLIPS) {
    low.clear();
    const said = [];
    const tag = await q.addStyleTag({ content: css });
    said.push(...(await q.evaluate(inspectBrand, { ...BRAND, desktop: false })).out);
    await picture(q, "", (x) => said.push(x));
    said.push(...low.keys());
    await tag.evaluate((e) => e.remove());
    L.check(said.some((x) => caught.test(x)), `the checks catch ${what}`, short(said.join("; ")) || "nothing");
  }
  reportOnce(L, m);
});

// =====================================================================
// The nurse features of December 30 (docs/nurse-features.md)
// What each unit uses, written out here on purpose so a slip in lib/nurse.ts shows.
const UNIT_SKILLS = {
  "ICU Night RN": ["Ventilator care", "Titrating drips", "Reading heart rhythms", "Acting fast when a patient gets worse", "Clear handoffs", "Talking with families"],
  "Emergency Department RN": ["Triage", "Trauma care", "IV starts and blood draws", "Acting fast when a patient gets worse", "Managing several patients at once", "Talking with families"],
  "Med-Surg Night RN": ["Post-op care", "Pain management", "Wound care", "Managing several patients at once", "Clear handoffs", "Caring for older adults"],
};
const MEDSURG_PRESET = ["Post-op care", "Pain management", "Wound care", "Managing several patients at once", "Clear handoffs", "Discharge planning"];
const tickedBoxes = (page) => page.locator("main .ct-pick").filter({ has: page.locator("input:checked") }).allInnerTexts().then((x) => x.map(squash));
const section = (page, re) => page.locator("main section.ct-section").filter({ has: page.getByRole("heading", { level: 2, name: re }) });

// The six other jobs, written out here on purpose for the same reason: what each uses, and the schedule it gives.
const JOB_FACTS = {
  charge: { title: "Charge nurse", schedule: /same shifts and weekends as the unit/i, skills: ["Managing several patients at once", "Clear handoffs", "Acting fast when a patient gets worse", "Precepting or teaching", "Leading a shift"] },
  manager: { title: "Nurse manager", schedule: /on call by phone one week in four/, skills: ["Leading a shift", "Precepting or teaching", "Talking with families", "Spreadsheets", "Video calls, such as Teams or Zoom", "AI assistants, such as ChatGPT or Gemini"] },
  case: { title: "Case manager", schedule: /one weekend in eight/, skills: ["Discharge planning", "Talking with families", "Caring for older adults", "Electronic charting", "Video calls, such as Teams or Zoom"] },
  clinic: { title: "Clinic nurse", schedule: /Weekdays, 8 AM to 5 PM/, skills: ["Talking with families", "Electronic charting", "IV starts and blood draws", "Managing several patients at once", "Video calls, such as Teams or Zoom"] },
  educator: { title: "Nurse educator", schedule: /some evenings/, skills: ["Precepting or teaching", "Clear handoffs", "Acting fast when a patient gets worse", "Video calls, such as Teams or Zoom", "Electronic charting"] },
  informatics: { title: "Informatics nurse", schedule: /a few launch weekends a year/, skills: ["Electronic charting", "Precepting or teaching", "Spreadsheets", "Video calls, such as Teams or Zoom", "AI assistants, such as ChatGPT or Gemini"] },
};
// The other jobs in the skills results: each counts the nurse's skills right and opens its own page.
async function otherJobs(L, page, sec, have, when) {
  const cards = await sec.locator("li.ct-card").all();
  L.check(cards.length === 3, `${when}: three other jobs`, `${cards.length}`);
  for (const card of cards) {
    const title = squash(await card.getByRole("heading", { level: 3 }).first().innerText());
    const [id, job] = Object.entries(JOB_FACTS).find(([, j]) => j.title === title) ?? [];
    if (!L.check(!!job, `${when}: a job we know`, `"${title}"`)) continue;
    const mine = job.skills.filter((s) => have.includes(s));
    const said = squash(await card.innerText()).match(/You have (\d+) of the (\d+) skills/);
    L.check(Number(said?.[1]) === mine.length && Number(said?.[2]) === job.skills.length, `${when}: ${title} counts the skills right`, said?.[0] ?? "no count");
    L.check((await listUnder(card, page, "You bring")).join() === mine.join(), `${when}: ${title}: what the nurse has`, (await listUnder(card, page, "You bring")).join(", "));
    const to = await card.getByRole("link", { name: new RegExp(`^See a typical day ?: ${title}$`) }).evaluateAll((as) => as.map((a) => a.href));
    L.check(to.length === 1 && L.B.path(to[0]) === `/nurse/jobs/${id}`, `${when}: ${title}: "See a typical day" opens that job`, to.join(", ") || "no link");
  }
}

// L18 Roles from your skills
await loop("L18", "Roles from your skills", async (L) => {
  const p = await L.nurse();
  await L.both(async () => {
    await p.goto(L.B.url("/nurse")); await p.evaluate(() => localStorage.clear());
    await L.go(p, "/nurse");
    await p.getByRole("link", { name: /^Start from your skills/ }).click();
    await p.waitForURL((u) => L.B.path(u.href) === "/nurse/match"); await ready(p); await navCheck(L, p);
    // each step says what's missing, where the nurse can see it
    const alert = p.locator("main").getByRole("alert");
    const missing = async (step, re) => {
      L.check(re.test(squash(await textOf(alert))), `${step} says what's missing`, `"${short(await textOf(alert))}"`);
      L.check(await onScreen(p, alert), `${step}: the message is on the screen at 390 px`, "it's scrolled out of sight");
    };
    await button(p, "Next").click(); await sleep(150);
    await missing("step 1, nothing picked", /where you work/i);
    await p.getByLabel("Med-surg", { exact: true }).check();
    await button(p, "Next").click(); await sleep(150);
    await missing("step 1, no years picked", /how long/i);
    await p.getByLabel("3 to 5 years").check();
    await button(p, "Next").click(); await sleep(150);
    L.check((await h1(p)) === "What are you good at?" && (await alert.count()) === 0, "step 2 shows, without the old message", await h1(p));
    L.check(await p.evaluate(() => document.activeElement?.tagName === "H1"), "moving on puts the reader at the new heading", await p.evaluate(() => document.activeElement?.tagName));
    const pre = await tickedBoxes(p);
    L.check(pre.sort().join() === [...MEDSURG_PRESET].sort().join(), "the skills common in med-surg are ticked to check", pre.join(", "));
    for (const s of pre) await p.getByLabel(s, { exact: true }).uncheck();
    await button(p, "Next").click(); await sleep(150);
    await missing("step 2, nothing ticked", /at least one skill/i);
    for (const s of [...MEDSURG_PRESET, "Titrating drips"]) await p.getByLabel(s, { exact: true }).check();
    await button(p, "Next").click(); await sleep(150);
    await button(p, "Show my roles").click(); await sleep(150);
    await missing("step 3, nothing picked", /what you.d like next/i);
    // back and forth keeps the answers
    await button(p, "Back").click(); await sleep(100); await button(p, "Back").click(); await sleep(100);
    L.check((await p.getByLabel("Med-surg", { exact: true }).isChecked()) && (await p.getByLabel("3 to 5 years").isChecked()), "Back keeps the answers", "gone");
    await button(p, "Next").click(); await sleep(100);
    L.check(await p.getByLabel("Titrating drips").isChecked(), "Back keeps the ticks", "gone");
    await button(p, "Next").click(); await sleep(100);
    await p.getByLabel("Stay at the bedside").check(); await p.getByLabel("Days, not nights").check(); await p.getByLabel("Fewer weekends").check();
    await button(p, "Show my roles").click(); await sleep(200);

    // the results
    const have = [...MEDSURG_PRESET, "Titrating drips"];
    const results = async (when) => {
      if (!L.check((await h1(p)) === "Roles that use your skills", `${when}: results show`, `heading "${await h1(p)}"`)) return false;
      const open = section(p, "Open now").locator("li.ct-card");
      const seen = [];
      for (const card of await open.all()) seen.push([squash(await card.getByRole("heading", { level: 3 }).first().innerText()), Number((await card.innerText()).match(/You have (\d+) of the 6/)?.[1])]);
      L.check(seen.map(([t]) => t).sort().join() === ROLES.map((r) => r.title).sort().join(), `${when}: every open role shows`, JSON.stringify(seen));
      L.check(seen.every(([, n], i) => !i || seen[i - 1][1] >= n), `${when}: most skills in common first`, JSON.stringify(seen));
      for (const [t, n] of seen) L.check(n === UNIT_SKILLS[t]?.filter((s) => have.includes(s)).length, `${when}: ${t} counts the skills right`, `${n}`);
      return true;
    };
    if (!(await results("first time"))) return;
    for (const r of ROLES) {
      const card = resultCard(p, r.title);
      const bring = await listUnder(card, p, "You bring"), build = await listUnder(card, p, "You could build");
      L.check(bring.join() === UNIT_SKILLS[r.title].filter((s) => have.includes(s)).join(), `${r.title}: what the nurse has`, bring.join(", "));
      L.check(build.join() === UNIT_SKILLS[r.title].filter((s) => !have.includes(s)).join(), `${r.title}: what the nurse could build`, build.join(", "));
    }
    const checks = async (t) => (await listUnder(resultCard(p, t), p, "Check before you apply")).join(" ");
    const icu = await checks("ICU Night RN"), ed = await checks("Emergency Department RN"), ms = await checks("Med-Surg Night RN");
    L.check(/night role/.test(icu) && /every third weekend/.test(icu) && /1 year of ICU/.test(icu), "ICU: check nights, weekends and experience", icu);
    L.check(/rotate/.test(ed) && /every other weekend/.test(ed) && !/They'll ask/.test(ed), "ED: check rotating shifts and weekends, and med-surg counts as acute care", ed);
    L.check(/night role/.test(ms) && /every third weekend/.test(ms) && !/They'll ask/.test(ms), "Med-surg: check nights and weekends", ms);
    L.check(!/bedside/.test(icu + ed + ms), "no bedside warning for a nurse who wants to stay there", icu);
    const h2s = async () => (await p.locator("main h2").allInnerTexts()).map(squash);
    L.check(/^Open now$/.test((await h2s())[0]) && /^Other jobs at/.test((await h2s())[1]), "open roles first, then the other jobs in the hospital", (await h2s()).join(" / "));
    const others = section(p, /^Other jobs/);
    await otherJobs(L, p, others, have, "first time");
    L.check((await others.locator("li.ct-card").count()) >= 1 && /can.t apply to them yet/.test(squash(await others.innerText())), "other jobs show, and say nobody can apply to them yet", short(await textOf(others)));

    // a guide and back
    await resultCard(p, "Emergency Department RN").getByRole("link", { name: "Triage", exact: true }).click();
    await p.waitForURL((u) => L.B.path(u.href) === "/nurse/toolkit/triage"); await ready(p); await navCheck(L, p);
    L.check((await p.getByRole("heading", { name: "Three things to do" }).count()) === 1 && (await p.locator("main ol li").count()) === 3, "the guide gives three things to do", `${await p.locator("main ol li").count()}`);
    L.check(/Idea we.re testing/.test(await mainText(p)), "the guide says it's an idea being tested", "it doesn't");
    await p.getByRole("link", { name: "See how your skills match the open roles" }).click();
    await p.waitForURL((u) => L.B.path(u.href) === "/nurse/match"); await ready(p);
    await results("back from the guide by its link");
    await resultCard(p, "Emergency Department RN").getByRole("link", { name: "Triage", exact: true }).click();
    await p.waitForURL((u) => L.B.path(u.href) === "/nurse/toolkit/triage"); await ready(p);
    await p.goBack(); await ready(p);
    await results("back from the guide with the browser's Back");
    await p.reload(); await ready(p);
    await results("after a reload");

    // role pages mark the skills
    for (const r of ROLES) {
      await L.go(p, `/nurse/${r.slug}`);
      const list = p.locator("main ul.ct-skilllist li");
      const marked = (await list.filter({ hasText: "(you have this)" }).allInnerTexts()).map((x) => squash(x).replace(" (you have this)", ""));
      L.check(marked.join() === UNIT_SKILLS[r.title].filter((s) => have.includes(s)).join() && (await list.count()) === 6, `${r.slug} marks the nurse's skills`, marked.join(", "));
    }

    // kept in this browser under the nurse's own key only
    const k = await kept(p);
    const where = Object.entries({ ...k.local, ...k.session }).filter(([, v]) => /medsurg|3to5|postop/.test(v)).map(([n]) => n);
    L.check(where.join() === "ct-nurse-v1", "the answers are kept in the nurse's own store only", where.join(", ") || "not kept");

    // change them, with the goal that puts the other jobs first
    await L.go(p, "/nurse/match");
    await button(p, "Change my answers").click(); await sleep(150);
    L.check(await p.getByLabel("Med-surg", { exact: true }).isChecked(), "Change my answers keeps what was picked", "empty");
    await button(p, "Next").click(); await sleep(100); await button(p, "Next").click(); await sleep(100);
    await p.getByLabel("Leave the bedside").check(); await button(p, "Show my roles").click(); await sleep(200);
    await results("after a change");
    L.check(/^Other jobs at/.test((await h2s())[0]), "other jobs come first for a nurse who wants to leave the bedside", (await h2s()).join(" / "));
    L.check((await Promise.all(ROLES.map((r) => checks(r.title)))).every((x) => /bedside role/.test(x)), "each open role then says it's at the bedside", "one doesn't");
    await otherJobs(L, p, others, have, "leaving the bedside");
    L.check(!/Charge nurse/.test(await others.innerText()), "no bedside job among the others then", "Charge nurse shows");

    // the recruiter side never gets the answers
    if (await applyAs(L, p, "med-surg-night-rn", "Noor L18skills")) {
      const rp = await L.rec();
      const outside = [];
      rp.on("request", (r) => { if (r.method() !== "GET") outside.push(r.url()); });
      for (const path of RECRUITER_PAGES) {
        await L.go(rp, path, L.T);
        const t = await mainText(rp);
        L.check(!/Leave the bedside|Titrating drips|3 to 5 years/.test(t), `${path} shows none of the skills answers`, short(t.match(/.{0,40}(Leave the bedside|Titrating drips|3 to 5 years).{0,40}/)?.[0]));
      }
      const db = (await kept(rp)).local["ct-proto-localdb-v1"] ?? "";
      L.check(/Noor L18skills/.test(db) && !/medsurg"|3to5|postop|"off"/.test(db), "nothing of the answers is in what was sent", short(db));
      L.check(!outside.length, "nothing is sent from the recruiter side", outside.join(", "));
      await rp.close();
    }

    // clear
    await L.go(p, "/nurse/match");
    await button(p, "Clear my answers").click(); await sleep(150);
    L.check((await p.locator("main input:checked").count()) === 0, "Clear empties the steps", `${await p.locator("main input:checked").count()} still picked`);
    L.check(!/medsurg|postop/.test(JSON.stringify((await kept(p)).local)), "Clear removes the answers from this browser", short((await kept(p)).local["ct-nurse-v1"]));
    await p.reload(); await ready(p);
    L.check((await h1(p)) === "Find roles from your skills" && (await p.locator("main input:checked").count()) === 0, "still cleared after a reload", await h1(p));
    await L.go(p, "/nurse/med-surg-night-rn");
    L.check((await p.getByText("(you have this)").count()) === 0, "role pages no longer mark skills", "still marked");

    // the sample result
    await L.go(p, "/nurse/match");
    await button(p, "See a sample result").click(); await sleep(200);
    L.check(/Sample result/.test(await mainText(p)) && /made-up nurse/.test(await mainText(p)) && (await h1(p)) === "Roles that use your skills", "the sample result is marked as a sample", await h1(p));
    L.check((await section(p, "Open now").locator("li.ct-card").count()) === 3, "the sample shows every open role", "fewer");
    L.check(!/"unit"/.test(JSON.stringify((await kept(p)).local)), "the sample isn't kept as the nurse's own answers", "kept");
    await button(p, "Start with my own skills").click(); await sleep(150);
    L.check((await h1(p)) === "Find roles from your skills" && (await p.locator("main input:checked").count()) === 0, "from the sample, the nurse starts with empty steps", await h1(p));
  });
});

// L19 Talk instead of tap
await loop("L19", "Talk instead of tap", async (L) => {
  await L.ctx.addInitScript(fakeSpeech);
  const p = await L.nurse();
  const box = p.locator("main textarea");
  const listening = () => until(() => p.evaluate(() => window.__sp.live === 1), 4000);
  await L.go(p, "/nurse");
  await p.getByRole("link", { name: /^Rather talk than type/ }).click();
  await p.waitForURL((u) => L.B.path(u.href) === "/nurse/talk"); await ready(p); await navCheck(L, p);
  L.check(/some browsers send the sound to their own speech service/.test(await mainText(p)), "the page says where the sound may go, before the first answer", "it doesn't");
  L.check((await p.evaluate(() => window.__sp.starts + window.__sp.spoken.length)) === 0, "nothing listens or speaks before the nurse taps", "it does");
  // question 1, by voice
  await button(p, "Answer out loud").click();
  if (!L.check(await listening(), "it listens after reading the question", "not listening")) return;
  L.check((await p.evaluate(() => window.__sp.spoken[0])) === (await h1(p)), "the question is read out loud", await p.evaluate(() => window.__sp.spoken.join(" / ")));
  await hear(p, "I've worked in the ICU"); await sleep(100);
  L.check((await box.inputValue()) === "I've worked in the ICU", "the words show as they're heard", `"${await box.inputValue()}"`);
  await hear(p, "for five ears"); await sleep(100);
  L.check((await box.inputValue()) === "I've worked in the ICU for five ears", "more words are added to the first", `"${await box.inputValue()}"`);
  await button(p, "Stop listening").click();
  L.check(await until(() => p.evaluate(() => window.__sp.live === 0)), "Stop listening stops it", "still listening");
  await box.fill((await box.inputValue()).replace("ears", "years")); // fix a word
  await button(p, "Next question").click();
  // question 2: asked out loud too, now that they've answered by voice
  if (!L.check(await listening(), "the next question is read and listened to", "not listening")) return;
  await hear(p, "Older patients mostly. I'm good with ventilators and talking with families, and I do IVs"); await sleep(100);
  await button(p, "Next question").click();
  L.check(await listening(), "question 3 listens", "not listening");
  L.check((await p.evaluate(() => window.__sp.live)) === 1, "only one question listens at a time", `${await p.evaluate(() => window.__sp.live)}`);
  await button(p, "Back").click(); await sleep(150);
  L.check(/ventilators/.test(await box.inputValue()) && (await p.evaluate(() => window.__sp.live)) === 0, "Back shows the earlier answer and stops listening", `"${await box.inputValue()}"`);
  await button(p, "Next question").click(); await listening();
  await button(p, "Skip").click();
  L.check(await until(async () => /schedule/i.test(await h1(p))), "Skip goes on without an answer", await h1(p));
  await listening(); await hear(p, "Days, and fewer weekends"); await sleep(100);
  await button(p, "See what we heard").click(); await sleep(300);
  L.check((await p.evaluate(() => window.__sp.live)) === 0, "it stops listening at the end", "still on");
  // the steps, filled in to check
  L.check(/This is what we heard/.test(await mainText(p)) && (await tickedBoxes(p)).join() === "ICU,3 to 5 years", "step 1 is filled in from the answers", (await tickedBoxes(p)).join(", "));
  await button(p, "Next").click(); await sleep(150);
  const skills = await tickedBoxes(p);
  L.check(["Ventilator care", "Talking with families", "Caring for older adults", "IV starts and blood draws", "Titrating drips"].every((s) => skills.includes(s)), "step 2 ticks what was heard, plus what's common in the ICU", skills.join(", "));
  await button(p, "Next").click(); await sleep(150);
  L.check((await tickedBoxes(p)).join() === "Days, not nights,Fewer weekends", "step 3 has the schedule, and leaves the skipped question open", (await tickedBoxes(p)).join(", "));
  await p.getByLabel("Try a new unit").check(); await button(p, "Show my roles").click(); await sleep(200);
  L.check((await h1(p)) === "Roles that use your skills", "the results show", await h1(p));
  // a guide and back, and a reload, as in L18: the answers survive
  await p.locator("main ul.ct-skilllist a").first().click(); await p.waitForURL(/toolkit\//); await ready(p);
  await p.goBack(); await ready(p);
  L.check((await h1(p)) === "Roles that use your skills", "Back from a guide shows the results again", `"${await h1(p)}"`);

  // leaving the page while it listens, and while it still reads the question
  for (const [what, readMs] of [["listening", 80], ["reading out loud", 60000]]) {
    await p.evaluate(() => localStorage.clear());
    await L.go(p, "/nurse/talk");
    await p.evaluate((ms) => { window.__sp.readMs = ms; }, readMs);
    await button(p, "Answer out loud").click();
    if (what === "listening") await listening(); else await until(() => p.evaluate(() => !!window.__sp.speaking));
    await p.getByRole("link", { name: "← Open roles" }).click();
    await p.waitForURL((u) => L.B.path(u.href) === "/nurse"); await sleep(600);
    const s = await p.evaluate(() => ({ live: window.__sp.live, speaking: !!window.__sp.speaking, starts: window.__sp.starts }));
    L.check(!s.speaking, `leaving while it's ${what} stops the reading`, "still speaking");
    L.check(s.live === 0 && s.starts === (what === "listening" ? 1 : 0), `leaving while it's ${what}: the microphone is off`, `listening on ${L.at(p.url())} (${s.live} on, started ${s.starts} times)`);
  }

  // what's said means what it says: "not", and words that only look like a match
  for (const [answers, wrong, why] of [
    [["", "", "I don't want to leave the bedside", ""], "Leave the bedside", '"I don\'t want to leave the bedside" doesn\'t pick Leave the bedside'],
    [["", "", "", "Anything but nights"], "Nights", '"Anything but nights" doesn\'t pick Nights'],
    [["I'm 45 years old and work in the ICU", "", "", ""], "6 years or more", '"45 years old" isn\'t read as years of nursing'],
  ]) {
    await L.go(p, "/nurse/talk");
    for (const a of answers) { if (a) await box.fill(a); await p.getByRole("button", { name: /^(Skip|Next question|See what we heard)$/ }).click(); await sleep(60); }
    const picked = await tickedBoxes(p);
    if (!picked.some((x) => /year/.test(x))) await p.getByLabel("1 to 2 years").check();
    if (!answers[0]) await p.getByLabel("ICU", { exact: true }).check();
    await button(p, "Next").click(); await sleep(80); await button(p, "Next").click(); await sleep(80);
    L.check(![...picked, ...(await tickedBoxes(p))].includes(wrong), why, `it picks "${wrong}"`);
  }

  // the microphone blocked: a message, and typing the whole way
  await L.go(p, "/nurse/talk");
  await p.evaluate(() => { window.__sp.mic = "blocked"; window.__sp.readMs = 3000; }); // about how long a real voice takes to read a question
  await button(p, "Answer out loud").click();
  const err = p.locator("main").getByRole("alert");
  L.check(await until(async () => /blocking the microphone.*type your answer/i.test(squash(await err.innerText()))), "blocked microphone: a plain message that offers typing", short(await textOf(err)));
  for (const a of ["ICU for two years", "ventilators", "lead a team", "nights"]) {
    L.check(await until(() => box.isEditable(), 400), `blocked microphone: "${short(await h1(p), 40)}" can be typed into at once`, "the box is locked while the page reads the question and tries the microphone again");
    if (!(await until(() => box.isEditable(), 4000))) return;
    await box.fill(a);
    await p.getByRole("button", { name: /^(Next question|See what we heard)$/ }).click(); await sleep(50);
  }
  await until(async () => (await h1(p)) === "Find roles from your skills");
  L.check((await tickedBoxes(p)).join() === "ICU,1 to 2 years", "typed answers fill in the steps too", (await tickedBoxes(p)).join(", "));

  // no speech tools at all, on the nurse site
  L.B = L.N;
  await L.ctx.addInitScript(() => { for (const k of ["SpeechRecognition", "webkitSpeechRecognition", "speechSynthesis", "SpeechSynthesisUtterance"]) delete window[k]; });
  const q = await L.nurse();
  await L.go(q, "/nurse/talk");
  L.check(await q.evaluate(() => !("speechSynthesis" in window) && !window.SpeechRecognition && !window.webkitSpeechRecognition), "the browser has no speech tools for this part", "it has");
  L.check((await button(q, "Answer out loud").count()) === 0 && /can.t turn speech into words/.test(await mainText(q)), "without speech tools: no microphone button, and it says why", short(await mainText(q)));
  for (const a of ["Emergency, ten years", "triage and trauma", "stay at the bedside", "nights"]) { await q.locator("main textarea").fill(a); await q.getByRole("button", { name: /^(Next question|See what we heard)$/ }).click(); await sleep(80); }
  L.check((await tickedBoxes(q)).join() === "Emergency,6 years or more", "typing fills in the steps", (await tickedBoxes(q)).join(", "));
  await L.go(q, "/nurse/talk");
  await button(q, "Tap through the questions instead").click(); await sleep(150);
  L.check((await h1(q)) === "Find roles from your skills" && (await q.locator("main input:checked").count()) === 0, "tapping instead starts the steps", await h1(q));
});

// L20 Voice or video resume
await loop("L20", "Voice or video resume", async (L) => {
  await allowRecording(L);
  await L.ctx.addInitScript(watchMedia);
  // The stand-in database doesn't keep the resume name, so note what the page hands over for it.
  let noted = 0;
  await L.ctx.route(/\/_next\/static\/chunks\/.*\.js$/, async (route) => {
    const r = await route.fetch(); const js = await r.text();
    const out = js.replace(/p_resume_name:/g, () => { noted++; return "p_resume_name:globalThis.__resumeName="; });
    await route.fulfill({ response: r, body: out });
  });
  const p = await L.nurse();
  const sent = []; // anything that isn't a plain page load
  L.ctx.on("request", (r) => { if (r.method() !== "GET" || r.postDataBuffer()) sent.push(`${r.method()} ${r.url()}`); });
  L.ctx.on("request", (r) => { if (/^data:|[A-Za-z0-9+/=%]{400,}/.test(r.url())) sent.push(`long address ${short(r.url(), 80)}`); });
  const alert = p.locator("main form").getByRole("alert");
  const start = async (kind) => { await p.getByRole("radio", { name: kind === "voice" ? "Record your voice" : "Record a video" }).check(); };
  const record = async (name) => { await button(p, name).click(); return until(() => button(p, "Stop recording").isVisible(), 5000); };
  const stop = async () => { await button(p, "Stop recording").click(); return until(() => button(p, "Record again").isVisible(), 5000); };
  const send = () => button(p, "Send application").click();
  const reachDetails = async (slug = "icu-night-rn") => { await L.go(p, `/nurse/${slug}/apply`); return L.check(await answerQuestions(p), "reach details", `at "${await h1(p)}"`); };
  const src = (sel) => p.locator(`main ${sel}`).getAttribute("src");
  const gone = (url) => recordingGone(p, url);
  const nothingKept = async (when) => {
    const all = JSON.stringify(await kept(p));
    const m = all.match(/.{0,30}(blob:|data:|base64|webm|[A-Za-z0-9+/]{300,}).{0,30}/i);
    L.check(!m, `${when}: nothing of the recording is stored`, short(m?.[0]));
    const k = await kept(p);
    L.check(!Object.keys(k.session).length && !k.db.length && !k.caches.length && !k.cookies, `${when}: no other storage is used`, JSON.stringify({ session: k.session, db: k.db, caches: k.caches, cookies: k.cookies }));
  };

  await L.both(async (copy) => {
    await p.goto(L.B.url("/nurse")); await p.evaluate(() => localStorage.clear());
    if (!(await reachDetails())) return;
    // on arrival the nurse sees the top of the form, not the middle of it
    L.check(await onScreen(p, p.locator("main h1")), '"Your details" opens at its heading at 390 px', "the page stays scrolled down, past the name and email boxes");
    await fillDetails(p, { name: "Reese L20voice", resume: false });
    // send without one
    await start("voice");
    await send(); await sleep(150);
    L.check(/Record your voice resume, or pick another way/.test(squash(await textOf(alert))), "sending without a recording says what's missing", short(await textOf(alert)));
    L.check(await onScreen(p, alert), "that message is on the screen at 390 px", "it's scrolled out of sight");
    // record, with the questions one at a time
    if (!L.check(await record("Record your voice"), "voice recording starts", squash(await p.locator(".ct-recorder").innerText()))) return;
    L.check((await openedTracks(p)) === "audio" && (await liveTracks(p)) === 1, "voice uses the microphone only", await openedTracks(p));
    L.check(/Question 1 of 4/i.test(await p.locator(".ct-recorder").innerText()), "the first question shows", squash(await p.locator(".ct-recorder").innerText()));
    await button(p, "Next question").click(); await sleep(100);
    L.check(/Question 2 of 4/i.test(await p.locator(".ct-recorder").innerText()), "the next question shows while recording", squash(await p.locator(".ct-recorder").innerText()));
    L.check(await until(async () => /0:0[1-9] of 3:00/.test(await p.getByRole("timer").innerText()), 3000), "the time runs", await p.getByRole("timer").innerText());
    // send while recording
    await send(); await sleep(150);
    L.check(/Stop your recording first/.test(squash(await textOf(alert))) && L.B.path(p.url()).endsWith("/apply") && (await liveTracks(p)) === 1, "sending while recording asks to stop first, and keeps recording", short(await textOf(alert)));
    L.check(await p.getByRole("radio", { name: "Upload a resume" }).isDisabled(), "the kind of resume can't change mid-recording", "it can");
    if (!L.check(await stop(), "Stop ends the recording", "no Record again button")) return;
    L.check((await liveTracks(p)) === 0, "the microphone is off after Stop", `${await liveTracks(p)} on`);
    L.check(await p.evaluate(() => document.activeElement?.textContent === "Record again"), "after Stop, the keyboard is at Record again", await p.evaluate(() => document.activeElement?.tagName));
    // play it
    const first = await src("audio");
    const played = await p.locator("main audio").evaluate(async (a) => { a.muted = true; await a.play(); await new Promise((r) => setTimeout(r, 500)); const t = a.currentTime; a.pause(); return { t, error: a.error?.message ?? null }; }).catch((e) => ({ error: e.message }));
    L.check(played.t > 0 && !played.error, "the recording plays", JSON.stringify(played));
    // record again
    if (!L.check(await record("Record again"), "Record again starts", "it doesn't")) return;
    await sleep(1200); await stop();
    const second = await src("audio");
    L.check(second && second !== first && (await gone(first)), "the new recording replaces the first, which is dropped", `${first} -> ${second}`);
    // delete
    await button(p, "Delete").click(); await sleep(150);
    L.check((await p.locator("main audio").count()) === 0 && (await gone(second)) && (await button(p, "Record your voice").isVisible()), "Delete drops it and offers to record again", "still there");
    L.check(await p.evaluate(() => document.activeElement !== document.body), "after Delete, the keyboard still has a place", "focus is lost");
    // send with a voice resume
    await record("Record your voice"); await sleep(1200); await stop();
    const third = await src("audio");
    await nothingKept("before sending");
    await send();
    const ok = await p.waitForURL((u) => L.B.path(u.href) === "/nurse/status", { timeout: 6000 }).then(() => true, () => false);
    if (!L.check(ok, "an application with a voice resume sends with no file", short(await textOf(alert)))) return;
    await ready(p);
    L.check((await currentStep(p)) === "Received", "status Received", await currentStep(p));
    L.check(noted > 0, "the resume name handed to the database can be read", "p_resume_name isn't in the built files");
    const name = await p.evaluate(() => globalThis.__resumeName);
    L.check(/^Voice resume, 0:0[1-4] \(not uploaded in this prototype\)$/.test(name ?? ""), "only the kind and length are saved as the resume name", `"${name}"`);
    L.check((await liveTracks(p)) === 0 && (await gone(third)), "after sending, the microphone is off and the recording is gone", `${await liveTracks(p)} on`);
    await nothingKept("after sending");

    // video
    if (!(await reachDetails("ed-rn"))) return;
    await fillDetails(p, { name: "Reese L20video", resume: false });
    await start("video");
    if (!L.check(await record("Record a video"), "video recording starts", squash(await p.locator(".ct-recorder").innerText()))) return;
    L.check((await liveTracks(p)) === 2, "video uses the camera and the microphone", await openedTracks(p));
    L.check(await until(() => p.locator("main video[aria-label='Your camera']").evaluate((v) => v.videoWidth > 0 && v.muted), 3000), "the nurse sees the camera, muted", "no picture");
    await sleep(1200); await stop();
    L.check((await liveTracks(p)) === 0, "camera and microphone are off after Stop", `${await liveTracks(p)} on`);
    const v = await p.locator("main video").evaluate(async (e) => { e.muted = true; await e.play(); await new Promise((r) => setTimeout(r, 400)); return { w: e.videoWidth, t: e.currentTime, url: e.src }; }).catch((e) => ({ error: e.message }));
    L.check(v.w > 0 && v.t > 0, "the video plays", JSON.stringify(v));
    await send();
    L.check(await p.waitForURL((u) => L.B.path(u.href) === "/nurse/status", { timeout: 6000 }).then(() => true, () => false), "an application with a video resume sends with no file", short(await textOf(alert)));
    await ready(p);
    L.check(/^Video resume, 0:0[1-4] \(not uploaded in this prototype\)$/.test((await p.evaluate(() => globalThis.__resumeName)) ?? ""), "only the kind and length are saved for a video too", `"${await p.evaluate(() => globalThis.__resumeName)}"`);
    L.check((await liveTracks(p)) === 0 && (await gone(v.url)), "after sending, the camera is off and the video is gone", `${await liveTracks(p)} on`);
    await nothingKept("after sending a video");

    // leaving mid-recording, within the site
    if (!(await reachDetails())) return;
    await start("video"); await record("Record a video");
    await p.getByRole("link", { name: "← ICU Night RN" }).click();
    await p.waitForURL((u) => L.B.path(u.href) === "/nurse/icu-night-rn"); await sleep(300);
    L.check((await openedTracks(p)) === "audio,video" && (await liveTracks(p)) === 0, "leaving the page turns the camera and microphone off", `${await liveTracks(p)} of ${await openedTracks(p)} on`);
    await nothingKept("after leaving");

    // errors, each with a way on; the last one ends with the file upload
    if (!(await reachDetails())) return;
    await fillDetails(p, { name: "Reese L20block", resume: false });
    for (const [kind, name, deny, re] of [
      ["voice", "Record your voice", "NotAllowedError", /blocking the microphone\. Allow it/],
      ["voice", "Record your voice", "NotFoundError", /couldn.t find a microphone/],
      ["voice", "Record your voice", "NotReadableError", /couldn.t start the microphone/],
      ["video", "Record a video", "NotAllowedError", /blocking the camera and microphone\. Allow it/],
    ]) {
      await start(kind); await p.evaluate((d) => { window.__denyMic = d; }, deny);
      await button(p, name).click();
      const e = p.locator(".ct-recorder").getByRole("alert");
      L.check(await until(async () => re.test(squash(await e.innerText()))), `${kind}, ${deny}: a plain message`, short(await textOf(e)));
      L.check((await button(p, name).isEnabled()) && (await p.getByRole("radio", { name: "Upload a resume" }).isEnabled()) && (await liveTracks(p)) === 0, `${kind}, ${deny}: try again or pick another way`, "stuck");
    }
    await p.evaluate(() => { window.__denyMic = false; });
    L.check(await record("Record a video"), "allowing it afterwards works without a reload", "it doesn't"); await sleep(700); await stop();
    await p.evaluate(() => { window.__denyMic = "NotAllowedError"; });
    await button(p, "Record again").click(); await sleep(300);
    L.check((await p.locator("main video").count()) === 1, "a blocked Record again keeps the recording there was", "it's gone");
    await p.getByRole("radio", { name: "Upload a resume" }).check();
    await fillDetails(p, { name: "Reese L20block" }); await send();
    L.check(await p.waitForURL((u) => L.B.path(u.href) === "/nurse/status", { timeout: 6000 }).then(() => true, () => false), "after a blocked microphone, a file still sends", short(await textOf(alert)));
    L.check((await p.evaluate(() => globalThis.__resumeName)) === "resume.pdf", "the file's name is what's saved then", `"${await p.evaluate(() => globalThis.__resumeName)}"`);
    if (copy === "team copy") return; // the rest once is enough: same component

    // a browser that can't record at all
    await reachDetails();
    await p.evaluate(() => { delete window.MediaRecorder; }); await start("voice"); await button(p, "Record your voice").click(); await sleep(100);
    L.check(/can.t record voice/.test(await p.locator(".ct-recorder").innerText()) && (await p.getByRole("radio", { name: "Upload a resume" }).isEnabled()), "a browser that can't record says so, and leaves the upload", squash(await p.locator(".ct-recorder").innerText()));

    // stops by itself at 3 minutes, on a page clock so nobody waits
    const c = await L.nurse();
    await c.clock.install();
    await c.goto(L.N.url("/nurse/icu-night-rn/apply")); await ready(c);
    await answerQuestions(c);
    await c.getByRole("radio", { name: "Record your voice" }).check();
    await button(c, "Record your voice").click();
    await until(() => button(c, "Stop recording").isVisible(), 5000); await sleep(500);
    await c.clock.fastForward(149_000);
    L.check(await until(async () => /30 seconds left/.test(await c.locator(".ct-recorder [role=status]").innerText()), 3000), "it says when 30 seconds are left", `${await c.getByRole("timer").innerText().catch(() => "no timer")}`);
    L.check((await liveTracks(c)) === 1, "still recording before 3 minutes", "stopped early");
    await c.clock.fastForward(31_000);
    L.check(await until(() => button(c, "Record again").isVisible(), 4000), "recording stops by itself at 3 minutes", await c.getByRole("timer").innerText().catch(() => "no timer"));
    L.check(/3:00 long/.test(await c.locator(".ct-recorder").innerText()) && (await liveTracks(c)) === 0, "it's 3:00 long and the microphone is off", `${squash(await c.locator(".ct-recorder").innerText())}, ${await liveTracks(c)} on`);
  });
  L.check(!sent.length, "nothing leaves the browser", [...new Set(sent)].slice(0, 5).join(", "));
});

// L21 Interview prep
await loop("L21", "Interview prep", async (L) => {
  await allowRecording(L);
  await L.ctx.addInitScript(watchMedia);
  const p = await L.nurse();
  await L.both(async () => {
    await p.goto(L.B.url("/nurse")); await p.evaluate(() => localStorage.clear());
    for (const r of ROLES) {
      await L.go(p, `/nurse/${r.slug}`);
      const steps = (await p.locator("main ol.ct-steps li").allInnerTexts()).map(squash);
      await p.getByRole("link", { name: "Get ready for this interview" }).click();
      await p.waitForURL((u) => L.B.path(u.href) === `/nurse/${r.slug}/prep`); await ready(p); await navCheck(L, p);
      const tips = await section(p, /What will happen/).locator("ol > li").evaluateAll((lis) => lis.map((li) => [...li.querySelectorAll("p")].map((x) => x.textContent.trim())));
      L.check(tips.map((t) => t[0]).join("|") === steps.join("|"), `${r.slug}: the same interview steps as the role page`, tips.map((t) => t[0]).join(" / "));
      L.check(tips.every((t) => t.length === 2 && t[1].length > 20), `${r.slug}: a tip for each interview step`, `${tips.filter((t) => t.length === 2).length} of ${tips.length}`);
      const seen = [];
      for (let i = 1; i <= 5; i++) {
        L.check(new RegExp(`Question ${i} of 5`, "i").test(await section(p, "Practice out loud").innerText()), `${r.slug}: question ${i} of 5`, "not shown");
        const q = squash(await p.locator("main .ct-prompt h3").innerText()); seen.push(q);
        const sum = p.locator("main details");
        L.check(!(await sum.evaluate((d) => d.open)), `${r.slug}: question ${i} starts with its sample answer closed`, "open");
        await sum.locator("summary").click();
        L.check((await sum.locator("p").first().isVisible()) && /Made up/.test(await sum.innerText()), `${r.slug}: a sample answer, marked as made up`, squash(await sum.innerText()));
        await button(p, i < 5 ? "Next question" : "Start again").click(); await sleep(100);
        L.check(await p.evaluate(() => document.activeElement?.matches(".ct-prompt h3")), `${r.slug}: moving on puts the reader at the question`, await p.evaluate(() => document.activeElement?.tagName));
        L.check(await onScreen(p, p.locator("main .ct-prompt h3")), `${r.slug}: the new question is on the screen`, "out of sight");
      }
      L.check(new Set(seen).size === 5 && squash(await p.locator("main .ct-prompt h3").innerText()) === seen[0], `${r.slug}: 5 different questions that go round`, `${new Set(seen).size}`);
      const ask = (await section(p, "Questions to ask them").locator("li").allInnerTexts()).map(squash);
      L.check(ask.length >= 3 && ask.every((a) => a.endsWith("?")), `${r.slug}: questions to ask`, ask.join(" / ") || "none");
      // "Asking shows you've read the page": so none may ask what the page already says
      const again = ask.filter((a) => /how far ahead|schedule posted|how often do nurses float|how many holidays|on call\?|one preceptor/i.test(a));
      L.check(!again.length, `${r.slug}: no question the role page already answers`, again.join(" / "));
    }
    // a practice recording is dropped when moving on
    await L.go(p, "/nurse/icu-night-rn/prep");
    await button(p, "Record your voice").click(); await until(() => button(p, "Stop recording").isVisible(), 5000);
    L.check(await button(p, "Next question").isDisabled(), "can't move on while recording", "it can");
    await sleep(1100); await button(p, "Stop recording").click(); await until(() => button(p, "Record again").isVisible(), 5000);
    const url = await p.locator("main audio").getAttribute("src");
    L.check((await liveTracks(p)) === 0, "the microphone is off after Stop", "still on");
    await button(p, "Next question").click(); await sleep(150);
    L.check((await p.locator("main audio").count()) === 0 && (await recordingGone(p, url)), "the practice recording is dropped when moving on", "still there");
    await button(p, "Previous question").click(); await sleep(150);
    L.check((await p.locator("main audio").count()) === 0 && /Question 1 of 5/i.test(await mainText(p)), "and doesn't come back with the question", "it does");
    await button(p, "Record your voice").click(); await until(() => button(p, "Stop recording").isVisible(), 5000);
    await p.getByRole("link", { name: "← ICU Night RN" }).click(); await p.waitForURL(/icu-night-rn$/); await sleep(300);
    L.check((await liveTracks(p)) === 0, "leaving mid-practice turns the microphone off", "still on");
    // checklist, per role
    await L.go(p, "/nurse/icu-night-rn/prep");
    const box = (n) => p.locator('main input[type="checkbox"]').nth(n);
    await box(0).check(); await box(2).check();
    L.check(/2 of 6 done/.test(await mainText(p)), "the checklist counts the ticks", short(await section(p, "Your checklist").innerText()));
    await p.reload(); await ready(p);
    L.check((await box(0).isChecked()) && (await box(2).isChecked()) && !(await box(1).isChecked()), "ticks are there after a reload", "gone");
    await L.go(p, "/nurse/ed-rn/prep");
    L.check((await p.locator("main input:checked").count()) === 0, "ticks are kept per role", "the ED guide is ticked too");
    for (let n = 0; n < 6; n++) await box(n).check();
    L.check(/All done/.test(await mainText(p)), "all ticked says so", short(await section(p, "Your checklist").innerText()));
    // ways back: the role, and once applied the application
    await p.getByRole("link", { name: "Back to the role" }).click(); await p.waitForURL(/ed-rn$/);
    L.check(L.B.path(p.url()) === "/nurse/ed-rn", "Back to the role", L.at(p.url()));
    if (!(await applyAs(L, p, "icu-night-rn", "Tatum L21prep"))) return;
    await p.getByRole("link", { name: "Open your prep guide" }).click(); await p.waitForURL(/icu-night-rn\/prep$/); await ready(p); await navCheck(L, p);
    L.check((await box(0).isChecked()) && (await box(2).isChecked()), "the status page opens the same guide, ticks kept", "ticks gone");
    L.check((await p.getByRole("link", { name: "← ICU Night RN" }).count()) === 1, "still a way back to the role", "none");
    await p.getByRole("link", { name: "Back to your application" }).click(); await p.waitForURL(/status$/); await ready(p);
    L.check((await currentStep(p)) === "Received", "and to the application", await currentStep(p));
  });
});

// "What it asks of your time" on a role page, as { label: text }.
const TIME = ["Start time", "Time off", "Holidays", "Floating", "On call and travel"];
const timeFacts = async (page) => Object.fromEntries(await section(page, "What it asks of your time").locator(".ct-facts > div").evaluateAll((ds) => ds.map((d) => [d.querySelector("h3")?.textContent.trim(), d.querySelector("p")?.textContent.trim()])));

// L22 Commitment form
await loop("L22", "Commitment form", async (L) => {
  const p = await L.nurse();
  await L.both(async (copy) => {
    for (const r of ROLES) {
      await L.go(p, `/nurse/${r.slug}`);
      const pay = squash(await p.locator('[aria-label="Pay"]').innerText()).match(/\$\d+ to \$\d+ an hour/)?.[0];
      const shift = squash(await p.locator("main .ct-facts, main").first().innerText()).match(/(Nights, 7 PM|Rotating days)[^.]*\./)?.[0];
      const onCall = (await timeFacts(p))["On call and travel"];
      await L.go(p, `/nurse/${r.slug}/apply`);
      const asked = [];
      if (!L.check(await answerFit(p, (q) => { asked.push(q); return /license/i.test(q) ? "Yes" : asked.length % 2 ? "Yes" : "No"; }), `${r.slug}: the commitment step follows the questions`, `at "${await h1(p)}"`)) continue;
      L.check(await onScreen(p, p.locator("main h1")), `${r.slug}: it opens at its heading`, "scrolled past");
      L.check(squash(await termCard(p, "Pay").innerText()).includes(pay), `${r.slug}: pay as on the role page`, squash(await termCard(p, "Pay").innerText()));
      L.check(/Riverbend, IN/.test(await termCard(p, "Location").innerText()), `${r.slug}: location`, squash(await termCard(p, "Location").innerText()));
      L.check(squash(await termCard(p, "Schedule").innerText()).includes(shift), `${r.slug}: schedule as on the role page (${shift})`, squash(await termCard(p, "Schedule").innerText()));
      L.check(squash(await textOf(termCard(p, "On call and travel").locator("p"))) === onCall, `${r.slug}: on call and travel as on the role page ("${short(onCall)}")`, await textOf(termCard(p, "On call and travel")));
      const must = (await termCard(p, "What they ask for").locator("li").allInnerTexts()).map(squash);
      L.check(must.join("|") === asked.map((q, i) => `${q} You said ${i % 2 ? "no" : "yes"}.`).join("|"), `${r.slug}: must-haves with the nurse's answers`, must.join(" / "));
      const promise = p.locator("main .ct-callout").filter({ hasText: "promises you" });
      L.check((await promise.locator("li").count()) >= 3 && /Sample wording/.test(await promise.innerText()), `${r.slug}: what the hospital promises, marked as sample wording`, squash(await textOf(promise)));
      L.check(/isn.t a contract/.test(await mainText(p)), `${r.slug}: says it isn't a contract`, "it doesn't");
      L.check((await p.getByRole("link", { name: "See other roles" }).count()) === 1, `${r.slug}: a way out to the other roles`, "none");
      // back and on again
      await button(p, "Back").click(); await sleep(100);
      L.check((await h1(p)) === asked.at(-1), `${r.slug}: Back returns to the last question`, await h1(p));
      await answerFit(p, (q) => (/license/i.test(q) ? "Yes" : "Yes"));
      L.check(await commit(p), `${r.slug}: one tap goes on to the details`, await h1(p));
      await button(p, "Back").click(); await sleep(100);
      L.check((await h1(p)) === COMMIT, `${r.slug}: Back from the details returns to it`, await h1(p));
    }
    // yes to all, sent
    const plain = `Sky L22yes${copy === "team copy" ? "t" : "n"}`, talk = `Sky L22talk${copy === "team copy" ? "t" : "n"}`;
    if (!(await applyAs(L, p, "med-surg-night-rn", plain))) return;
    if (!(await applyAs(L, p, "icu-night-rn", talk, { talkAbout: ["Schedule"] }))) return;
    const call = `Sky L22call${copy === "team copy" ? "t" : "n"}`;
    if (!(await applyAs(L, p, "ed-rn", call, { talkAbout: ["On call and travel"] }))) return;
    // the tick stays when going back
    await L.go(p, "/nurse/ed-rn/apply"); await answerQuestions(p, undefined, ["Pay", "Schedule"]);
    await button(p, "Back").click(); await sleep(100);
    L.check((await termCard(p, "Pay").getByRole("checkbox").isChecked()) && (await termCard(p, "Schedule").getByRole("checkbox").isChecked()) && !(await termCard(p, "Location").getByRole("checkbox").isChecked()), "what the nurse wants to talk about is kept on Back", "gone");
    L.check(/doesn.t stop your application/.test(await mainText(p)), "it says that talking about it doesn't stop the application", "it doesn't");
    const rp = await L.rec();
    await L.go(rp, "/recruiter/applicants", L.T);
    const fit = async (n) => squash(await applicantRow(rp, n).locator("td").nth(2).innerText({ timeout: 4000 }).catch(() => "(row not found)"));
    L.check(/Wants to talk about: schedule/i.test(await fit(talk)), "the recruiter's list shows what the nurse wants to talk about", await fit(talk));
    L.check(/Wants to talk about: on call/i.test(await fit(call)), "the recruiter's list shows when it's on call", await fit(call));
    L.check((await fit(plain)) === "Passed", "yes to all shows as Passed", await fit(plain));
    L.check((await applicantRow(rp, talk).getByRole("button", { name: "Interview", exact: true }).isEnabled()), "the recruiter can still move that nurse on", "can't");
    await rp.close();
  });
});

// L23 Day-in-the-life video
await loop("L23", "Day-in-the-life video", async (L) => {
  const rp = await L.rec(), np = await L.nurse();
  await np.clock.install(); // scenes last 6 seconds each
  const box = rp.locator("main section").filter({ has: rp.getByRole("heading", { name: "Day-in-the-life videos" }) });
  const row = (title) => box.locator("li.ct-videorow").filter({ hasText: title });
  const states = async () => { const o = {}; for (const r of ROLES) o[r.slug] = /On the role page/.test(await row(r.title).innerText()); return o; };
  const video = np.locator("main section").filter({ has: np.getByRole("heading", { name: "Watch a shift in 3 minutes" }) });
  const pagesMatch = async (want, when) => {
    for (const base of [L.T, L.N]) for (const r of ROLES) {
      await L.go(np, `/nurse/${r.slug}`, base);
      const n = await video.count();
      L.check((n === 1) === want[r.slug], `${when}: ${L.at(np.url())} ${want[r.slug] ? "shows" : "doesn't show"} the video`, n ? "it does" : "it doesn't");
      if (n) L.check(/Sample, no real footage yet/.test(await video.innerText()), `${L.at(np.url())}: the video is marked as a sample`, "it isn't");
    }
  };
  await L.go(rp, "/recruiter/review");
  await until(async () => (await states())["icu-night-rn"]);
  const start = { "icu-night-rn": true, "ed-rn": true, "med-surg-night-rn": false };
  L.check(JSON.stringify(await states()) === JSON.stringify(start), "ICU and ED have the video at first", JSON.stringify(await states()));
  L.check(/Samples, no real footage yet/.test(await box.innerText()), "the recruiter sees they're samples", "not marked");
  await pagesMatch(start, "at first");
  await rp.bringToFront();
  await row("ICU Night RN").getByRole("button", { name: /^Take off/ }).click(); await sleep(100);
  L.check(/taken off the ICU Night RN page/.test(await box.getByRole("status").innerText()), "taking it off is confirmed", await box.getByRole("status").innerText());
  await row("Med-Surg Night RN").getByRole("button", { name: /^Add sample video/ }).click(); await sleep(100);
  L.check(/added to the Med-Surg Night RN page/.test(await box.getByRole("status").innerText()), "adding it is confirmed", await box.getByRole("status").innerText());
  const scenes = row("Med-Surg Night RN").getByRole("button", { name: /scenes/ });
  await scenes.click(); await sleep(100);
  L.check((await scenes.getAttribute("aria-expanded")) === "true" && (await row("Med-Surg Night RN").locator("ol.ct-scenes li").count()) === 6, "the scenes open for the recruiter", `${await row("Med-Surg Night RN").locator("ol.ct-scenes li").count()} scenes`);
  await scenes.click(); await sleep(100);
  L.check((await box.locator("ol.ct-scenes").count()) === 0, "and close", "still open");
  const changed = { "icu-night-rn": false, "ed-rn": true, "med-surg-night-rn": true };
  await pagesMatch(changed, "after the change");
  await rp.reload(); await ready(rp); await until(async () => (await states())["med-surg-night-rn"]);
  L.check(JSON.stringify(await states()) === JSON.stringify(changed), "the change is kept after a reload", JSON.stringify(await states()));
  // play, pause, pick a scene, run to the end
  await np.bringToFront();
  await L.go(np, "/nurse/med-surg-night-rn");
  const at = async () => Number((await video.innerText()).match(/Scene (\d) of 6/)?.[1]);
  const play = video.locator(".ct-row button");
  L.check((await at()) === 1, "it starts at scene 1", `${await at()}`);
  await play.click(); await np.clock.fastForward(6100); await sleep(100);
  L.check((await at()) === 2, "Play goes on to the next scene", `${await at()}`);
  await play.click(); await np.clock.fastForward(20000); await sleep(100);
  L.check((await at()) === 2 && (await play.innerText()) === "Play", "Pause stays on the scene", `${await at()}, "${await play.innerText()}"`);
  await video.locator("ol.ct-scenes button").nth(4).click(); await sleep(100);
  const now = squash(await video.locator(".ct-screen").innerText());
  L.check((await at()) === 5 && /Your break/.test(now) && (await video.locator("ol.ct-scenes button").nth(4).getAttribute("aria-current")) === "true", "picking a scene shows it", now);
  await play.click(); for (let i = 0; i < 3; i++) { await np.clock.fastForward(6100); await sleep(100); }
  L.check((await at()) === 6 && (await play.innerText()) === "Play again", "it stops at the last scene and offers to play again", `${await at()}, "${await play.innerText()}"`);
  await play.click(); await sleep(100);
  L.check((await at()) === 1 && (await play.innerText()) === "Pause", "Play again starts over", `${await at()}`);
  // Reset puts ICU and ED back on
  await rp.bringToFront();
  if (!(await approveReview(L, rp))) return;
  await rp.getByRole("button", { name: "Reset this demo" }).click();
  L.check(await until(async () => JSON.stringify(await states()) === JSON.stringify(start), 3000), "Reset puts ICU and ED back on, without a reload", JSON.stringify(await states()));
  await pagesMatch(start, "after Reset");
});

// L24 Assigned prep guide
await loop("L24", "Assigned prep guide", async (L) => {
  const np = await L.nurse(), rp = await L.rec();
  const GUIDES = { // label in the recruiter's list -> page it opens
    "How we interview for this role": (s) => `/nurse/${s}/prep`, "Your first nursing interview": () => "/nurse/guides/new-grad",
    "Caring for people at the end of life": () => "/nurse/guides/end-of-life", "Joining an interview on Teams": () => "/nurse/toolkit/teams",
  };
  const SAMPLES = { "icu-night-rn": "Caring for people at the end of life", "ed-rn": "Joining an interview on Teams", "med-surg-night-rn": "Your first nursing interview" };
  const card = np.locator("main section").filter({ has: np.getByRole("heading", { name: "Your recruiter sent you a short guide" }) });
  for (const base of [L.T, L.N]) {
    L.B = base;
    for (const r of ROLES) {
      const name = `Uma L24${r.slug.slice(0, 3)}${base === L.N ? "n" : "t"}`;
      await np.bringToFront();
      if (!(await applyAs(L, np, r.slug, name))) continue;
      L.check((await card.count()) === 1 && (await card.getByRole("link").innerText()) === SAMPLES[r.slug] && (await card.getByText("Sample", { exact: true }).count()) === 1, `${r.slug}: a new application starts with a guide marked as a sample`, short(await textOf(card)));
      await rp.bringToFront(); await L.go(rp, "/recruiter/applicants", L.T);
      const cell = applicantRow(rp, name).locator("td").nth(5), pick = cell.locator("select");
      L.check(/Not read yet · sample pick/.test(await cell.innerText()), `${r.slug}: the recruiter sees it's the sample's pick, unread`, squash(await cell.innerText()));
      const opts = (await pick.locator("option").allInnerTexts()).join("|");
      L.check(opts === ["None", ...Object.keys(GUIDES)].join("|"), "the recruiter can pick any guide or None", opts);
      if (r.slug !== "icu-night-rn") continue; // the rest once per copy
      const other = await rowStatus(rp, name);
      for (const [label, path] of Object.entries(GUIDES)) {
        await rp.bringToFront();
        await pick.selectOption({ label }); await sleep(150);
        L.check(new RegExp(`"${label}" sent to Uma`).test(await rp.locator(".ct-toast").innerText()), `${label}: the recruiter sees it was sent`, await rp.locator(".ct-toast").innerText());
        L.check(/Not read yet$/.test(squash(await cell.innerText())), `${label}: no longer the sample's pick`, squash(await cell.innerText()));
        await np.bringToFront(); await L.go(np, "/nurse/status");
        L.check((await card.getByRole("link").innerText()) === label && (await card.getByText("Sample", { exact: true }).count()) === 0 && !(await card.getByRole("checkbox").isChecked()), `${label}: the nurse sees what the recruiter picked, unread and not marked as a sample`, short(await textOf(card)));
        await card.getByRole("link").click();
        const ok = await np.waitForURL((u) => L.B.path(u.href) === path(r.slug), { timeout: 5000 }).then(() => true, () => false);
        await ready(np); await navCheck(L, np);
        L.check(ok && (await np.locator("main li").count()) >= 3 && !/couldn.t find that page/i.test(await mainText(np)), `${label}: opens`, L.at(np.url()));
        await np.goBack(); await ready(np);
      }
      await card.getByLabel("I've read it").check();
      await np.reload(); await ready(np);
      L.check(await card.getByLabel("I've read it").isChecked(), "the nurse's tick stays after a reload", "gone");
      await rp.bringToFront(); await rp.reload(); await ready(rp);
      L.check(/ Read$/.test(squash(await cell.innerText())), "the recruiter sees Read", squash(await cell.innerText()));
      await pick.selectOption(""); await sleep(150);
      L.check(/taken back from Uma/.test(await rp.locator(".ct-toast").innerText()) && !/Read|Not read/.test(await cell.innerText()), "None takes it back", squash(await cell.innerText()));
      await np.bringToFront(); await L.go(np, "/nurse/status");
      L.check((await card.count()) === 0 && (await currentStep(np)) === "Received", "None removes it from the nurse's page", short(await textOf(card)));
      await rp.bringToFront(); await pick.selectOption({ label: "Joining an interview on Teams" }); await sleep(150);
      await np.bringToFront(); await L.go(np, "/nurse/status");
      L.check((await card.getByRole("link").innerText().catch(() => "")) === "Joining an interview on Teams" && !(await card.getByRole("checkbox").isChecked()), "another guide can be sent after that, unread", short(await textOf(card)));
      L.check((await rowStatus(rp, name)) === other, "sending guides doesn't change the status", await rowStatus(rp, name));
    }
  }
  L.B = L.T;
  // the sample applicants start with none, and a decided application takes none
  await rp.bringToFront(); await L.go(rp, "/recruiter/applicants");
  for (const n of SAMPLE_NAMES) L.check((await applicantRow(rp, n).locator("select").inputValue()) === "", `${n} starts with None`, await applicantRow(rp, n).locator("select").inputValue());
  const done = applicantRow(rp, "Ana Torres");
  await done.getByRole("button", { name: "Hired", exact: true }).click(); await waitRowStatus(rp, "Ana Torres", "Hired");
  L.check(await done.locator("select").isDisabled(), "no guide for someone already hired", "can still be sent");
});

// L25 Samples
await loop("L25", "Samples", async (L) => {
  const p = await L.nurse();
  await L.both(async () => {
    await p.goto(L.B.url("/nurse")); await p.evaluate(() => localStorage.clear());
    await L.go(p, "/nurse/status");
    L.check((await h1(p)) === "No application yet", "the status page is empty at first", await h1(p));
    await p.getByRole("link", { name: "See a sample application" }).click();
    await p.waitForURL((u) => L.B.path(u.href) === "/nurse/sample"); await ready(p); await navCheck(L, p);
    const t = await mainText(p);
    L.check(/Sample application/.test(t) && /made-up nurse, Jamie Rivera/i.test(t), "marked as a sample with a made-up nurse", short(t));
    L.check((await currentStep(p)) === "Interview" && /invited to interview/i.test(await statusCallout(p)), "filled in, at the interview step", await currentStep(p));
    await p.getByLabel("I've read it").check();
    const guide = p.locator("main section").filter({ hasText: "sent you a short guide" });
    await guide.getByRole("link").click(); await p.waitForURL(/\/nurse\/guides\/end-of-life$/); await ready(p); await navCheck(L, p);
    L.check(/Sample guide/.test(await mainText(p)), "its guide opens, marked as a sample", short(await mainText(p)));
    // the way back mustn't promise an application the visitor doesn't have
    const back = p.locator("main .ct-headblock a").first(), says = squash(await back.innerText());
    await back.click(); await p.waitForURL((u) => !/guides/.test(u.href)); await ready(p);
    L.check((await h1(p)) !== "No application yet", "the guide's way back leads somewhere filled in", `"${says}" opens "${await h1(p)}"`);
    await L.go(p, "/nurse/sample");
    await p.getByRole("link", { name: "Open your prep guide" }).click(); await p.waitForURL(/icu-night-rn\/prep$/); await ready(p); await navCheck(L, p);
    L.check((await h1(p)) === "Get ready for your interview" && (await p.getByRole("link", { name: "Back to the role" }).count()) === 1, "its prep opens, with a way back", await h1(p));
    await L.go(p, "/nurse");
    await p.getByRole("link", { name: /with a sample application/ }).click(); await p.waitForURL(/sample$/); await ready(p);
    // nothing left behind
    for (const path of ["/nurse", "/nurse/icu-night-rn", "/nurse/sample"]) {
      await L.go(p, path);
      L.check((await p.locator("header, footer").getByRole("link", { name: /Your application/ }).count()) === 0, `${path}: no "Your application" link from the sample`, "there is one");
    }
    const k = (await kept(p)).local;
    L.check(!/Jamie|"sample":true/.test(JSON.stringify(k)), "nothing of the sample is stored", short(JSON.stringify(k)));
    await L.go(p, "/nurse/status");
    L.check((await h1(p)) === "No application yet", "the status page is still empty", await h1(p));
    const rp = await L.rec();
    await L.go(rp, "/recruiter/applicants", L.T);
    L.check((await rp.locator("tbody tr").count()) === SAMPLE_NAMES.length && !/Jamie/.test(await mainText(rp)), "no recruiter row from the sample", `${await rp.locator("tbody tr").count()} rows`);
    await rp.close();
  });
});

// The new screens on a phone and to a screen reader: nothing wider than the screen, nothing cut off or on top of
// something else, headings that don't skip a level, and links that say where they go.
async function fitsPhone(L, page, what) {
  for (const width of [390, 360]) {
    await page.setViewportSize({ width, height: 844 }); await sleep(60);
    const r = await page.evaluate(() => {
      const main = document.querySelector("main"), out = [];
      if (document.documentElement.scrollWidth > document.documentElement.clientWidth + 1) out.push(`the page is ${document.documentElement.scrollWidth} px wide`);
      for (const e of main.querySelectorAll("*")) {
        if (!e.checkVisibility() || e.closest(".ct-sr, svg")) continue;
        const b = e.getBoundingClientRect();
        if (b.width && (b.left < -1 || b.right > innerWidth + 1)) out.push(`${e.tagName.toLowerCase()} "${e.textContent.trim().slice(0, 30)}" runs off the side`);
        if (e.scrollWidth > e.clientWidth + 1 && e.clientWidth > 0 && getComputedStyle(e).display !== "inline") out.push(`${e.tagName.toLowerCase()} "${e.textContent.trim().slice(0, 30)}" is wider than its box`);
      }
      const hs = [...main.querySelectorAll("h1, h2, h3, h4")].filter((e) => e.checkVisibility()).map((e) => Number(e.tagName[1]));
      hs.forEach((n, i) => { if (i && n > hs[i - 1] + 1) out.push(`a heading skips from h${hs[i - 1]} to h${n}`); });
      for (const a of main.querySelectorAll("a[href]")) if (!a.textContent.trim() && !a.getAttribute("aria-label")) out.push("a link with no words");
      return [...new Set(out)];
    });
    L.check(!r.length, `${what} fits ${width} px and reads in order`, r.slice(0, 4).join("; "));
  }
  await page.setViewportSize(NURSE_VP);
}

// L26 Other jobs nurses do here
await loop("L26", "Other jobs nurses do here", async (L) => {
  const p = await L.nurse();
  await L.both(async () => {
    await p.goto(L.B.url("/nurse")); await p.evaluate(() => localStorage.clear());
    await L.go(p, "/nurse");
    const to = async (path) => { const ok = await p.waitForURL((u) => L.B.path(u.href) === path, { timeout: 5000 }).then(() => true, () => false); await ready(p); await navCheck(L, p); return L.check(ok, `opens ${path}`, `at ${L.at(p.url())}`); };
    // none of these can be applied to: no way into an application, and it says so
    const noApply = async (what) => {
      const ways = await p.locator("main").locator("a, button").evaluateAll((es) => es.filter((e) => /\/apply\b/.test(e.getAttribute("href") ?? "") || /\bapply\b|check if you fit/i.test(e.textContent)).map((e) => e.textContent.trim()));
      L.check(!ways.length, `${what} doesn't offer to apply`, ways.join(", "));
      L.check(/can.t apply to (it|them) yet/.test(await mainText(p)), `${what} says nobody can apply yet`, short(await mainText(p)));
      const ld = await p.locator('script[type="application/ld+json"]').count();
      L.check(!ld, `${what} isn't published as a job posting`, "it has JobPosting data");
    };
    const chip = (re) => p.locator("main .ct-headblock .ct-chip").filter({ hasText: re });

    await p.getByRole("link", { name: /^Curious about other nursing jobs/ }).click();
    if (!(await to("/nurse/jobs"))) return;
    L.check((await h1(p)) === "Other jobs nurses do here", "the list's heading", await h1(p));
    L.check((await chip(/^Sample jobs$/).count()) === 1, "the list is marked as samples", "no chip");
    await noApply("the list");
    await fitsPhone(L, p, "the list");
    const items = p.locator("main ul.ct-list a.ct-role-link");
    const links = await items.evaluateAll((as) => as.map((a) => [a.href, a.querySelector(".ct-role-title")?.textContent, a.textContent]));
    L.check(links.map(([h]) => L.B.path(h)).join() === JOBS.map((j) => `/nurse/jobs/${j}`).join(), "the list has the 6 jobs", links.map(([h]) => L.B.path(h)).join(", "));
    const listed = Number((await mainText(p)).match(/typical day in (\d+) other jobs/)?.[1]);
    L.check(listed === links.length, "and says how many there are", `${listed}`);

    const days = new Set();
    for (const id of JOBS) {
      const job = JOB_FACTS[id];
      const [, title, text] = links.find(([h]) => L.B.path(h) === `/nurse/jobs/${id}`) ?? [];
      L.check(title === job.title && job.schedule.test(text), `${id}: the list gives its title and schedule`, short(text));
      await p.getByRole("link", { name: new RegExp("^" + job.title) }).click();
      if (!(await to(`/nurse/jobs/${id}`))) { await L.go(p, "/nurse/jobs"); continue; }
      L.check((await h1(p)) === job.title, `${id}: heading`, await h1(p));
      L.check((await chip(/^Sample job$/).count()) === 1, `${id}: marked as a sample`, "no chip");
      L.check(job.schedule.test(squash(await p.locator("main .ct-lead").innerText())), `${id}: the same schedule as on the list`, squash(await p.locator("main .ct-lead").innerText()));
      const day = await section(p, "A typical day").locator("dl > div").evaluateAll((ds) => ds.map((d) => [...d.children].map((x) => x.tagName + ":" + x.textContent.trim())));
      L.check(day.length === 4 && day.every((d) => d.length === 2 && /^DT:.+/.test(d[0]) && /^DD:.{15,}/.test(d[1])), `${id}: a typical day of 4 parts, each with a time`, JSON.stringify(day));
      const times = day.map((d) => d[0].match(/(\d+) (AM|PM)/)).filter(Boolean).map((m) => (Number(m[1]) % 12) + (m[2] === "PM" ? 12 : 0));
      L.check(times.every((t, i) => !i || t > times[i - 1]), `${id}: the day runs in order`, day.map((d) => d[0]).join(", "));
      days.add(JSON.stringify(day));
      const feel = await section(p, "How it feels next to bedside").locator(".ct-card > div").evaluateAll((ds) => ds.map((d) => [d.querySelector("h3")?.textContent.trim(), d.querySelector("p")?.textContent.trim() ?? ""]));
      L.check(feel.map(([h]) => h).join() === "Pace,How you think,Time with people" && feel.every(([, t]) => t.length > 20), `${id}: how it feels: pace, how you think, time with people`, JSON.stringify(feel));
      const odd = (await section(p, "What people don't expect").locator("li").allInnerTexts()).map(squash);
      L.check(odd.length >= 2 && odd.every((t) => t.length > 15), `${id}: what people don't expect`, odd.join(" / ") || "nothing");
      const uses = (await section(p, "Skills it uses").locator("ul.ct-skilllist li").allInnerTexts()).map(squash);
      L.check(uses.join("|") === job.skills.join("|"), `${id}: the skills it uses`, uses.join(", "));
      await noApply(id);
      await fitsPhone(L, p, id);
      // its first skill guide, and from the guide back to this job
      const guide = section(p, "Skills it uses").locator("ul.ct-skilllist a").first();
      if (L.check((await guide.count()) === 1, `${id}: links to a skill guide`, "none")) {
        const path = L.B.path(await guide.evaluate((a) => a.href));
        await guide.click(); await to(path);
        L.check((await p.getByRole("heading", { name: "Three things to do" }).count()) === 1, `${id}: ${path} is a guide`, await h1(p));
        const back = section(p, "Where it helps").getByRole("link", { name: job.title, exact: true });
        if (L.check((await back.count()) === 1, `${id}: ${path} links back to the job`, squash(await textOf(section(p, "Where it helps"))))) { await back.click(); await to(`/nurse/jobs/${id}`); }
        else await L.go(p, `/nurse/jobs/${id}`);
      }
      await p.getByRole("link", { name: "← Other jobs nurses do here" }).click();
      if (!(await to("/nurse/jobs"))) await L.go(p, "/nurse/jobs");
    }
    L.check(days.size === JOBS.length, "every job has a day of its own", `${days.size} different days`);

    // from the list to the skills steps, and from the results to a job and to the whole list
    await p.getByRole("link", { name: "Start from your skills" }).click();
    if (!(await to("/nurse/match"))) return;
    await p.getByLabel("ICU", { exact: true }).check(); await p.getByLabel("3 to 5 years").check();
    await button(p, "Next").click(); await sleep(100); await button(p, "Next").click(); await sleep(100);
    await p.getByLabel("Leave the bedside").check(); await button(p, "Show my roles").click(); await sleep(200);
    const others = section(p, /^Other jobs/);
    await fitsPhone(L, p, "the results with other jobs");
    const card = others.locator("li.ct-card").first(), first = squash(await card.getByRole("heading", { level: 3 }).first().innerText());
    const id = JOBS.find((j) => JOB_FACTS[j].title === first);
    await card.getByRole("link", { name: /^See a typical day/ }).click();
    await to(`/nurse/jobs/${id}`);
    L.check((await h1(p)) === first, `"See a typical day" opens ${first}`, await h1(p));
    await p.getByRole("link", { name: "See how your skills match" }).click(); await to("/nurse/match");
    L.check((await h1(p)) === "Roles that use your skills", "and from the job, back to the nurse's own results", await h1(p));
    await p.getByRole("link", { name: "See all 6 jobs" }).click(); await to("/nurse/jobs");
    await p.getByRole("link", { name: "← Open roles" }).click(); await to("/nurse");
    // an unknown job
    await notFoundCheck(L, p, L.B, "/nurse/jobs/nope");
  });
});

// L27 Your time and your manager
await loop("L27", "Your time and your manager", async (L) => {
  const np = await L.nurse(), rp = await L.rec();
  // everything a role page says about the nurse's time and manager
  const read = async (base, slug) => {
    await L.go(np, `/nurse/${slug}`, base);
    const lead = section(np, "Who you'd report to");
    return { time: await timeFacts(np), lead: (await lead.locator("p").allInnerTexts()).map(squash), team: (await lead.getByRole("heading", { name: "How the team works", exact: true }).count()) === 1, words: squash(await textOf(lead)) };
  };
  const all = async () => { const o = {}; for (const base of [L.T, L.N]) for (const r of ROLES) o[`${base === L.N ? "nurse site " : ""}${r.slug}`] = await read(base, r.slug); return o; };
  const before = await all();
  for (const [page, f] of Object.entries(before)) {
    L.check(Object.keys(f.time).join() === TIME.join() && Object.values(f.time).every((t) => t?.length > 10), `${page}: start time, time off, holidays, floating, on call and travel`, JSON.stringify(f.time));
    L.check(f.lead.length === 2 && f.team && /manager/i.test(f.lead[0]) && /You'd meet/.test(f.lead[0]) && f.lead[1].length > 30, `${page}: who you'd report to, when you'd meet, and how the team works`, f.words);
    const name = f.words.match(/\b(Mr|Ms|Mrs|Dr)\b\.?|\b[A-Z][a-z]+ [A-Z][a-z]+\b/)?.[0]; // two capitalized words in a row, as in a person's name
    L.check(!name, `${page}: no manager's name`, `"${name}"`);
  }
  for (const r of ROLES) {
    L.check(JSON.stringify(before[r.slug]) === JSON.stringify(before[`nurse site ${r.slug}`]), `${r.slug}: the same in both copies`, "they differ");
    // the start time agrees with the shift at the top of the same page
    await L.go(np, `/nurse/${r.slug}`, L.T);
    const shift = squash(await np.locator('[aria-label="Role at a glance"] > div').first().innerText()), from = shift.match(/(\d+ [AP]M) to/)?.[1];
    if (from) L.check(before[r.slug].time["Start time"].startsWith(from), `${r.slug}: the start time agrees with the shift (${from})`, before[r.slug].time["Start time"]);
    await fitsPhone(L, np, r.slug);
    // on call is in the commitment form
    await L.go(np, `/nurse/${r.slug}/apply`, L.T);
    await answerFit(np);
    L.check(squash(await textOf(termCard(np, "On call and travel").locator("p"))) === before[r.slug].time["On call and travel"], `${r.slug}: on call is in the commitment form, as on the page`, await textOf(termCard(np, "On call and travel")));
  }

  // the draft: the same facts, with the two open ones to confirm
  const ICU = "icu-night-rn", site = [ICU, `nurse site ${ICU}`];
  const draft = async () => Object.fromEntries(await rp.locator("article.ct-draft section").evaluateAll((ss) => ss.map((s) => [s.querySelector("h2")?.textContent.trim(), [...s.querySelectorAll("p")].map((x) => x.textContent.trim()).join(" ")])));
  const sameFacts = async (when) => {
    const d = await draft();
    for (const label of ["Start time", "Time off", "On call and travel"]) L.check(d[label] === before[ICU].time[label], `${when}: the draft's ${label} is the page's`, d[label] ?? "missing");
    L.check(d["Who you'd report to"] === before[ICU].lead[0] && d["How the team works"] === before[ICU].lead[1], `${when}: the draft's manager and team are the page's`, `${d["Who you'd report to"]} / ${d["How the team works"]}`);
    return d;
  };
  await L.go(rp, "/recruiter/review", L.T);
  let d = await sameFacts("at first");
  L.check(d.Holidays === "To confirm" && d.Floating === "To confirm", "holidays and floating are to confirm at first", `${d.Holidays} / ${d.Floating}`);
  const item = (label) => rp.locator("ul.ct-confirm > li").filter({ has: rp.getByLabel(label) });
  const HOLIDAYS = "Three holidays a year, never two in a row.";
  await item("Holiday rotation").locator("input").fill(HOLIDAYS);
  L.check((await draft()).Holidays === "To confirm", "still to confirm while the recruiter types", (await draft()).Holidays);
  await item("Holiday rotation").getByRole("button", { name: "Confirm", exact: true }).click();
  await item("Floating to other units").getByRole("button", { name: "Not offered", exact: true }).click(); await sleep(100);
  d = await sameFacts("once confirmed");
  L.check(d.Holidays === HOLIDAYS && d.Floating === "Not offered", "the draft shows what was confirmed", `${d.Holidays} / ${d.Floating}`);
  // nothing reaches the nurse's page before the approval
  for (const base of [L.T, L.N]) L.check(JSON.stringify(await read(base, ICU)) === JSON.stringify(before[ICU]), `${L.at(np.url())} doesn't change before the approval`, JSON.stringify((await read(base, ICU)).time));
  const payOf = async (p) => squash(await p.locator('section[aria-label="Pay"]').innerText());
  const payBefore = {};
  for (const base of [L.T, L.N]) { await L.go(np, `/nurse/${ICU}`, base); payBefore[L.at(np.url())] = await payOf(np); }
  L.check(Object.values(payBefore).every((x) => /confirmed at offer/.test(x) && !/\$6 an hour/.test(x)), "the night differential isn't on the page before the approval", JSON.stringify(payBefore));
  await item("Night shift differential").locator("input").fill("$6 an hour");
  await item("Night shift differential").getByRole("button", { name: "Confirm", exact: true }).click();
  await item("Sign-on bonus").locator("input").fill("none"); // typed, not pressed: reads the same as "Not offered"
  await item("Sign-on bonus").getByRole("button", { name: "Confirm", exact: true }).click();
  await rp.getByRole("button", { name: /^Approve/ }).click();
  if (!L.check(await until(async () => /final OK/i.test(await h1(rp)), 4000), "approved", await h1(rp))) return;
  for (const base of [L.T, L.N]) {
    await L.go(np, `/nurse/${ICU}`, base);
    const paid = await payOf(np);
    L.check(/Night differential: \$6 an hour\. No sign-on bonus\./.test(paid) && !/confirmed at offer/.test(paid), `${L.at(np.url())}: the confirmed differential and no bonus`, paid);
    await L.go(np, "/nurse/ed-rn", base);
    L.check(/confirmed at offer/.test(await payOf(np)), `${L.at(np.url())}: another role's pay doesn't change`, await payOf(np));
  }

  // the nurse's side, through the preview and on both copies
  await rp.getByRole("link", { name: "Preview as a nurse" }).click();
  await rp.waitForURL((u) => L.T.path(u.href) === `/nurse/${ICU}`, { timeout: 5000 }).catch(() => {}); await ready(rp);
  const seen = await timeFacts(rp);
  L.check(seen.Holidays === HOLIDAYS, "the preview shows the recruiter's holidays answer", seen.Holidays);
  const after = await all();
  for (const [page, f] of Object.entries(after)) {
    if (!site.includes(page)) { L.check(JSON.stringify(f) === JSON.stringify(before[page]), `${page} doesn't change`, JSON.stringify(f.time)); continue; }
    L.check(f.time.Holidays === HOLIDAYS, `${page}: the recruiter's holidays answer`, f.time.Holidays);
    L.check(/^None\b|don.t float|no floating/i.test(f.time.Floating) && !/step-down/i.test(f.time.Floating), `${page}: no floating`, f.time.Floating);
    L.check(["Start time", "Time off", "On call and travel"].every((x) => f.time[x] === before[page].time[x]) && f.words === before[page].words, `${page}: the rest stays`, JSON.stringify(f));
  }
  // and nothing the nurse reads next says otherwise
  for (const base of [L.T, L.N]) {
    await L.go(np, `/nurse/${ICU}/prep`, base);
    const ask = (await section(np, "Questions to ask them").locator("li").allInnerTexts()).map(squash).filter((x) => /float/i.test(x));
    L.check(!ask.length, `${L.at(np.url())}: no question about floating once the hospital says there is none`, ask.join(" / "));
  }
  // Reset
  await L.go(rp, "/recruiter/review", L.T);
  await rp.getByRole("button", { name: "Reset this demo" }).click();
  L.check(await until(async () => (await draft()).Holidays === "To confirm" && (await draft()).Floating === "To confirm", 3000), "Reset leaves both to confirm again", JSON.stringify(await draft().catch(() => null)));
  L.check(JSON.stringify(await all()) === JSON.stringify(before), "Reset brings the samples back on every role page", "a page still differs");
});


// =====================================================================
// X1 every link on every page resolves (crawl from /, with an application sent so the status links show)
await loop("X1", "All links resolve", async (L) => {
  const np = await L.nurse();
  await applyAs(L, np, "ed-rn", "Lee X1links");
  L.nav.clear(); // navigation is L13's job
  const seen = new Set(), queue = ["/"], bad = [];
  while (queue.length) {
    const path = queue.shift();
    if (seen.has(path)) continue;
    seen.add(path);
    const vp = path.startsWith("/recruiter") || path === "/v1" ? REC_VP : NURSE_VP;
    await np.setViewportSize(vp);
    await np.goto(L.B.url(path)); await ready(np);
    const hrefs = await np.$$eval("a[href]", (as) => as.map((a) => a.getAttribute("href") + "\u0000" + a.href));
    for (const pair of hrefs) {
      const [raw, abs] = pair.split("\u0000");
      if (raw.startsWith("#")) continue;
      const x = new URL(abs);
      if (x.origin !== L.B.origin) continue;
      if (L.B.bp && x.pathname.startsWith(L.B.bp + L.B.bp)) { bad.push(`${path}: "${raw}" doubles the base path`); continue; }
      const p = L.B.path(abs);
      if (path === "/recruiter/links" && p === null && where(L, abs)?.site === "nurse") { // the tracked links; L15 crawls the nurse site itself
        const r = await fetch(abs, { redirect: "manual" });
        if (r.status !== 200) bad.push(`${path}: "${raw}" -> HTTP ${r.status}`);
        continue;
      }
      if (p === null) { bad.push(`${path}: "${raw}" is outside the base path`); continue; }
      const r = await fetch(L.B.url(p) + x.search, { redirect: "manual" });
      if (r.status !== 200) bad.push(`${path}: "${raw}" -> HTTP ${r.status}`);
      else if (!seen.has(p)) queue.push(p);
    }
  }
  L.check(!bad.length, "every link answers 200 under the base path", [...new Set(bad)].join("; "));
  L.check(seen.size >= ALL_PAGES.length, "crawl reaches every page", `${seen.size} pages: ${[...seen].join(", ")}`);
  for (const p of ALL_PAGES) L.check(seen.has(p), `${p} reachable by links from /`, "not linked from anywhere");
});

// X2 the not-found page
await loop("X2", "Not-found page", async (L) => {
  const p = await L.nurse();
  for (const base of [L.T, L.N]) for (const path of ["/nope", "/nurse/nope", "/recruiter/nope"]) await notFoundCheck(L, p, base, path);
});

// X3 layout at 390 px, and each page at 360 px: nothing wider than the screen (beyond the spec: INFO)
await loop("X3", "No sideways scroll at 390px and 360px", async (L) => {
  const p = await L.nurse();
  await applyAs(L, p, "icu-night-rn", "Morgan X2layout");
  L.nav.clear();
  for (const url of [...ALL_PAGES.map((x) => L.T.url(x)), ...NURSE_SITE_PAGES.map((x) => L.N.url(x))]) {
    const path = L.at(url);
    await p.goto(url); await ready(p);
    const w = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    L.check(w.sw <= w.cw + 1, `${path} fits 390px`, `page is ${w.sw}px wide`);
    await p.setViewportSize({ width: 360, height: 800 }); await sleep(60);
    const n = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    L.check(n.sw <= n.cw + 1, `${path} fits 360px`, `page is ${n.sw}px wide`);
    await p.setViewportSize(NURSE_VP);
  }
  // and in every state a person can reach
  await tour(L, NURSE_VP, async (q, label) => {
    const w = await q.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    L.check(w.sw <= w.cw + 1, `${label} fits 390px`, `page is ${w.sw}px wide`);
  });
}, { info: true });

// X4 attribution should not stick to a later visit that came without a tracked link (beyond the spec: INFO)
await loop("X4", "Tracked source doesn't stick", async (L) => {
  const p = await L.nurse();
  await L.go(p, "/nurse/icu-night-rn?src=indeed");
  L.nav.clear();
  await L.go(p, "/nurse/ed-rn/apply"); // a later, untracked visit
  L.nav.clear();
  await answerQuestions(p);
  const v = await p.locator("select").inputValue();
  L.check(v === "Unknown source", "an untracked visit to another role isn't credited to Indeed", `preselected "${v}"`);
}, { info: true });

await browser.close();
const failed = results.filter((r) => !r.ok).length; // INFO checks count as ok
console.log(`\n${results.length - failed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
