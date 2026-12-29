/* Admin Studio: newsletter subscriber review and CSV export. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[c]));
  let db = null, rows = [];

  function say(message, success = false) {
    const el = $("newsletterMessage");
    if (!el) return;
    el.textContent = message;
    el.className = "form-message" + (success ? " success" : "");
  }

  function csvCell(value) {
    return '"' + String(value ?? "").replace(/"/g, '""') + '"';
  }

  function exportCsv() {
    const list = filteredRows();
    if (!list.length) return say("There are no subscribers to export.");
    const lines = [
      ["Email", "Status", "Subscribed at"].map(csvCell).join(","),
      ...list.map(row => [
        row.email,
        row.is_active ? "Active" : "Inactive",
        row.subscribed_at ? new Date(row.subscribed_at).toISOString() : ""
      ].map(csvCell).join(","))
    ];
    const blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "indundifilms-newsletter-subscribers.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    say("CSV export prepared.", true);
  }

  function filteredRows() {
    const query = ($("newsletterSearch")?.value || "").trim().toLowerCase();
    return rows.filter(row => !query || String(row.email || "").toLowerCase().includes(query));
  }

  function render() {
    const active = rows.filter(row => row.is_active).length;
    $("newsletterTotal").textContent = rows.length.toLocaleString();
    $("newsletterActive").textContent = active.toLocaleString();
    const visible = filteredRows();
    $("newsletterSummary").textContent = visible.length + " shown · " + rows.length + " total";
    $("newsletterTable").innerHTML = visible.map(row =>
      '<tr><td><b>' + esc(row.email) + '</b></td><td><span class="status-pill ' +
      (row.is_active ? "published" : "locked-access") + '">' + (row.is_active ? "Active" : "Inactive") +
      '</span></td><td>' + esc(row.subscribed_at ? new Date(row.subscribed_at).toLocaleString() : "—") +
      '</td><td><div class="row-actions"><button type="button" class="danger" data-newsletter-delete="' +
      esc(row.id) + '" aria-label="Remove subscriber" title="Remove subscriber"><i data-lucide="trash-2"></i></button></div></td></tr>'
    ).join("") || '<tr><td colspan="4" class="loading-state">' +
      (rows.length ? "No subscribers match this search." : "No newsletter subscribers yet.") +
      "</td></tr>";
    window.lucide?.createIcons?.();
  }

  async function load() {
    $("newsletterTable").innerHTML = '<tr><td colspan="4" class="loading-state">Loading subscribers…</td></tr>';
    const { data, error } = await db.from("newsletter_subscribers")
      .select("id,email,is_active,subscribed_at")
      .order("subscribed_at", { ascending: false })
      .limit(1000);
    if (error) {
      rows = [];
      $("newsletterTable").innerHTML = '<tr><td colspan="4" class="loading-state">' + esc(error.message) + "</td></tr>";
      $("newsletterSummary").textContent = "Could not load subscribers.";
      $("newsletterTotal").textContent = "—";
      $("newsletterActive").textContent = "—";
      say("Check that the administrator account has permission to view newsletter subscribers.");
      return;
    }
    rows = data || [];
    say("");
    render();
  }

  function bind() {
    $("newsletterSearch")?.addEventListener("input", render);
    $("refreshNewsletter")?.addEventListener("click", () => load().catch(error => say(error.message)));
    $("exportNewsletter")?.addEventListener("click", exportCsv);
    $("newsletterTable")?.addEventListener("click", async event => {
      const button = event.target.closest("[data-newsletter-delete]");
      if (!button) return;
      const row = rows.find(item => item.id === button.dataset.newsletterDelete);
      if (!row || !confirm("Remove " + row.email + " from the newsletter subscriber list?")) return;
      button.disabled = true;
      const { error } = await db.from("newsletter_subscribers").delete().eq("id", row.id);
      if (error) {
        button.disabled = false;
        say("Could not remove subscriber: " + error.message);
        return;
      }
      rows = rows.filter(item => item.id !== row.id);
      say("Subscriber removed.", true);
      render();
    });
  }

  function show(view, client) {
    if (view !== "newsletter") return;
    db = client;
    load().catch(error => say(error.message || "Could not load newsletter subscribers."));
  }

  document.addEventListener("DOMContentLoaded", bind);
  window.IndundiNewsletter = { show };
})();
