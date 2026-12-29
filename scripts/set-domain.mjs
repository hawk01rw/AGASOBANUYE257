/* Move the site to a new address: node scripts/set-domain.mjs https://indundifilms.store
   Rewrites canonical links, sitemap, robots file, structured data and the Edge Functions' allowed origin.
   After running: deploy the Worker, redeploy the Supabase functions, and add the new address in Supabase Auth. */
import { readFile, writeFile, readdir } from "node:fs/promises";
import path from "node:path";

const next = (process.argv[2] || "").replace(/\/+$/, "");
if (!/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}$/i.test(next)) {
  console.error("Usage: node scripts/set-domain.mjs https://your-domain");
  process.exit(1);
}
const robots = await readFile("robots.txt", "utf8");
const current = (robots.match(/Sitemap:\s*(https:\/\/[^/\s]+)/i) || [])[1];
if (!current) { console.error("robots.txt has no Sitemap line to read the current address from."); process.exit(1); }

let changed = 0;
async function walk(dir) {
  for (const entry of await readdir(dir, { withFileTypes: true })) {
    if (entry.name.startsWith(".") || entry.name === "node_modules") continue;
    const file = path.join(dir, entry.name);
    if (entry.isDirectory()) { await walk(file); continue; }
    if (!/\.(html|xml|txt|ts|json|webmanifest)$/.test(entry.name)) continue;
    const text = await readFile(file, "utf8");
    if (!text.includes(current)) continue;
    await writeFile(file, text.split(current).join(next));
    changed++;
  }
}
await walk(".");
console.log(`${current} -> ${next}: ${changed} file(s) updated.`);
