/* 18+ confirmation for adult categories. A courtesy gate in the browser, not access control. */
(() => {
  "use strict";
  const KEY = "indundi-age-confirmed";
  const ok = () => { try { return localStorage.getItem(KEY) === "yes"; } catch (_) { return false; } };
  const apply = () => document.documentElement.classList.toggle("adult-ok", ok());
  const isAdult = genre => /erotic|adult|18\+/i.test(String(genre || ""));
  let pending = null;
  const ask = () => {
    if (ok()) return Promise.resolve(true);
    if (pending) return pending;
    pending = new Promise(resolve => {
      const dialog = document.createElement("dialog");
      dialog.className = "age-gate";
      dialog.innerHTML = '<p class="member-kicker">18+ CONTENT</p><h2>Are you 18 or older?</h2><p>This section contains adult material. Confirm your age to continue.</p><div><button type="button" value="yes" class="premium-button">Yes, I am 18 or older</button><button type="button" value="no" class="age-gate-no">No, go back</button></div>';
      const done = yes => {
        if (yes) { try { localStorage.setItem(KEY, "yes"); } catch (_) {} document.documentElement.classList.add("adult-ok"); }
        dialog.close(); dialog.remove(); pending = null; resolve(yes);
      };
      dialog.addEventListener("click", event => { const button = event.target.closest("button"); if (button) done(button.value === "yes"); });
      dialog.addEventListener("cancel", event => { event.preventDefault(); done(false); });
      document.body.appendChild(dialog);
      dialog.showModal();
    });
    return pending;
  };
  // Capture phase: runs before card, link and filter handlers.
  document.addEventListener("click", event => {
    if (ok()) return;
    if (event.target.closest("[data-favorite-id],[data-save],[data-remove]")) return;
    const target = event.target.closest('[data-adult],[data-filter="Erotic"],a[href*="category=Erotic"],a[href*="genre=Erotic"]');
    if (!target) return;
    event.preventDefault(); event.stopImmediatePropagation();
    ask().then(yes => {
      if (!yes) return;
      if (target.dataset.id && !target.matches("a")) location.href = "theatre.html?id=" + encodeURIComponent(target.dataset.id);
      else target.click();
    });
  }, true);
  apply();
  window.AgeGate = { ok, ask, isAdult };
  document.addEventListener("DOMContentLoaded", () => {
    const query = new URLSearchParams(location.search);
    if (/^erotic$/i.test(query.get("category") || query.get("genre") || "")) ask().then(yes => { if (!yes) location.replace("movies.html"); });
  });
})();
