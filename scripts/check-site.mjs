import { readdir, readFile, access } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import path from "node:path";
import process from "node:process";

const root = process.cwd();
const errors = [];
const walk = async (dir) => {
  let entries = [];
  try { entries = await readdir(dir, { withFileTypes: true }); }
  catch { return []; }
  const found = [];
  for (const entry of entries) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) found.push(...await walk(full));
    else found.push(full);
  }
  return found;
};
const files = await walk(root);
const jsFiles = files.filter(file => file.endsWith(".js") && !file.endsWith("supabase-config.js"));
for (const file of jsFiles) {
  const result = spawnSync(process.execPath, ["--check", file], { encoding: "utf8" });
  if (result.status !== 0) errors.push(`JavaScript syntax: ${path.relative(root, file)}\n${result.stderr || result.stdout}`);
}

const htmlFiles = files.filter(file => file.endsWith(".html"));
const requiredNoindexPages = ["favorite.html", "account.html", "admin/dashboard.html"];
for (const relative of requiredNoindexPages) {
  const file = path.join(root, relative);
  try {
    const html = await readFile(file, "utf8");
    if (!/<meta\s+name=["']robots["']\s+content=["'][^"']*noindex/i.test(html)) {
      errors.push(`Private page must declare a noindex robots directive: ${relative}`);
    }
  } catch {
    errors.push(`Required page missing for SEO policy check: ${relative}`);
  }
}
try {
  const sitemap = await readFile(path.join(root, "sitemap.xml"), "utf8");
  if (/(?:favorite|account|watch|admin)(?:\.html|\/)/i.test(sitemap)) {
    errors.push("Sitemap must not list private, account, or dynamic watch pages.");
  }
} catch {
  errors.push("sitemap.xml is missing.");
}
try {
  const robots = await readFile(path.join(root, "robots.txt"), "utf8");
  if (!/^Disallow:\s*\/admin\/?$/m.test(robots) || !/^Disallow:\s*\/supabase-config\.js$/m.test(robots)) {
    errors.push("robots.txt must disallow admin routes and the runtime Supabase config.");
  }
} catch {
  errors.push("robots.txt is missing.");
}
const localRef = async (owner, raw, label) => {
  if (!raw || /^(?:(?:https?:)?\/\/|mailto:|tel:|data:|blob:|javascript:|#)/i.test(raw)) return;
  const clean = decodeURIComponent(raw.split(/[?#]/, 1)[0]);
  if (!clean || clean === "/" || clean === "./") return;
  if (clean === "supabase-config.js" || clean === "/supabase-config.js" || clean === "/admin/login") return; // Worker-generated runtime config and Worker-routed admin login
  const target = clean.startsWith("/") ? path.join(root, clean.slice(1)) : path.resolve(path.dirname(owner), clean);
  try { await access(target); }
  catch { errors.push(`Missing local ${label}: ${path.relative(root, owner)} -> ${raw}`); }
};
for (const file of htmlFiles) {
  const html = await readFile(file, "utf8");
  const relative = path.relative(root, file);
  if (!html.includes("lucide@latest")) errors.push(`Lucide icon library missing from ${relative}`);
  if (!html.includes("site-icons.js")) errors.push(`Shared icon initializer missing from ${relative}`);
  if (!html.includes("site-icon-polish.css")) errors.push(`Shared icon styling missing from ${relative}`);
  if (!html.includes("site-stability-fixes.css")) errors.push(`Shared responsive stability layer missing from ${relative}`);
  if (!html.includes("image-performance.js")) errors.push(`Broken-image recovery missing from ${relative}`);
  for (const match of html.matchAll(/\b(?:src|href)=["']([^"']+)["']/gi)) {
    await localRef(file, match[1], "asset/link");
  }
}
for (const file of files.filter(file => file.endsWith(".css"))) {
  const css = await readFile(file, "utf8");
  for (const match of css.matchAll(/url\(\s*["']?([^"'\)]+)["']?\s*\)/gi)) {
    await localRef(file, match[1].trim(), "CSS asset");
  }
}

/* Product smoke checks: guard the critical customer and operator journeys. */
const readOptional = async (relative) => {
  try { return await readFile(path.join(root, relative), "utf8"); }
  catch { errors.push(`Required product file missing: ${relative}`); return ""; }
};
const dbSource = await readOptional("js/supabase-client.js");
const adminSource = await readOptional("js/admin-dashboard.js");
const adminHtml = await readOptional("admin/dashboard.html");
const theatreSource = await readOptional("js/theatre-player.js");
const theatreHtml = await readOptional("theatre.html");
const catalogueSource = await readOptional("js/catalog-page.js");
const accountSource = await readOptional("js/account-page.js");
const imageSource = await readOptional("js/image-performance.js");
const workerSource = await readOptional("worker.js");
const requiredSourceMarkers = [
  [dbSource, "get_public_catalogue", "Catalogue must load through the public catalogue RPC."],
  [dbSource, "get_content_playback", "Protected playback must use the access-controlled playback RPC."],
  [dbSource, "movieParts", "Protected playback must expose movie parts to the theatre player."],
  [dbSource, "createSignedUrl", "Private video playback must use signed storage URLs."],
  [dbSource, "requestContentPurchase", "Account must retain individual purchase requests."],
  [dbSource, "async updateProfile", "Account profile editing must remain available."],
  [adminSource, "profile?.is_admin!==true", "Admin Studio must verify the administrator profile."],
  [adminSource, "admin_studio_grant_content_access", "Admin Studio must retain the protected access-grant RPC."],
  [adminSource, "admin_studio_grant_vip", "Admin Studio must retain manual VIP membership grants."],
  [adminSource, "admin_studio_revoke_vip", "Admin Studio must retain VIP revocation controls."],
  [adminSource, "data-purchase-approve", "Admin Studio must retain manual purchase approval."],
  [adminSource, "data-purchase-reject", "Admin Studio must retain purchase rejection controls."],
  [adminSource, "bulkEpisodesModal", "Admin Studio must retain the separate bulk episode workflow."],
  [adminSource, "removedIds", "Admin Studio must reconcile removed movie parts."],
  [adminSource, "playbackStatus", "Admin Studio must expose playback readiness in the content library."],
  [adminSource, "A title with this name already exists", "Admin Studio must block duplicate title uploads."],
  [adminHtml, "noindex,nofollow", "Admin Studio must remain excluded from search indexing."],
  [theatreSource, "data-play-part", "Theatre player must provide multi-part movie selection."],
  [theatreSource, "data-download-part", "Theatre player must provide downloads for individual movie parts."],
  [theatreHtml, "theatre-sidebar", "Theatre player must include the selected information sidebar."],
  [theatreHtml, "theatreVideo", "Theatre player must include its native video surface."],
  [catalogueSource, "toggleWatchlist(id,saved.has(id))", "Catalogue favorites must synchronize with signed-in watchlists."],
  [catalogueSource, 'kind==="series"?m.type==="series":m.type!=="series"', "Catalogue country filters must preserve movie/series separation."],
  [accountSource, 'href="theatre.html?id=', "Approved purchases must open the theatre player."],
  [imageSource, ".theatre-sidebar-art", "Broken theatre artwork must have a branded recovery state."],
  [workerSource, "worker-src 'self' blob:", "HLS playback workers must be permitted by the content security policy."],
  [theatreHtml, "hls.js@", "Theatre must load HLS support for browser playback."]
];
for (const [source, marker, message] of requiredSourceMarkers) {
  if (!source.includes(marker)) errors.push(message);
}
const requiredPublicPages = ["about.html","help.html","privacy.html","terms.html","payment-policy.html"];
for (const relative of requiredPublicPages) {
  const file = path.join(root, relative);
  try {
    const html = await readFile(file, "utf8");
    if (!html.includes("css/site-harmonize.css")) errors.push(`Shared visual layer missing from ${relative}`);
    if (!/<meta\s+name=["']description["']/.test(html)) errors.push(`SEO description missing from ${relative}`);
  } catch { errors.push(`Required trust page missing: ${relative}`); }
}
for (const relative of ["index.html","movies.html","series.html","vip.html","account.html","favorite.html","theatre.html"]) {
  const file = path.join(root, relative);
  try {
    const html = await readFile(file, "utf8");
    if (!html.includes("css/site-harmonize.css")) errors.push(`Shared visual layer missing from ${relative}`);
  } catch { errors.push(`Required customer page missing: ${relative}`); }
}
if (!adminHtml.includes("css/admin.css")) errors.push("Admin Studio stylesheet is missing.");
if (!adminHtml.includes("<th>Playback</th>")) errors.push("Admin Studio playback status column is missing.");
for (const relative of ["admin/index.html","admin/reset-password.html"]) {
  const html = await readFile(path.join(root, relative), "utf8");
  if (!html.includes("css/admin-harmonize.css")) errors.push(`Admin authentication styling missing from ${relative}`);
}
const profileGrantMigration = await readOptional("supabase/migrations/032_profile_display_name_update_privileges.sql");
if (!profileGrantMigration.includes("grant update (display_name, updated_at)")) errors.push("Profile updates must remain limited to non-privileged columns.");
if (profileGrantMigration.includes("grant update (is_admin")) errors.push("Authenticated users must never receive direct UPDATE access to is_admin.");
const publicCatalog = await readOptional("admin/catalog.html");
if (!publicCatalog.includes("css/site-harmonize.css")) errors.push("Public catalogue shared visual layer is missing.");

const headerFile = await readOptional("_headers");
const cspParts = (workerSource.split('headers.set("Content-Security-Policy", [')[1] || "").split('].join("; "))')[0];
const workerCsp = [...cspParts.matchAll(/^\s+"(.+)",?$/gm)].map(match => match[1]).join("; ");
if (!workerCsp || !headerFile.includes("Content-Security-Policy: " + workerCsp + "\n")) errors.push("_headers and worker.js must declare the same Content-Security-Policy.");

if (errors.length) {
  console.error(errors.join("\n\n"));
  console.error(`\nSite checks failed: ${errors.length} issue(s).`);
  process.exit(1);
}
console.log(`Site checks passed: ${jsFiles.length} JavaScript files, ${htmlFiles.length} HTML pages, local assets verified.`);
