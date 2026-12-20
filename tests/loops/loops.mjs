// Feature-loop tests for the role-page prototype (docs/feature-loops.md, L1-L14),
// plus link and not-found checks. Runs in a headless browser against a static build.
//
//   BASE_URL          build made with NEXT_PUBLIC_PROTO_DB=local   (default http://localhost:4310/caretalent-prototype/)
//   OFFLINE_BASE_URL  build made with NEXT_PUBLIC_PROTO_DB=offline (default http://localhost:4311/caretalent-prototype/), for L14
//   CT_CHROME_PATH    Chrome/Chromium to use; if unset, @sparticuz/chromium's executablePath()
//   CT_PW_DIR         folder whose node_modules has playwright-core (and @sparticuz/chromium); default: this project, then /home/user/pw
//   LOOPS             optional comma list to run only some, e.g. LOOPS=L6,L7,X1
//
// One browser context per loop, so the nurse and recruiter pages share localStorage
// (in local mode they talk through it). Nurse pages use 390x844, recruiter pages 1280x800.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { join } from "node:path";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:4310/caretalent-prototype/";
const OFFLINE_BASE_URL = process.env.OFFLINE_BASE_URL ?? "http://localhost:4311/caretalent-prototype/";
const ONLY = process.env.LOOPS ? process.env.LOOPS.split(",").map((s) => s.trim().toUpperCase()) : null;
const NURSE_VP = { width: 390, height: 844 };
const REC_VP = { width: 1280, height: 800 };

const ROLES = [
  { slug: "icu-night-rn", title: "ICU Night RN" },
  { slug: "ed-rn", title: "Emergency Department RN" },
  { slug: "med-surg-night-rn", title: "Med-Surg Night RN" },
];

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

async function loop(id, title, fn, { baseUrl = BASE_URL, info = false } = {}) {
  if (ONLY && !ONLY.includes(id)) return;
  const B = makeBase(baseUrl);
  const ctx = await browser.newContext({ viewport: NURSE_VP });
  const L = { B, ctx, fails: [], nav: new Map(), errors: [], external: new Set() };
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
    page.on("pageerror", (e) => L.errors.push(`page error on ${B.path(page.url())}: ${short(e.message, 160)}`));
    page.on("console", (m) => {
      if (m.type() !== "error") return;
      // a page we opened on purpose at an unknown address logs its own 404; that status is checked directly
      if (m.location()?.url === page.url() && /404/.test(m.text())) return;
      // a failed Supabase call on /v1 (network error, or the realtime socket) is expected here
      const locHost = (() => { try { return new URL(m.location()?.url ?? "").hostname; } catch { return ""; } })();
      if (L.onV1(page.url()) && (L.isSupabase(locHost) || (/supabase\.co/.test(m.text()) && /WebSocket|ERR_|Failed to fetch|failed/i.test(m.text())))) return;
      const at = m.location()?.url ? ` [${new URL(m.location().url).pathname}]` : "";
      L.errors.push(`console error on ${B.path(page.url())}: ${short(m.text(), 120)}${at}`);
    });
    page.on("response", (r) => {
      const u = new URL(r.url());
      if (u.origin === B.origin && r.status() >= 400 && r.request().resourceType() !== "document") L.errors.push(`HTTP ${r.status()} for ${u.pathname} (on ${B.path(page.url())})`);
    });
  };
  L.page = async (vp) => { const p = await ctx.newPage(); await p.setViewportSize(vp); attach(p); return p; };
  L.nurse = () => L.page(NURSE_VP);
  L.rec = () => L.page(REC_VP);
  L.check = (ok, expected, saw) => { if (!ok) L.fails.push(`${expected} / ${typeof saw === "function" ? saw() : saw}`); return !!ok; };
  L.go = async (page, p) => { const r = await page.goto(B.url(p)); await ready(page); await navCheck(L, page); return r; };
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

// Every page needs a way home (a link to /) and a link to the other side (nurse <-> recruiter).
async function navCheck(L, page) {
  const path = L.B.path(page.url());
  if (path === null) return;
  const hrefs = await page.$$eval("a[href]", (as) => as.map((a) => a.href)).catch(() => []);
  const paths = hrefs.map((h) => L.B.path(h)).filter((p) => p !== null);
  const side = path === "/" ? "home" : path.startsWith("/nurse") ? "nurse" : path.startsWith("/recruiter") ? "recruiter" : "other";
  const home = paths.includes("/");
  const toNurse = paths.some((p) => p.startsWith("/nurse"));
  const toRec = paths.some((p) => p.startsWith("/recruiter"));
  const miss = [];
  if (side !== "home" && !home) miss.push("has no link to /");
  if (side === "nurse" && !toRec) miss.push("has no link to the recruiter side");
  if (side === "recruiter" && !toNurse) miss.push("has no link to the nurse side");
  if (side === "home" && !(toNurse && toRec)) miss.push("doesn't link to both sides");
  if (side === "other" && !toNurse && !toRec) miss.push("has no link to either side");
  if (miss.length) L.nav.set(path, miss.join(" and "));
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

// L2 Apply, happy path (each role)
await loop("L2", "Apply, happy path", async (L) => {
  const p = await L.nurse();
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

// L3 License stop
await loop("L3", "License stop", async (L) => {
  const p = await L.nurse();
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
  L.check((href.match(new RegExp(L.B.bp.replace(/\//g, "\\/"), "g")) || []).length <= 1, "link has the base path once", href);
  const shown = squash(await open.locator("xpath=..").locator("code").innerText());
  L.check(shown.startsWith(L.B.origin + L.B.bp + "/nurse/icu-night-rn"), "shown link matches the site", shown);
  const np = await L.nurse();
  await np.goto(new URL(href, L.B.origin).href); await ready(np); await navCheck(L, np);
  L.check(L.B.path(np.url()) === "/nurse/icu-night-rn" && new URL(np.url()).searchParams.get("src") === "linkedin", "link opens the role page with ?src=linkedin", np.url());
  await np.getByRole("link", { name: /Check if you fit/ }).click();
  await np.waitForURL((u) => L.B.path(u.href) === "/nurse/icu-night-rn/apply").catch(() => {});
  await ready(np);
  await answerQuestions(np);
  const note = squash(await np.locator(".ct-field").filter({ has: np.locator("select") }).innerText().catch(() => ""));
  L.check(/Filled in from the LinkedIn link/.test(note), "apply form says the source came from the LinkedIn link", `"${short(note)}"`);
  L.check((await np.locator("select").inputValue()) === "LinkedIn", "source preselected as LinkedIn", await np.locator("select").inputValue());
  await fillDetails(np, { name: "Gray L10link" });
  await np.getByRole("button", { name: "Send application" }).click();
  await np.waitForURL((u) => L.B.path(u.href) === "/nurse/status", { timeout: 6000 }).catch(() => {});
  await rp.bringToFront();
  await L.go(rp, "/recruiter");
  const after = await waitDash(rp, "ICU Night RN", "LinkedIn", (c) => c.applicants === before.applicants + 1);
  L.check(after.applicants === before.applicants + 1, "dashboard counts it under LinkedIn", `LinkedIn applicants ${before.applicants} -> ${after.applicants}`);
  const ap = await L.rec(); await L.go(ap, "/recruiter/applicants");
  const src = squash(await applicantRow(ap, "Gray L10link").locator("td").nth(1).innerText().catch(() => ""));
  L.check(src === "LinkedIn", "applicants list shows source LinkedIn", `"${src}"`);
  // the next application, from the same browser without a tracked link, isn't credited to LinkedIn
  await np.bringToFront();
  await L.go(np, "/nurse/icu-night-rn");
  L.check(!new URL(np.url()).searchParams.get("src"), "second visit has no tracked link", np.url());
  await np.getByRole("link", { name: /Check if you fit/ }).click();
  await np.waitForURL((u) => L.B.path(u.href) === "/nurse/icu-night-rn/apply").catch(() => {});
  await ready(np);
  if (!L.check(await answerQuestions(np), "second application reaches the details step", "stuck")) return;
  const note2 = squash(await np.locator(".ct-field").filter({ has: np.locator("select") }).innerText().catch(() => ""));
  L.check(!/Filled in from the .* link/.test(note2), "second apply form doesn't say it came from a link", `"${short(note2)}"`);
  const pre2 = await np.locator("select").inputValue();
  L.check(pre2 !== "LinkedIn", "second apply form isn't preselected as LinkedIn", `preselected "${pre2}"`);
  await fillDetails(np, { name: "Gray L10nolink" });
  await np.getByRole("button", { name: "Send application" }).click();
  const sent2 = await np.waitForURL((u) => L.B.path(u.href) === "/nurse/status", { timeout: 6000 }).then(() => true, () => false);
  if (!L.check(sent2, "second application sends", `stayed on ${L.B.path(np.url())}`)) return;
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
const ALL_PAGES = ["/", "/nurse", ...ROLES.flatMap((r) => [`/nurse/${r.slug}`, `/nurse/${r.slug}/apply`]), "/nurse/status", "/recruiter", "/recruiter/review", "/recruiter/applicants", "/recruiter/links", "/v1"];
await loop("L13", "Navigation", async (L) => {
  const np = await L.nurse();
  const rp = await L.rec();
  for (const path of ALL_PAGES) {
    const p = path.startsWith("/recruiter") || path === "/v1" ? rp : np;
    const res = await L.go(p, path);
    L.check(res && res.status() === 200, `${path} loads`, `HTTP ${res && res.status()}`);
  }
  // after applying, the status page itself
  await applyAs(L, np, "icu-night-rn", "Jules L13nav");
  const res = await np.goto(L.B.url("/nope")); await ready(np);
  L.check(res.status() === 404, "/nope answers 404", `HTTP ${res.status()}`);
  const body = squash(await np.locator("body").innerText());
  L.check(/not.*found|couldn.t find that page|404/i.test(body), "/nope shows the not-found page", `"${short(body)}"`);
  const hrefs = await np.$$eval("a[href]", (as) => as.map((a) => a.href));
  L.check(hrefs.some((h) => L.B.path(h) === "/"), "not-found page has a way home", `links: ${hrefs.join(", ") || "none"}`);
});

// L14 Errors (offline build)
await loop("L14", "Errors", async (L) => {
  const probe = await fetch(L.B.url("/")).catch(() => null);
  if (!L.check(probe && probe.ok, `offline build served at ${OFFLINE_BASE_URL}`, probe ? `HTTP ${probe.status}` : "not reachable")) return;
  // Apply
  const np = await L.nurse();
  await L.go(np, "/nurse/icu-night-rn/apply");
  await answerQuestions(np);
  await fillDetails(np, { name: "Kai L14err" });
  await np.getByRole("button", { name: "Send application" }).click();
  await sleep(1500);
  const a = squash(await np.locator("main").getByRole("alert").innerText().catch(() => ""));
  L.check(/couldn.t send/i.test(a) && L.B.path(np.url()) === "/nurse/icu-night-rn/apply", "apply: plain error message", `"${short(a)}" at ${L.B.path(np.url())}`);
  L.check(await np.getByRole("button", { name: "Send application" }).isEnabled().catch(() => false), "apply: button not stuck on Sending…", squash(await np.locator("form button[type=submit]").innerText().catch(() => "")));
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
  // Open status, with no application and with one this browser remembers
  await L.go(np, "/nurse/status");
  s = await offlineNoStuck(np, 1000);
  L.check(!s.stuck && !s.blank, "status (no application): not blank or Loading…", `"${short(s.main)}"`);
  await np.evaluate(() => localStorage.setItem("ct-proto-v3", JSON.stringify({ approved: false, mineId: "00000000-0000-0000-0000-000000000000", mineSource: "Indeed", arrivedFrom: null })));
  await L.go(np, "/nurse/status");
  s = await offlineNoStuck(np);
  L.check(!s.stuck && !s.blank && /couldn.t load/i.test(s.main), "status (remembered application): plain message", `"${short(s.main)}"`);
}, { baseUrl: OFFLINE_BASE_URL });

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
  for (const path of ["/nope", "/nurse/nope", "/recruiter/nope"]) {
    const res = await p.goto(L.B.url(path)); await ready(p);
    L.check(res.status() === 404, `${path} answers 404`, `HTTP ${res.status()}`);
    const body = squash(await p.locator("body").innerText());
    L.check(/not.*found|couldn.t find that page|404/i.test(body), `${path} shows the not-found page`, `"${short(body)}"`);
    const hrefs = await p.$$eval("a[href]", (as) => as.map((a) => a.href));
    L.check(hrefs.some((h) => L.B.path(h) === "/"), `${path} has a way home`, `links: ${hrefs.join(", ") || "none"}`);
  }
});

// X3 layout at 390 px: nothing wider than the screen (beyond the spec: INFO)
await loop("X3", "No sideways scroll at 390px", async (L) => {
  const p = await L.nurse();
  await applyAs(L, p, "icu-night-rn", "Morgan X2layout");
  L.nav.clear();
  for (const path of ALL_PAGES) {
    await p.goto(L.B.url(path)); await ready(p);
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
