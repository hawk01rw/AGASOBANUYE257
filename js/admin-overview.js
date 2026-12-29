/* Admin Studio: overview lists, plus the labels and drawer behaviour phones need. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const when = value => {
    const time = new Date(value).getTime();
    if (!Number.isFinite(time)) return "";
    const minutes = Math.max(0, Math.round((Date.now() - time) / 60000));
    if (minutes < 1) return "just now";
    if (minutes < 60) return minutes + " min ago";
    if (minutes < 1440) return Math.round(minutes / 60) + " h ago";
    if (minutes < 43200) return Math.round(minutes / 1440) + " d ago";
    return new Date(time).toLocaleDateString();
  };
  const empty = text => '<div class="empty-state">' + esc(text) + "</div>";
  const icons = () => window.lucide?.createIcons?.();

  async function pending(db) {
    const list = $("pendingRequests");
    const { data, error, count } = await db.from("content_purchase_requests")
      .select("id,customer_email,content_title,price_amount,price_currency,payment_reference,created_at", { count: "exact" })
      .eq("status", "pending").order("created_at", { ascending: false }).limit(5);
    if (error) {
      list.innerHTML = empty("Could not load purchase requests: " + error.message);
      $("statPending").textContent = "?";
      return;
    }
    const total = count ?? data.length;
    $("statPending").textContent = total;
    $("statPendingCard").classList.toggle("needs-action", total > 0);
    $("vipNavCount").textContent = total;
    $("vipNavCount").hidden = !total;
    list.innerHTML = data.length ? data.map(p =>
      '<div class="list-row"><div class="list-copy"><b>' + esc(p.content_title) + "</b><small>" + esc(p.customer_email || "Customer") +
      (p.payment_reference ? " · Ref " + esc(p.payment_reference) : "") + '</small></div><div class="list-side"><b>' +
      Number(p.price_amount || 0).toLocaleString() + " " + esc(p.price_currency || "BIF") + "</b>" + esc(when(p.created_at)) + "</div></div>"
    ).join("") : empty("No payments are waiting for review.");
  }

  function uploads(content) {
    const rows = content.slice(0, 6); // already newest first
    $("recentContent").innerHTML = rows.length ? rows.map(x =>
      '<div class="list-row">' +
      (x.poster_url ? '<img class="poster-thumb" src="' + esc(x.poster_url) + '" alt="" loading="lazy">' : '<div class="poster-thumb poster-placeholder"></div>') +
      '<div class="list-copy"><b>' + esc(x.title || x.episode_title || "Untitled") + "</b><small>" + esc(x.content_type || "movie") + " · " + esc(when(x.created_at)) +
      '</small></div><span class="status-pill ' + (x.published ? "published" : "") + '">' + (x.published ? "Published" : "Draft") + "</span></div>"
    ).join("") : empty("Nothing uploaded yet. Add your first movie or series.");
  }

  /* Without the admin_activity table (migration 034) the list is rebuilt from record dates,
     which cannot show edits, publishing changes or deletions. */
  async function dateBasedActivity(db, content) {
    const results = await Promise.allSettled([
      db.from("content_purchase_requests").select("content_title,status,reviewed_at").not("reviewed_at", "is", null).order("reviewed_at", { ascending: false }).limit(8),
      db.from("site_announcements").select("title,created_at").order("created_at", { ascending: false }).limit(5),
      db.from("site_translators").select("name,created_at").order("created_at", { ascending: false }).limit(5),
      db.rpc("admin_studio_list_vip_members")
    ]);
    const [reviews, notices, translators, members] = results.map(r => (r.status === "fulfilled" && r.value.data) || []);
    return [
      ...content.slice(0, 8).map(x => ({ action: "Added", entity: x.content_type || "title", label: x.title || x.episode_title, created_at: x.created_at })),
      ...reviews.map(x => ({ action: x.status === "approved" ? "Approved" : "Reviewed", entity: "purchase", label: x.content_title, created_at: x.reviewed_at })),
      ...notices.map(x => ({ action: "Published", entity: "announcement", label: x.title, created_at: x.created_at })),
      ...translators.map(x => ({ action: "Added", entity: "translator", label: x.name, created_at: x.created_at })),
      ...members.map(x => ({ action: "Started", entity: "VIP membership", label: x.display_name || x.email, created_at: x.starts_at }))
    ].filter(x => x.created_at).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
  }

  const marks = { purchase: "receipt", announcement: "megaphone", translator: "languages", category: "folders", "VIP membership": "crown", "rights record": "shield-check", "rights report": "shield-check", subtitle: "captions", "support request": "life-buoy" };

  async function activity(db, content) {
    const note = $("activityNote");
    const logged = await db.from("admin_activity").select("id,actor_name,action,entity,label,created_at").order("created_at", { ascending: false }).limit(10);
    let rows = logged.data;
    if (logged.error) {
      rows = await dateBasedActivity(db, content);
      note.textContent = "Based on record dates. Edits and deletions appear once the activity log is installed.";
    } else {
      note.textContent = "Changes made by administrators";
    }
    $("adminActivity").innerHTML = rows.length ? rows.slice(0, 10).map(x =>
      '<div class="list-row"><span class="activity-mark"><i data-lucide="' + (marks[x.entity] || "clapperboard") + '"></i></span><div class="list-copy"><b>' +
      esc(x.action + " " + x.entity) + "</b><small>" + esc(x.label || "") + (x.actor_name ? " · by " + esc(x.actor_name) : "") +
      '</small></div><div class="list-side">' + esc(when(x.created_at)) + "</div></div>"
    ).join("") : empty("No administrator activity yet.");
    icons();
  }

  async function supportCount(db) {
    const { error, count } = await db.from("support_requests").select("id", { count: "exact", head: true }).eq("status", "open");
    $("supportNavCount").textContent = count || "";
    $("supportNavCount").hidden = !!error || !count;
  }

  async function refresh(db, content) {
    uploads(content);
    const report = (id, error) => { $(id).innerHTML = empty("Could not load: " + (error?.message || "please try again")); };
    await Promise.all([
      supportCount(db).catch(() => {}),
      pending(db).catch(e => report("pendingRequests", e)),
      activity(db, content).catch(e => report("adminActivity", e))
    ]);
  }

  function labelTables() {
    document.querySelectorAll(".admin-page table").forEach(table => {
      const body = table.tBodies[0];
      if (!body) return;
      // The library nests a table per series, so each row takes the headings of its own table.
      const apply = () => body.querySelectorAll("tr").forEach(row => {
        const heads = row.closest("table").querySelectorAll("thead th");
        [...row.cells].forEach((cell, i) => { cell.dataset.label = heads[i]?.textContent.trim() || ""; });
      });
      new MutationObserver(apply).observe(body, { childList: true, subtree: true });
      apply();
    });
  }

  function drawer() {
    const sidebar = $("sidebar"), scrim = $("sidebarScrim"), toggle = $("sidebarToggle");
    const sync = () => {
      const open = sidebar.classList.contains("open");
      scrim.hidden = !open;
      toggle.setAttribute("aria-expanded", String(open));
    };
    new MutationObserver(sync).observe(sidebar, { attributes: true, attributeFilter: ["class"] });
    const close = () => sidebar.classList.remove("open");
    scrim.addEventListener("click", close);
    document.addEventListener("keydown", e => { if (e.key === "Escape") close(); });
    sidebar.addEventListener("click", e => { if (e.target.closest("button")) close(); });
    sync();
  }

  document.addEventListener("DOMContentLoaded", () => { labelTables(); drawer(); });
  window.IndundiOverview = { refresh };
})();
