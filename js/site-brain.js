/* Site Brain: every check is healthy, warning, error or still checking. */
(() => {
  "use strict";
  const STORE = "indundi_site_brain_v2", MAX = 60;
  const API = "https://api.github.com/repos/hawk01rw/AGASOBANUYE257/actions/workflows/site-quality.yml/runs?per_page=1";
  const LABEL = { healthy: "Healthy", warning: "Warning", error: "Error", checking: "Checking" };
  const MARK = { healthy: "✓", warning: "!", error: "✕", checking: "…" };
  const $ = id => document.getElementById(id);
  const checks = {
    assets: { state: "checking", text: "Checking the files this dashboard loads." },
    ci: { state: "checking", text: "Asking GitHub for the latest code check." }
  };
  let started = false, events = [], scannedAt = null, ciUrl = "";

  const clean = value => String(value || "")
    .replace(/[?&](?:token|key|password|secret|auth|code)=[^&]*/gi, "[redacted]")
    .replace(/\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi, "[email]")
    .slice(0, 900);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const plural = (n, word) => n + " " + word + (n === 1 ? "" : "s");
  const save = () => { try { sessionStorage.setItem(STORE, JSON.stringify(events)); } catch (_) {} };
  const load = () => {
    try { events = JSON.parse(sessionStorage.getItem(STORE)) || []; } catch (_) { events = []; }
    if (!Array.isArray(events)) events = [];
  };

  function add(severity, kind, message, source) {
    const text = clean(message);
    events = events.filter(e => !(e.kind === kind && e.message === text));
    events.unshift({ severity, kind, message: text, source, at: new Date().toISOString() });
    events = events.slice(0, MAX);
    save();
    render();
  }

  function runtime() {
    const errors = events.filter(e => e.severity === "error").length, warnings = events.length - errors;
    if (errors) return { state: "error", text: plural(errors, "error") + (warnings ? " and " + plural(warnings, "warning") : "") + " in this session. See the list below." };
    if (warnings) return { state: "warning", text: plural(warnings, "warning") + " in this session. See the list below." };
    return { state: "healthy", text: "No browser errors or failed requests in this session." };
  }

  function overall() {
    const states = [runtime().state, checks.assets.state, checks.ci.state];
    const state = ["error", "warning", "checking"].find(s => states.includes(s)) || "healthy";
    const copy = {
      healthy: ["Everything looks healthy", "No action needed."],
      warning: ["Something needs a look", "The dashboard works, but at least one check raised a warning. Open Site Brain to see which."],
      error: ["Action needed", "At least one check failed. Open Site Brain to see what broke."],
      checking: ["Checking the platform", "Results appear in a few seconds."]
    }[state];
    return { state, title: copy[0], text: copy[1] };
  }

  const chip = state => '<span class="state-chip" data-state="' + state + '">' + MARK[state] + " " + LABEL[state] + "</span>";

  function banner(id, info) {
    const el = $(id);
    if (!el) return;
    el.dataset.state = info.state;
    el.querySelector(".health-mark").textContent = MARK[info.state];
    el.querySelector("h3").textContent = info.title;
    el.querySelector(".health-copy p").textContent = info.text;
  }

  function card(id, info) {
    const el = $(id);
    if (!el) return;
    el.dataset.state = info.state;
    el.querySelector("[data-chip]").innerHTML = chip(info.state);
    el.querySelector("p").textContent = info.text;
  }

  function render() {
    const summary = overall();
    banner("healthOverview", summary);
    banner("healthBrain", summary);
    card("checkRuntime", runtime());
    card("checkAssets", checks.assets);
    card("checkCi", checks.ci);
    const dot = $("brainNavDot");
    if (dot) {
      dot.dataset.state = summary.state;
      dot.title = "Site Brain: " + LABEL[summary.state];
      dot.setAttribute("aria-label", dot.title);
    }
    const link = $("brainCiLink");
    if (link) { link.hidden = !ciUrl; if (ciUrl) link.href = ciUrl; }
    const stamp = $("brainScanSummary");
    if (stamp) stamp.textContent = scannedAt ? "Last scan " + scannedAt.toLocaleTimeString() : "First scan in progress.";
    const list = $("brainEvents");
    if (!list) return;
    list.innerHTML = events.length ? events.slice(0, 12).map(e =>
      '<article class="brain-event" data-state="' + e.severity + '">' + chip(e.severity) + "<div><b>" + esc(e.kind) + "</b><p>" + esc(e.message) +
      "</p><small>" + esc(new Date(e.at).toLocaleString()) + " · " + esc(e.source) + "</small></div></article>"
    ).join("") : '<div class="brain-empty">No problems recorded in this admin session.</div>';
  }

  function hooks() {
    window.addEventListener("error", e => {
      if (e.target && e.target !== window) {
        const el = e.target, picture = el.tagName === "IMG";
        add(picture ? "warning" : "error", picture ? "Image failed to load" : "File failed to load",
          (el.src || el.href || el.tagName).split("?")[0], "page resource");
        return;
      }
      add("error", "JavaScript error", (e.message || "Unknown script error") + (e.filename ? " · " + e.filename.split("/").pop() + ":" + e.lineno : ""), "browser");
    }, true);
    window.addEventListener("unhandledrejection", e => add("error", "Unhandled action failure", e.reason?.message || String(e.reason || "Unknown rejection"), "browser"));
    const original = window.fetch.bind(window);
    window.fetch = (...args) => {
      let path = "request";
      try { path = new URL(args[0] instanceof Request ? args[0].url : args[0], location.href).pathname; } catch (_) {}
      // The GitHub check reports itself, and a missing activity log is an expected state.
      const ignore = path.includes("/actions/workflows/") || path.endsWith("/admin_activity");
      return original(...args).then(response => {
        if (!response.ok && !ignore) add(response.status >= 500 ? "error" : "warning", "Request returned HTTP " + response.status, path, "network");
        return response;
      }, error => {
        if (!ignore) add("warning", "Network request failed", path + " · " + (error?.message || "request failed"), "network");
        throw error;
      });
    };
  }

  async function checkAssets() {
    const refs = [...new Set([...document.querySelectorAll('script[src],link[rel="stylesheet"][href]')]
      .map(el => el.src || el.href).filter(url => new URL(url, location.href).origin === location.origin))];
    const results = await Promise.all(refs.map(url =>
      fetch(url, { method: "HEAD", cache: "no-store" }).then(r => r.ok, () => false)));
    const missing = refs.filter((_, i) => !results[i]).map(url => new URL(url).pathname);
    checks.assets = missing.length
      ? { state: "error", text: plural(missing.length, "file") + " could not be loaded: " + missing.join(", ") }
      : { state: "healthy", text: "All " + refs.length + " dashboard files loaded." };
    render();
  }

  async function checkCI() {
    try {
      const response = await fetch(API, { headers: { Accept: "application/vnd.github+json" }, cache: "no-store" });
      if (!response.ok) throw Error("GitHub did not answer (HTTP " + response.status + ").");
      const run = (await response.json()).workflow_runs?.[0];
      if (!run) checks.ci = { state: "warning", text: "No code check has run yet." };
      else {
        ciUrl = run.html_url;
        const time = new Date(run.updated_at || run.created_at).toLocaleString();
        const commit = String(run.head_sha || "").slice(0, 7);
        if (run.status !== "completed") checks.ci = { state: "checking", text: "A code check is running for commit " + commit + "." };
        else if (run.conclusion === "success") checks.ci = { state: "healthy", text: "Passed on " + time + " (commit " + commit + ")." };
        else if (["failure", "timed_out", "startup_failure"].includes(run.conclusion)) checks.ci = { state: "error", text: "Failed on " + time + " (commit " + commit + ")." };
        else checks.ci = { state: "warning", text: "Ended as “" + run.conclusion + "” on " + time + "." };
      }
    } catch (error) {
      checks.ci = { state: "warning", text: "Code check status is unavailable. " + (error.message || "") };
    }
    render();
  }

  async function scan() {
    await Promise.all([checkAssets(), checkCI()]);
    scannedAt = new Date();
    render();
  }

  function bind() {
    $("brainRunScan")?.addEventListener("click", async event => {
      const button = event.currentTarget, label = button.innerHTML;
      button.disabled = true;
      button.textContent = "Scanning…";
      try { await scan(); } finally { button.disabled = false; button.innerHTML = label; }
    });
    $("brainClearEvents")?.addEventListener("click", () => { events = []; save(); render(); });
    $("brainExport")?.addEventListener("click", () => {
      const report = { generated_at: new Date().toISOString(), overall: overall().state, checks: { runtime: runtime(), ...checks }, events };
      const url = URL.createObjectURL(new Blob([JSON.stringify(report, null, 2)], { type: "application/json" }));
      const a = document.createElement("a");
      a.href = url;
      a.download = "indundifilms-site-brain-report.json";
      a.click();
      URL.revokeObjectURL(url);
    });
  }

  function start() {
    if (started) return;
    started = true;
    load();
    hooks();
    bind();
    render();
    scan();
    const timer = setInterval(checkCI, 180000);
    window.addEventListener("beforeunload", () => clearInterval(timer), { once: true });
  }

  window.IndundiSiteBrain = { start, report: () => events.slice() };
})();
