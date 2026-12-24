/* INDUNDIFILMS image delivery: reduce off-screen image work and recover broken posters. */
(() => {
  "use strict";
  const prioritySelector = [
    ".hero img", ".hero-slider img", ".hero-slide img", ".feature-hero img",
    ".cinematic-hero img", ".hero-background img", ".indundi-loader-logo",
    ".cineva-brand img", ".agas-footer-brand img"
  ].join(",");

  const tune = (root) => {
    const images = [];
    if (root instanceof HTMLImageElement) images.push(root);
    else if (root && root.querySelectorAll) images.push(...root.querySelectorAll("img"));
    images.forEach((img) => {
      if (img.dataset.noLazy === "true") return;
      const priority = img.matches(prioritySelector);
      if (priority) {
        img.loading = "eager";
        if (img.matches(".hero img,.hero-slider img,.hero-slide img,.feature-hero img,.cinematic-hero img,.hero-background img") &&
            !document.querySelector("[data-indundi-hero-priority]")) {
          img.fetchPriority = "high";
          img.dataset.indundiHeroPriority = "true";
        }
      } else if (!img.hasAttribute("loading")) {
        img.loading = "lazy";
      }
      if (!img.hasAttribute("decoding")) img.decoding = "async";
    });
  };

  // A failed poster should never leave a broken-image icon in the catalogue.
  // Keep the card's existing poster frame and show a branded, accessible fallback.
  const recoverBrokenImage = (event) => {
    const img = event.target;
    if (!(img instanceof HTMLImageElement) || img.dataset.fallbackShown === "true") return;
    img.dataset.fallbackShown = "true";
    const frame = img.closest(".poster-image,.member-poster,.theatre-sidebar-art,.theatre-related-card,.theatre-episode-card");
    if (frame) {
      const fallback = document.createElement("div");
      fallback.className = frame.classList.contains("theatre-sidebar-art") ? "theatre-art-placeholder indundi-image-fallback" :
        frame.classList.contains("theatre-related-card") ? "theatre-related-placeholder indundi-image-fallback" :
        frame.classList.contains("theatre-episode-card") ? "theatre-related-placeholder indundi-image-fallback" :
        "poster-placeholder indundi-image-fallback";
      fallback.setAttribute("role", "img");
      fallback.setAttribute("aria-label", img.alt || "Artwork unavailable");
      const mark = document.createElement("span");
      mark.textContent = "INDUNDIFILMS";
      fallback.append(mark);
      img.replaceWith(fallback);
      return;
    }
    // Keep failed non-artwork assets from displaying the browser's broken icon.
    img.hidden = true;
    img.setAttribute("aria-hidden", "true");
  };

  const start = () => {
    tune(document);
    document.addEventListener("error", recoverBrokenImage, true);
    if ("MutationObserver" in window) {
      const observer = new MutationObserver((records) => {
        records.forEach((record) => record.addedNodes.forEach((node) => {
          if (node.nodeType === 1) tune(node);
        }));
      });
      observer.observe(document.documentElement, { childList: true, subtree: true });
    }
  };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();
