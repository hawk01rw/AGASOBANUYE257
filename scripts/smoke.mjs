/* Browser smoke test: every page loads on phone and desktop with no script error and no sideways scrolling.
   The database is replaced by an empty stand-in, so this does not test sign-in, payments or playback.
   Run: npm i --no-save playwright && npx playwright install chromium && node scripts/smoke.mjs */
import http from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { chromium } from "playwright";

const root = process.cwd();
const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".json": "application/json", ".webmanifest": "application/manifest+json" };
const server = http.createServer(async (req, res) => {
  const name = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const file = path.join(root, name.endsWith("/") ? name + "index.html" : name);
  try {
    if (!file.startsWith(root)) throw new Error("outside");
    res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream" });
    res.end(await readFile(file));
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(done => server.listen(0, "127.0.0.1", done));
const base = `http://127.0.0.1:${server.address().port}`;

const stub = `window.AgasobanuyeDB={configured:true,client:null,getMovies:async()=>[],getCatalogueItems:async()=>[],getSession:async()=>null,getUser:async()=>null,getWatchlist:async()=>[],getWatchHistory:async()=>[],getTitleById:async()=>null,getAnnouncements:async()=>[],subscribeToCatalogueChanges(){}};`;
const pages = ["index", "movies", "series", "favorite", "vip", "account", "theatre", "about", "help", "privacy", "terms", "payment-policy", "rights", "404"];
const browser = await chromium.launch();
const failures = [];
for (const [width, height] of [[390, 844], [1440, 900]]) {
  for (const name of pages) {
    const page = await browser.newPage({ viewport: { width, height } });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.route("**/*", route => {
      const url = route.request().url();
      if (url.includes("supabase-client.js")) return route.fulfill({ contentType: "text/javascript", body: stub });
      if (url.includes("supabase-config.js")) return route.fulfill({ contentType: "text/javascript", body: "" });
      return url.startsWith(base) ? route.continue() : route.abort();
    });
    await page.goto(`${base}/${name}.html`);
    await page.waitForTimeout(700);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    if (overflow > 1) errors.push(`scrolls sideways by ${overflow}px`);
    if (errors.length) failures.push(`${name} at ${width}px: ${errors.join("; ")}`);
    await page.close();
  }
}
await browser.close();
server.close();
if (failures.length) { console.error(failures.join("\n")); process.exit(1); }
console.log(`Smoke test passed: ${pages.length} pages at phone and desktop width.`);
