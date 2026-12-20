// Serves the static export in out/ under the GitHub Pages base path, like the live site.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const ROOT = join(process.cwd(), "out");
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? "/caretalent-prototype";
const PORT = Number(process.env.PORT ?? 4310);
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png", ".ico": "image/x-icon", ".txt": "text/plain", ".woff2": "font/woff2" };

async function file(p) { try { const s = await stat(p); return s.isFile() ? p : null; } catch { return null; } }

createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  if (!url.pathname.startsWith(BASE)) { res.writeHead(302, { location: BASE + "/" }); return res.end(); }
  const rel = normalize(decodeURIComponent(url.pathname.slice(BASE.length)) || "/").replace(/^(\.\.[/\\])+/, "");
  const p = (await file(join(ROOT, rel))) ?? (await file(join(ROOT, rel + ".html"))) ?? (await file(join(ROOT, rel, "index.html")));
  if (!p) { res.writeHead(404, { "content-type": "text/html" }); return res.end(await readFile(join(ROOT, "404.html"))); }
  res.writeHead(200, { "content-type": TYPES[extname(p)] ?? "application/octet-stream" });
  res.end(await readFile(p));
}).listen(PORT, () => console.log(`serving ${ROOT} at http://localhost:${PORT}${BASE}/`));
