/* Admin Studio: subtitle files and member support requests. */
(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const MISSING = e => e && (e.code === "PGRST205" || e.code === "42P01");
  const say = (id, text, ok) => { $(id).textContent = text; $(id).className = "form-message" + (ok ? " success" : ""); };
  let db = null, content = [];

  function gate(name, error) {
    const missing = !!MISSING(error);
    $(name + "Setup").hidden = !missing;
    $(name + "Body").hidden = missing;
    return !missing;
  }

  function toVtt(text) {
    const body = text.replace(/^\ufeff/, "").replace(/\r\n?/g, "\n").trim();
    if (body.startsWith("WEBVTT")) return body + "\n";
    if (!/\d\d:\d\d:\d\d,\d{3}\s*-->/.test(body)) throw Error("This is not an SRT or VTT subtitle file.");
    return "WEBVTT\n\n" + body.replace(/(\d\d:\d\d:\d\d),(\d{3})/g, "$1.$2") + "\n";
  }

  const titleOf = id => {
    const x = content.find(c => c.id === id);
    if (!x) return "Unknown title";
    const series = x.content_type === "episode" && content.find(c => c.id === x.series_id);
    return series ? series.title + " · S" + (x.season_number || 1) + " Ep" + (x.episode_number || 1) : x.title;
  };

  async function subtitles() {
    const keep = $("subtitleContent").value;
    $("subtitleContent").innerHTML = '<option value="">Choose a movie or episode</option>' + content.filter(x => x.content_type !== "series")
      .map(x => '<option value="' + esc(x.id) + '">' + esc(titleOf(x.id)) + "</option>").join("");
    $("subtitleContent").value = keep;
    const { data, error } = await db.from("content_subtitles").select("id,content_id,part,label,created_at").order("created_at", { ascending: false }).limit(500);
    if (!gate("subtitles", error)) return;
    $("subtitleTable").innerHTML = error ? '<tr><td colspan="4" class="loading-state">' + esc(error.message) + "</td></tr>" : data.map(r =>
      "<tr><td><b>" + esc(titleOf(r.content_id)) + "</b></td><td>" + esc(r.part) + "</td><td>" + esc(r.label) +
      '</td><td><div class="row-actions"><button type="button" class="danger" data-subtitle="' + esc(r.id) + '">Remove</button></div></td></tr>'
    ).join("") || '<tr><td colspan="4" class="loading-state">No subtitles yet.</td></tr>';
  }

  async function support() {
    const { data, error } = await db.from("support_requests").select("id,email,subject,message,reply,status,created_at").order("created_at", { ascending: false }).limit(200);
    if (!gate("support", error)) return;
    const order = { open: 0, answered: 1, closed: 2 };
    $("supportAdminList").innerHTML = error ? '<p class="loading-state">' + esc(error.message) + "</p>" : data.sort((a, b) => order[a.status] - order[b.status]).map(r =>
      '<form class="panel support-item" data-id="' + esc(r.id) + '"><div class="panel-heading"><div><h3>' + esc(r.subject) + "</h3><p>" + esc(r.email || "Member") + " · " +
      new Date(r.created_at).toLocaleString() + '</p></div><span class="status-pill ' + (r.status === "open" ? "locked-access" : "published") + '">' + esc(r.status) +
      '</span></div><p class="support-text">' + esc(r.message) + '</p><label>Your reply<textarea name="reply" rows="2" maxlength="2000">' + esc(r.reply || "") +
      '</textarea></label><div class="modal-actions"><button type="submit" class="secondary-button" value="closed">Close</button><button type="submit" class="primary-button" value="answered">Send reply</button></div></form>'
    ).join("") || '<p class="loading-state">No support requests.</p>';
  }

  function bind() {
    $("subtitleForm").addEventListener("submit", async e => {
      e.preventDefault();
      try {
        const file = $("subtitleFile").files[0];
        if (!file) throw Error("Choose a subtitle file.");
        if (file.size > 500000) throw Error("The subtitle file must be under 500 KB.");
        const select = $("subtitleLang");
        const row = { content_id: $("subtitleContent").value, part: Number($("subtitlePart").value || 1), lang: select.value,
          label: select.options[select.selectedIndex].text, vtt: toVtt(await file.text()) };
        if (!row.content_id) throw Error("Choose a movie or episode.");
        const { error } = await db.from("content_subtitles").upsert(row, { onConflict: "content_id,part,lang" });
        if (error) throw error;
        $("subtitleFile").value = "";
        say("subtitleMessage", "Subtitles saved.", true);
        await subtitles();
      } catch (error) { say("subtitleMessage", error.message); }
    });
    $("subtitleTable").addEventListener("click", async e => {
      const id = e.target.closest("[data-subtitle]")?.dataset.subtitle;
      if (!id || !confirm("Remove these subtitles?")) return;
      const { error } = await db.from("content_subtitles").delete().eq("id", id);
      say("subtitleMessage", error ? error.message : "Subtitles removed.", !error);
      await subtitles();
    });
    $("supportAdminList").addEventListener("submit", async e => {
      e.preventDefault();
      const status = e.submitter?.value || "answered", reply = e.target.elements.reply.value.trim();
      if (status === "answered" && !reply) return say("supportAdminMessage", "Write a reply first.");
      const { error } = await db.from("support_requests").update({ reply: reply || null, status, updated_at: new Date().toISOString() }).eq("id", e.target.dataset.id);
      say("supportAdminMessage", error ? error.message : status === "closed" ? "Request closed." : "Reply saved. The member sees it on their account page.", !error);
      await support();
    });
  }

  function show(view, client, rows) {
    db = client;
    content = rows;
    if (view === "subtitles") subtitles().catch(e => say("subtitleMessage", e.message));
    if (view === "support") support().catch(e => say("supportAdminMessage", e.message));
  }

  document.addEventListener("DOMContentLoaded", bind);
  window.IndundiSupport = { show };
})();
