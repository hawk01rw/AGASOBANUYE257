/* Account page: downloadable receipts and support requests. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const day = v => (v ? new Date(v).toLocaleDateString() : "");

  function receipt(p, email) {
    const rows = [["Receipt number", p.id], ["Date approved", day(p.reviewed_at || p.created_at)], ["Account", email], ["Title", p.content_title],
      ["Amount", Number(p.price_amount || 0).toLocaleString() + " " + (p.price_currency || "BIF")], ["Payment reference", p.payment_reference || "Not recorded"]];
    const html = '<!doctype html><meta charset="utf-8"><title>INDUNDIFILMS receipt</title><body style="font:16px Georgia,serif;max-width:560px;margin:40px auto;padding:0 20px"><h1>INDUNDIFILMS</h1><h2>Purchase receipt</h2><table style="width:100%;border-collapse:collapse">' +
      rows.map(r => '<tr><th style="text-align:left;padding:8px 0;border-bottom:1px solid #ccc">' + esc(r[0]) + '</th><td style="padding:8px 0;border-bottom:1px solid #ccc">' + esc(r[1]) + "</td></tr>").join("") + "</table></body>";
    const url = URL.createObjectURL(new Blob([html], { type: "text/html" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = "indundifilms-receipt-" + String(p.id).slice(0, 8) + ".html";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function receipts(db, email) {
    const paid = (await db.getContentPurchases()).filter(p => p.status === "approved" && Number(p.price_amount) > 0);
    if (!paid.length) return;
    $("receiptPanel").hidden = false;
    $("receiptList").innerHTML = paid.map((p, i) => '<div class="member-row"><span><b>' + esc(p.content_title) + "</b><small>" + esc(day(p.reviewed_at || p.created_at)) +
      '</small></span><button type="button" class="history-watch" data-receipt="' + i + '">Download receipt</button></div>').join("");
    $("receiptList").addEventListener("click", e => {
      const i = e.target.closest("[data-receipt]")?.dataset.receipt;
      if (i !== undefined) receipt(paid[i], email);
    });
  }

  async function requests(client) {
    const { data, error } = await client.from("support_requests").select("subject,message,reply,status,created_at").order("created_at", { ascending: false }).limit(20);
    if (error) return false;
    $("supportList").innerHTML = data.map(r => '<div class="member-row"><span><b>' + esc(r.subject) + "</b><small>" + esc(day(r.created_at) + " · " + r.status) + "</small><small>" + esc(r.message) +
      "</small>" + (r.reply ? '<em>Reply: ' + esc(r.reply) + "</em>" : "") + "</span></div>").join("");
    return true;
  }

  // Send someone who signed in from a pay screen back to that title.
  function returnToTitle(client) {
    client?.auth?.onAuthStateChange((event, session) => {
      let target = "";
      try { target = sessionStorage.getItem("indundi-return") || ""; } catch (_) {}
      if (!session || !/^theatre\.html\?id=[0-9a-f-]+$/i.test(target)) return;
      try { sessionStorage.removeItem("indundi-return"); } catch (_) {}
      location.replace(target);
    });
  }

  async function start() {
    const db = window.AgasobanuyeDB;
    returnToTitle(db?.client);
    if (!db?.configured || !$("receiptPanel")) return;
    const session = await db.getSession();
    if (!session) return;
    receipts(db, session.user.email).catch(() => {});
    const client = db.client;
    if (!client || !(await requests(client))) return;
    $("supportPanel").hidden = false;
    $("supportForm").addEventListener("submit", async e => {
      e.preventDefault();
      const button = e.target.querySelector("button"), note = $("supportFormMessage");
      button.disabled = true;
      const { error } = await client.from("support_requests").insert({ subject: $("supportSubject").value.trim(), message: $("supportMessage").value.trim() });
      button.disabled = false;
      if (error) { note.textContent = error.message; return; }
      e.target.reset();
      note.textContent = "Sent. The reply will appear here.";
      await requests(client);
    });
  }
  start().catch(() => {});
})();
