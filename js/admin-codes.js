/* Admin Studio: create, copy and cancel unlock codes after a payment is confirmed. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pretty = code => String(code).replace(/(.{4})(?=.)/g, "$1-");
  let db = null;

  function message(html, ok) {
    const box = $("codeResult");
    box.hidden = false;
    box.className = "form-message" + (ok ? " success" : "");
    box.innerHTML = html;
  }

  async function list() {
    const { data, error } = await db.from("content_unlock_codes").select("id,code,content_title,redeemed_at,created_at").order("created_at", { ascending: false }).limit(50);
    if (error) { $("codeTable").innerHTML = '<tr><td colspan="4" class="loading-state">' + esc(error.code === "PGRST205" || error.code === "42P01" ? "Run supabase/migrations/036_unlock_codes.sql to turn codes on." : error.message) + "</td></tr>"; return; }
    $("codeTable").innerHTML = data.map(r => "<tr><td><b>" + esc(pretty(r.code)) + "</b></td><td>" + esc(r.content_title) + "</td><td>" + (r.redeemed_at ? "Used " + esc(new Date(r.redeemed_at).toLocaleDateString()) : "Not used yet") +
      "</td><td>" + (r.redeemed_at ? "" : '<div class="row-actions"><button type="button" class="danger" data-code-cancel="' + esc(r.id) + '">Cancel</button></div>') + "</td></tr>").join("") ||
      '<tr><td colspan="4" class="loading-state">No codes yet.</td></tr>';
  }

  async function create(args) {
    const { data, error } = await db.rpc("admin_create_unlock_code", args);
    if (error) return message(esc(error.message));
    const code = pretty(data);
    message("Unlock code: <b>" + esc(code) + '</b> <button type="button" class="text-button" data-code-copy="' + esc(code) + '">Copy</button> <a class="text-button" target="_blank" rel="noopener noreferrer" href="https://wa.me/?text=' +
      encodeURIComponent("Your INDUNDIFILMS unlock code: " + code + "\nOpen the locked title, sign in and enter it.") + '">Send on WhatsApp</a>', true);
    $("codeResult").scrollIntoView({ block: "center" });
    await list();
  }

  function show(name, client, content) {
    if (name !== "vip" || !client) return;
    db = client;
    $("codeTitle").innerHTML = '<option value="">Choose a locked title</option>' + content.filter(x => x.is_locked && x.published)
      .map(x => '<option value="' + esc(x.id) + '">' + esc(x.title) + "</option>").join("");
    list();
  }

  document.addEventListener("submit", event => {
    if (event.target.id !== "codeForm") return;
    event.preventDefault();
    if (db) create({ p_content_id: $("codeTitle").value });
  });
  document.addEventListener("click", async event => {
    const request = event.target.closest("[data-code-request]"), copy = event.target.closest("[data-code-copy]"), cancel = event.target.closest("[data-code-cancel]");
    if (request && db) create({ p_request_id: request.dataset.codeRequest });
    if (copy) navigator.clipboard?.writeText(copy.dataset.codeCopy).then(() => { copy.textContent = "Copied"; });
    if (cancel && db && confirm("Cancel this code? The customer will not be able to use it.")) {
      const { error } = await db.from("content_unlock_codes").delete().eq("id", cancel.dataset.codeCancel);
      if (error) message(esc(error.message));
      list();
    }
  });
  window.IndundiCodes = { show };
})();
