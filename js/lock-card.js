/* Flip card for locked titles.
   From Uiverse.io by ElSombrero2 - https://uiverse.io/ElSombrero2/tricky-robin-67
   MIT License, Copyright (c) ElSombrero2 (Rakotondrasoa Nirilala) */
(() => {
  "use strict";
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const lock = '<svg width="50" height="50" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="10" width="16" height="11" rx="2"></rect><path d="M8 10V7a4 4 0 0 1 8 0v3"></path><circle cx="12" cy="15.5" r="1.4"></circle></svg>';
  const mark = '<svg width="15" height="15" viewBox="0 0 256 256" aria-hidden="true"><g transform="scale(8)"><path d="M25,27l-9,-6.75l-9,6.75v-23h18z"></path></g></svg>';

  function html(m, { poster, saved, saveAttr }) {
    const id = esc(m.id), title = esc(m.title || "Untitled");
    const price = Number(m.priceAmount || 0).toLocaleString() + " " + esc(m.priceCurrency || "BIF");
    const genre = esc(String(m.genre || "Locked").split(/[,/&|]/)[0].trim() || "Locked");
    const footer = [m.year, m.translator].filter(v => v && v !== "—").map(esc).join(" &nbsp;|&nbsp; ");
    const art = poster ? '<img src="' + esc(poster) + '" alt="" loading="lazy" decoding="async">'
      : '<div class="lc-circle"></div><div class="lc-circle lc-right"></div><div class="lc-circle lc-bottom"></div>';
    return '<article class="lock-card"' + (window.AgeGate?.isAdult(m.genre) ? " data-adult" : "") + ' data-id="' + id + '"><div class="lc-content">' +
      '<div class="lc-back"><div class="lc-back-content">' + lock + "<strong class=\"lc-name\">" + title + "</strong><span>Locked · " + price + "</span></div></div>" +
      '<div class="lc-front"><div class="lc-img">' + art + '</div><div class="lc-front-content"><small class="lc-badge">' + genre + "</small>" +
      '<div class="lc-description"><div class="lc-title"><a class="lc-link" href="theatre.html?id=' + encodeURIComponent(m.id) + '" aria-label="' + title + ", locked, " + price + '"><strong>' + title + "</strong></a>" +
      '<button type="button" class="lc-save' + (saved ? " is-saved" : "") + '" ' + saveAttr + '="' + id + '" aria-label="Toggle favorite" aria-pressed="' + !!saved + '">' + mark + "</button></div>" +
      '<p class="lc-footer">' + (footer ? footer + " &nbsp;|&nbsp; " : "") + price + "</p></div></div></div></div>" +
      "</article>";
  }

  // Phones have no hover: the first tap turns the card, the second opens it.
  document.addEventListener("click", event => {
    const card = event.target.closest(".lock-card");
    if (!card || event.target.closest(".lc-save")) return;
    event.preventDefault();
    if (window.matchMedia("(hover: none)").matches && !card.classList.contains("is-flipped")) {
      document.querySelectorAll(".lock-card.is-flipped").forEach(c => c.classList.remove("is-flipped"));
      card.classList.add("is-flipped");
      return;
    }
    location.href = "theatre.html?id=" + encodeURIComponent(card.dataset.id);
  });
  window.IndundiLockCard = { html };
})();
