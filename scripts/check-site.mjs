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
const requiredNoindexPages = ["watch.html", "favorite.html", "account.html", "admin/dashboard.html"];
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
  const stylesheetRefs = [];
  for (const tag of html.matchAll(/<link\b(?=[^>]*\brel=["']stylesheet["'])[^>]*>/gi)) {
    const href = tag[0].match(/\bhref=["']([^"']+)["']/i);
    if (!href) errors.push("Malformed stylesheet link in " + relative + ": " + tag[0]);
    else stylesheetRefs.push(href[1]);
  }
  const repeatedStylesheets = stylesheetRefs.filter((href, index) => stylesheetRefs.indexOf(href) !== index);
  for (const href of [...new Set(repeatedStylesheets)]) {
    errors.push("Duplicate stylesheet reference in " + relative + ": " + href);
  }
  const scriptRefs = [...html.matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["'][^>]*>/gi)].map(match => match[1]);
  for (const src of [...new Set(scriptRefs.filter((value, index) => scriptRefs.indexOf(value) !== index))]) {
    errors.push("Duplicate script reference in " + relative + ": " + src);
  }
  if (/<script\b[^>]*>\s*<\/script>/i.test(html)) {
    errors.push("Empty script element in " + relative + "; remove it or provide its intended behavior.");
  }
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
const watchSource = await readOptional("js/watch.js");
const dbSource = await readOptional("js/supabase-client.js");
const adminSource = await readOptional("js/admin-dashboard.js");
const adminHtml = await readOptional("admin/dashboard.html");
const requiredSourceMarkers = [
  [watchSource, "customPlayerUrl", "Watch page must normalize supported player URLs."],
  [watchSource, "application/vnd.apple.mpegurl", "Watch page must retain HLS playback support."],
  [watchSource, "contentPurchaseGate", "Watch page must retain the paid-content access gate."],
  [watchSource, "getContentPurchaseStatus", "Watch page must check account purchase status."],
  [dbSource, "get_public_catalogue", "Catalogue must load through the public catalogue RPC."],
  [dbSource, "get_content_playback", "Protected playback must use the access-controlled playback RPC."],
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
  [adminSource, "playbackStatus", "Admin Studio must expose playback readiness in the content library."],
  [adminSource, "A title with this name already exists", "Admin Studio must block duplicate title uploads."],
  [adminHtml, "noindex,nofollow", "Admin Studio must remain excluded from search indexing."]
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
for (const relative of ["index.html","movies.html","series.html","watch.html","vip.html","account.html","favorite.html"]) {
  const file = path.join(root, relative);
  try {
    const html = await readFile(file, "utf8");
    if (!html.includes("css/site-harmonize.css")) errors.push(`Shared visual layer missing from ${relative}`);
  } catch { errors.push(`Required customer page missing: ${relative}`); }
}
if (!adminHtml.includes("css/admin-harmonize.css")) errors.push("Admin Studio responsive finishing layer is missing.");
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

if (errors.length) {
  console.error(errors.join("\n\n"));
  console.error(`\nSite checks failed: ${errors.length} issue(s).`);
  process.exit(1);
}
console.log(`Site checks passed: ${jsFiles.length} JavaScript files, ${htmlFiles.length} HTML pages, local assets verified.`);
