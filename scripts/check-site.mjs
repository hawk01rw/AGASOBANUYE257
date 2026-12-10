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
    if (!/<meta\\s+name=["']robots["']\\s+content=["'][^"']*noindex/i.test(html)) {
      errors.push(`Private page must declare a noindex robots directive: ${relative}`);
    }
  } catch {
    errors.push(`Required page missing for SEO policy check: ${relative}`);
  }
}
try {
  const sitemap = await readFile(path.join(root, "sitemap.xml"), "utf8");
  if (/(?:favorite|account|watch|admin)(?:\\.html|\\/)/i.test(sitemap)) {
    errors.push("Sitemap must not list private, account, or dynamic watch pages.");
  }
} catch {
  errors.push("sitemap.xml is missing.");
}
try {
  const robots = await readFile(path.join(root, "robots.txt"), "utf8");
  if (!/^Disallow:\\s*\\/admin\\/?$/m.test(robots) || !/^Disallow:\\s*\\/supabase-config\\.js$/m.test(robots)) {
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
if (errors.length) {
  console.error(errors.join("\n\n"));
  console.error(`\nSite checks failed: ${errors.length} issue(s).`);
  process.exit(1);
}
console.log(`Site checks passed: ${jsFiles.length} JavaScript files, ${htmlFiles.length} HTML pages, local assets verified.`);
