/* Admin Studio: reports (money, customers, content quality, exports) and content-rights records. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const day = v => (v ? new Date(v).toLocaleDateString() : "—");
  const money = sums => Object.entries(sums).map(([currency, n]) => n.toLocaleString() + " " + currency).join(" + ") || "0";
  const empty = (cols, text) => '<tr><td colspan="' + cols + '" class="loading-state">' + esc(text) + "</td></tr>";
  const MISSING = e => e && (e.code === "PGRST205" || e.code === "42P01");
  let db = null, content = [], purchases = [], members = [], records = [], reports = [];

  const total = rows => rows.reduce((sums, r) => {
    const currency = r.price_currency || "BIF";
    sums[currency] = (sums[currency] || 0) + Number(r.price_amount || 0);
    return sums;
  }, {});

  /* Spreadsheet programs run cells that start with = + - @, so those are prefixed. */
  function csv(name, header, rows) {
    const cell = v => {
      let text = String(v ?? "");
      if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
      return '"' + text.replace(/"/g, '""') + '"';
    };
    const body = [header, ...rows].map(r => r.map(cell).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob(["\ufeff" + body], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "indundifilms-" + name + "-" + new Date().toISOString().slice(0, 10) + ".csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function all(query) {
    const { data, error } = await query;
    if (error) throw error;
    return data || [];
  }

  function moneyCards() {
    const approved = purchases.filter(p => p.status === "approved");
    const since = Date.now() - 30 * 864e5;
    const recent = approved.filter(p => new Date(p.reviewed_at || p.created_at).getTime() >= since);
    $("repRevenue30").textContent = money(total(recent));
    $("repRevenueAll").textContent = money(total(approved));
    $("repPendingValue").textContent = money(total(purchases.filter(p => p.status === "pending")));
    $("repActiveVip").textContent = members.filter(m => m.status === "active").length;
  }

  /* Customers are everyone who holds a membership or has asked to buy a title. */
  function customers() {
    const byEmail = new Map();
    const get = email => {
      const key = String(email || "").toLowerCase();
      if (!byEmail.has(key)) byEmail.set(key, { email: email || "Unknown", name: "", vip: null, buys: [] });
      return byEmail.get(key);
    };
    members.forEach(m => { const c = get(m.email); c.vip = m; c.name = m.display_name || ""; });
    purchases.forEach(p => get(p.customer_email).buys.push(p));
    const q = $("customerSearch").value.trim().toLowerCase();
    const list = [...byEmail.values()].filter(c => !q || (c.email + " " + c.name).toLowerCase().includes(q)).slice(0, 50);
    $("customerTable").innerHTML = list.length ? list.map(c => {
      const owned = c.buys.filter(b => b.status === "approved");
      const waiting = c.buys.filter(b => b.status === "pending").length;
      return "<tr><td><b>" + esc(c.name || c.email) + "</b><br><small>" + esc(c.email) + "</small></td><td>" +
        (c.vip ? '<span class="status-pill ' + (c.vip.status === "active" ? "published" : "") + '">' + esc(c.vip.status) + "</span> until " + day(c.vip.expires_at) : "No VIP") +
        "</td><td>" + (owned.length ? esc(owned.map(b => b.content_title).join(", ")) : "—") +
        "</td><td>" + esc(money(total(owned))) + "</td><td>" + (waiting || "—") + "</td></tr>";
    }).join("") : empty(5, q ? "No customer matches that search." : "No customers yet.");
  }

  async function quality() {
    const playable = x => x.watch_url || x.video_path;
    const withParts = new Set((await all(db.from("movie_parts").select("movie_id,watch_url,video_path")))
      .filter(playable).map(p => String(p.movie_id)));
    const issues = [];
    const seen = new Map();
    content.forEach(x => {
      const type = x.content_type || "movie", found = [];
      if (type !== "episode" && !x.poster_url) found.push("No poster");
      if (type !== "episode" && !String(x.synopsis || "").trim()) found.push("No description");
      if (x.published && type !== "series" && !playable(x) && !x.download_url && !withParts.has(String(x.id))) found.push("No video or download link");
      if (x.published && type === "series" && !content.some(e => e.series_id === x.id && e.published)) found.push("No published episodes");
      if (x.is_locked && !(Number(x.price_amount) > 0)) found.push("Locked without a price");
      if (type === "episode") {
        const key = x.series_id + ":" + x.season_number + ":" + x.episode_number;
        if (seen.has(key)) found.push("Same season and episode number as “" + seen.get(key) + "”");
        else seen.set(key, x.title);
      }
      if (found.length) issues.push({ x, found });
    });
    $("qualityCount").textContent = issues.length ? issues.length + " title(s) need attention" : "Every title passed";
    $("qualityTable").innerHTML = issues.length ? issues.slice(0, 100).map(i =>
      "<tr><td><b>" + esc(i.x.title) + "</b></td><td>" + esc(i.x.content_type || "movie") + "</td><td>" + esc(i.found.join(" · ")) +
      "</td><td>" + (i.x.published ? "Published" : "Draft") + "</td></tr>").join("") : empty(4, "Nothing to fix.");
  }

  async function showReports() {
    try {
      [purchases, members] = await Promise.all([
        all(db.from("content_purchase_requests").select("customer_email,content_title,price_amount,price_currency,payment_reference,status,created_at,reviewed_at").order("created_at", { ascending: false }).limit(5000)),
        all(db.rpc("admin_studio_list_vip_members"))
      ]);
      moneyCards();
      customers();
      await quality();
    } catch (error) {
      $("customerTable").innerHTML = empty(5, "Could not load reports: " + error.message);
    }
  }

  /* ---------- Rights ---------- */
  const BASIS = { licence: "Licence", permission: "Written permission", own_work: "Own work", public_domain: "Public domain", unverified: "Not verified" };
  const expired = r => r.expires_on && new Date(r.expires_on + "T23:59:59") < new Date();

  function renderRights() {
    const covered = new Set(records.filter(r => r.basis !== "unverified" && !expired(r)).map(r => r.content_id));
    const uncovered = content.filter(x => x.published && x.content_type !== "episode" && !covered.has(x.id));
    $("rightsSummary").textContent = uncovered.length
      ? uncovered.length + " published title(s) have no current, verified rights record."
      : "Every published title has a current rights record.";
    $("rightsTable").innerHTML = records.length ? records.map(r =>
      "<tr><td><b>" + esc(r.title) + "</b></td><td>" + esc(r.rights_holder) + "</td><td>" + esc(BASIS[r.basis] || r.basis) +
      "</td><td>" + esc(r.territory || "—") + "</td><td>" + (r.expires_on ? day(r.expires_on) + (expired(r) ? ' <span class="status-pill locked-access">Expired</span>' : "") : "—") +
      "</td><td>" + (r.translator_name ? esc(r.translator_name) + (r.translator_agreement ? " · agreed" : " · no agreement") : "—") +
      "</td><td>" + (r.evidence_url ? '<a href="' + esc(r.evidence_url) + '" target="_blank" rel="noopener noreferrer">Open</a>' : "Missing") + "</td></tr>"
    ).join("") : empty(7, "No rights records yet.");
    $("reportsTable").innerHTML = reports.length ? reports.map(r =>
      "<tr><td><b>" + esc(r.title) + "</b></td><td>" + esc(r.claimant) + (r.contact ? "<br><small>" + esc(r.contact) + "</small>" : "") +
      "</td><td>" + esc(r.reason) + "</td><td>" + day(r.created_at) + '</td><td><select data-report="' + esc(r.id) + '" aria-label="Report status">' +
      ["open", "reviewing", "removed", "rejected"].map(s => "<option" + (s === r.status ? " selected" : "") + ">" + s + "</option>").join("") + "</select></td></tr>"
    ).join("") : empty(5, "No copyright reports recorded.");
  }

  async function showRights() {
    const options = '<option value="">Not in the catalogue</option>' + content.filter(x => x.content_type !== "episode")
      .map(x => '<option value="' + esc(x.id) + '">' + esc(x.title) + "</option>").join("");
    ["rightsContent", "reportContent"].forEach(id => { const v = $(id).value; $(id).innerHTML = options; $(id).value = v; });
    const [a, b] = await Promise.all([
      db.from("content_rights").select("*").order("created_at", { ascending: false }),
      db.from("rights_reports").select("*").order("created_at", { ascending: false })
    ]);
    const missing = MISSING(a.error) || MISSING(b.error);
    $("rightsSetup").hidden = !missing;
    $("rightsBody").hidden = missing;
    if (missing) return;
    if (a.error || b.error) { $("rightsSummary").textContent = "Could not load: " + (a.error || b.error).message; return; }
    records = a.data; reports = b.data;
    renderRights();
  }

  const say = (id, text, ok) => { $(id).textContent = text; $(id).className = "form-message" + (ok ? " success" : ""); };

  function bind() {
    $("customerSearch").addEventListener("input", customers);
    $("exportCatalogue").addEventListener("click", () => csv("catalogue",
      ["Title", "Type", "Category", "Year", "Season", "Episode", "Published", "Locked", "Price", "Currency", "Added"],
      content.map(x => [x.title, x.content_type, x.genre, x.release_year, x.season_number, x.episode_number, x.published, x.is_locked, x.price_amount, x.price_currency, x.created_at])));
    $("exportPurchases").addEventListener("click", () => csv("purchases",
      ["Requested", "Reviewed", "Customer", "Title", "Amount", "Currency", "Reference", "Status"],
      purchases.map(p => [p.created_at, p.reviewed_at, p.customer_email, p.content_title, p.price_amount, p.price_currency, p.payment_reference, p.status])));
    $("exportMembers").addEventListener("click", () => csv("vip-members",
      ["Email", "Name", "Plan", "Days", "Starts", "Expires", "Status", "Payment", "Reference"],
      members.map(m => [m.email, m.display_name, m.plan, m.days_granted, m.starts_at, m.expires_at, m.status, m.payment_method, m.payment_reference])));

    const titleFor = (select, input) => $(input).value.trim() || content.find(x => x.id === $(select).value)?.title || "";
    $("rightsForm").addEventListener("submit", async e => {
      e.preventDefault();
      const row = {
        content_id: $("rightsContent").value || null, title: titleFor("rightsContent", "rightsTitle"),
        rights_holder: $("rightsHolder").value.trim(), basis: $("rightsBasis").value, territory: $("rightsTerritory").value.trim() || null,
        expires_on: $("rightsExpires").value || null, translator_name: $("rightsTranslator").value.trim() || null,
        translator_agreement: $("rightsAgreement").checked, evidence_url: $("rightsEvidence").value.trim() || null, notes: $("rightsNotes").value.trim() || null
      };
      if (!row.title) return say("rightsMessage", "Choose a title or type one.");
      if (row.evidence_url && !/^https:\/\//i.test(row.evidence_url)) return say("rightsMessage", "The evidence link must start with https://");
      const { error } = await db.from("content_rights").insert(row);
      if (error) return say("rightsMessage", error.message);
      e.target.reset();
      say("rightsMessage", "Record saved.", true);
      await showRights();
    });
    $("reportForm").addEventListener("submit", async e => {
      e.preventDefault();
      const row = { content_id: $("reportContent").value || null, title: titleFor("reportContent", "reportTitle"),
        claimant: $("reportClaimant").value.trim(), contact: $("reportContact").value.trim() || null, reason: $("reportReason").value.trim() };
      if (!row.title) return say("reportMessage", "Choose a title or type one.");
      const { error } = await db.from("rights_reports").insert(row);
      if (error) return say("reportMessage", error.message);
      e.target.reset();
      say("reportMessage", "Report recorded.", true);
      await showRights();
    });
    $("reportsTable").addEventListener("change", async e => {
      const id = e.target.dataset.report;
      if (!id) return;
      const status = e.target.value, done = status === "removed" || status === "rejected";
      const { error } = await db.from("rights_reports").update({ status, resolved_at: done ? new Date().toISOString() : null }).eq("id", id);
      say("reportMessage", error ? error.message : status === "removed" ? "Saved. Unpublish the title in the content library if it is still live." : "Status saved.", !error);
    });
  }

  function show(view, client, rows) {
    db = client;
    content = rows;
    if (view === "reports") showReports();
    if (view === "rights") showRights().catch(e => say("reportMessage", e.message));
  }

  document.addEventListener("DOMContentLoaded", bind);
  window.IndundiReports = { show };
})();
