/* Continue watching: remembers the position on this device for direct video and HLS playback. */
(() => {
  "use strict";
  const KEY = "indundi-progress";
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (_) { return {}; } };
  const write = data => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (_) {} };
  const esc = value => String(value ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const video = document.getElementById("theatreVideo");
  if (video) {
    const id = new URLSearchParams(location.search).get("id");
    const text = key => (document.getElementById(key)?.textContent || "").trim();
    let saved = 0, part = "";
    video.addEventListener("loadedmetadata", () => {
      part = text("currentPartLabel");
      const entry = read()[id];
      if (entry && entry.part === part && entry.time < video.duration - 15) video.currentTime = entry.time;
    });
    const save = () => {
      if (!id || !video.duration || video.currentTime < 10) return;
      const data = read();
      if (video.currentTime > video.duration * 0.95) delete data[id];
      else data[id] = { time: Math.floor(video.currentTime), duration: Math.floor(video.duration), part, title: text("theatreTitle"), poster: document.querySelector("#sidebarArtwork img")?.src || "", adult: !!window.AgeGate?.isAdult(text("theatreMeta")), at: Date.now() };
      write(data);
    };
    video.addEventListener("timeupdate", () => { if (Date.now() - saved > 5000) { saved = Date.now(); save(); } });
    video.addEventListener("pause", save);
    window.addEventListener("pagehide", save);
  }
  const row = document.getElementById("continueRow");
  if (row) {
    const items = Object.entries(read()).sort((a, b) => b[1].at - a[1].at).slice(0, 12);
    row.closest("section").hidden = !items.length;
    row.innerHTML = items.map(([id, item]) =>
      '<article class="poster-card"' + (item.adult ? ' data-adult' : '') + ' data-id="' + esc(id) + '"><div class="poster-image">' +
      (/^https:/.test(item.poster) ? '<img src="' + esc(item.poster) + '" alt="" loading="lazy">' : '<div class="poster-placeholder"><span>INDUNDIFILMS</span></div>') +
      '<span class="poster-play" aria-hidden="true"></span><span class="watch-progress"><i style="width:' + Math.min(100, Math.round(item.time / item.duration * 100) || 0) + '%"></i></span></div>' +
      '<div class="poster-info"><h3><a href="theatre.html?id=' + encodeURIComponent(id) + '">' + esc(item.title) + '</a></h3><div class="poster-meta">' + Math.max(1, Math.round((item.duration - item.time) / 60)) + ' min left</div></div></article>').join("");
  }
})();
