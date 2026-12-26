// Feature-loop tests for the role-page prototype (docs/feature-loops.md, L1-L17),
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
const NURSE_PAGES = ["/nurse", ...ROLES.flatMap((r) => [`/nurse/${r.slug}`, `/nurse/${r.slug}/apply`]), "/nurse/status"];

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
  }
}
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
  L.page = async (vp) => { const p = await ctx.newPage(); await p.setViewportSize(vp); attach(p); return p; };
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

// Answers the fit questions; choose(questionText) returns "Yes" or "No". Returns true on the details step.
async function answerQuestions(page, choose = () => "Yes") {
  for (let i = 0; i < 10; i++) {
    const q = await h1(page);
    if (q === "Your details") return true;
    await page.getByRole("button", { name: choose(q), exact: true }).click();
    const moved = await until(async () => (await h1(page)) !== q, 3000);
    if (!moved) return false;
  }
  return false;
}

async function fillDetails(page, { name, email = "loop.tester@example.com", license = "IN-RN-12345", resume = true, terms = true, source } = {}) {
  if (name !== undefined) await page.getByLabel("Full name").fill(name);
  if (email !== undefined) await page.getByLabel("Email", { exact: true }).fill(email);
  if (license !== undefined) await page.getByLabel("RN license number").fill(license);
  if (resume) await page.locator('input[type="file"]').setInputFiles({ name: "resume.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4 loop test") });
  if (source) await page.locator("select").selectOption({ label: source });
  if (terms) await page.getByLabel(/I agree to the candidate terms/).check();
}

// Full apply from the role page. Returns true when /nurse/status is reached.
async function applyAs(L, page, slug, name, { choose, source } = {}) {
  await L.go(page, `/nurse/${slug}`);
  await page.getByRole("link", { name: /Check if you fit/ }).click();
  await page.waitForURL((u) => L.B.path(u.href) === `/nurse/${slug}/apply`, { timeout: 5000 });
  await ready(page);
  await navCheck(L, page);
  if (!L.check(await answerQuestions(page, choose), `${slug}: reach "Your details" after answering`, `stuck on "${await h1(page)}"`)) return false;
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
  L.check(L.B.path(p.url()) === "/nurse" && (await p.locator("main a.ct-role-link").count()) >= 3, "hospital name opens /nurse with the 3 roles", `at ${L.B.path(p.url())}`);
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
      L.check((await p.locator("main a.ct-role-link, main li a").count()) >= 3, "back on /nurse with all 3 roles", `at ${L.B.path(p.url())}`);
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
  L.check(L.N.path(np.url()) === "/nurse" && (await np.locator("main a.ct-role-link").count()) === ROLES.length, "the not-found page's button opens the list of roles", `at ${L.at(np.url())}`);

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

// Every screen worth looking at in both copies, in the states a person can reach: calls look(page, label) on each.
async function tour(L, vp, look) {
  const p = await L.page(vp);
  const see = async (base, path, state = "") => { await p.goto(base.url(path)); await ready(p); await look(p, L.at(base.url(path)) + state); };
  for (const base of [L.N, L.T]) {
    const label = (path, state) => L.at(base.url(path)) + ` (${state})`;
    await p.goto(base.url("/")); await p.evaluate(() => localStorage.clear());
    for (const path of base === L.N ? NURSE_SITE_PAGES : ["/", ...NURSE_PAGES]) await see(base, path);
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
  const r = await L.rec();
  await r.goto(L.T.url("/recruiter")); await ready(r);
  for (const tab of ["Role pages", "Applicants", "Job board links", "Dashboard"]) {
    await r.getByRole("navigation").getByRole("link", { name: tab, exact: true }).click(); await ready(r);
    if (await shownNow(r)) add('"Skip to content" pops up without Tab', `after tapping ${tab}`);
  }
  reportOnce(L, m);
});

// L17 Brand (design.md sections 2, 3.1, 3.2 and 3.3)
// Colors as in the table in section 3.1, the proposed status colors included.
const PALETTE = {
  "#364AE2": "primary", "#2563EB": "primary-hover", "#00B4A6": "teal", "#008075": "teal-deep", "#7C3AED": "violet", "#5B4BDB": "indigo",
  "#DEF7F5": "teal-pale", "#0E1225": "ink", "#566376": "slate", "#F4F6FA": "bg", "#DEE2ED": "border", "#FFFFFF": "surface",
  "#B42318": "danger", "#FEF3F2": "danger-bg", "#8A5A00": "warning", "#FFF4E0": "warning-bg", "#027A48": "success", "#ECFDF3": "success-bg",
};
// Runs in the page. Left out: the browser's own checkbox and the file input's "Choose file" button.
function inspectBrand({ palette, desktop }) {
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
  const contrast = (c, e, what) => {
    const bg = backdrop(e), fg = over(parse(c), bg), a = lum(fg), b = lum(bg);
    const k = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    if (k < 4.5) bad(`${what} of ${name(e)} has contrast ${k.toFixed(2)}:1 (${hex(fg)} on ${hex(bg)})`);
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
    if (text) {
      inPalette(cs.color, "text", e);
      contrast(cs.color, e, "text");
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
await loop("L17", "Brand", async (L) => {
  const { m, add } = collector();
  let labels = 0, screens = 0;
  const icons = new Set();
  for (const vp of [NURSE_VP, REC_VP]) {
    const look = async (p, label) => {
      const place = `${label} at ${vp.width} px`;
      const r = await p.evaluate(inspectBrand, { palette: Object.keys(PALETTE), desktop: vp.width >= 1024 });
      for (const x of r.out) add(x, place);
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
  L.check(labels > 0 && screens >= 60, "looked at labels and every screen", `${labels} labels on ${screens} screens`); // guards against a silent no-op
  reportOnce(L, m);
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
  L.check(seen.size >= 14, "crawl reaches every page", `${seen.size} pages: ${[...seen].join(", ")}`);
  for (const p of ALL_PAGES) L.check(seen.has(p), `${p} reachable by links from /`, "not linked from anywhere");
});

// X2 the not-found page
await loop("X2", "Not-found page", async (L) => {
  const p = await L.nurse();
  for (const base of [L.T, L.N]) for (const path of ["/nope", "/nurse/nope", "/recruiter/nope"]) await notFoundCheck(L, p, base, path);
});

// X3 layout at 390 px: nothing wider than the screen (beyond the spec: INFO)
await loop("X3", "No sideways scroll at 390px", async (L) => {
  const p = await L.nurse();
  await applyAs(L, p, "icu-night-rn", "Morgan X2layout");
  L.nav.clear();
  for (const url of [...ALL_PAGES.map((x) => L.T.url(x)), ...NURSE_SITE_PAGES.map((x) => L.N.url(x))]) {
    const path = L.at(url);
    await p.goto(url); await ready(p);
    const w = await p.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
    L.check(w.sw <= w.cw + 1, `${path} fits 390px`, `page is ${w.sw}px wide`);
  }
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
