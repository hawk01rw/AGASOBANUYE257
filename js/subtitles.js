/* Adds stored subtitle tracks to the theatre video. Silent when a title has none. */
(() => {
  "use strict";
  let request = 0, urls = [];
  async function attach(contentId, part) {
    const video = document.getElementById("theatreVideo"), client = window.AgasobanuyeDB?.client;
    const mine = ++request;
    if (!video) return;
    video.querySelectorAll("track").forEach(t => t.remove());
    urls.forEach(u => URL.revokeObjectURL(u));
    urls = [];
    if (!client || !contentId) return;
    const { data, error } = await client.from("content_subtitles").select("lang,label,vtt").eq("content_id", contentId).eq("part", part || 1).order("label");
    if (error || mine !== request || !data) return;
    data.forEach(row => {
      const track = document.createElement("track");
      track.kind = "subtitles";
      track.srclang = row.lang;
      track.label = row.label;
      track.src = URL.createObjectURL(new Blob([row.vtt], { type: "text/vtt" }));
      urls.push(track.src);
      video.appendChild(track);
    });
  }
  window.IndundiSubtitles = { attach: (id, part) => attach(id, part).catch(() => {}) };
})();
