/* INDUNDIFILMS shared Lucide icon system. */
(() => {
  const icon = (node, name) => {
    if (!node || node.querySelector(":scope > [data-lucide], :scope > svg")) return;
    // Keep accessible labels and visible button text; remove only legacy decorative glyphs.
    if (node.classList.contains("menu-action")) node.replaceChildren();
    else if (node.firstChild?.nodeType === Node.TEXT_NODE) {
      node.firstChild.textContent = node.firstChild.textContent.replace(/^\\s*[⌂▣▤▦✦◉◷⚙⇧◎↪↑♡♥]+\\s*/, "");
    }
    const el = document.createElement("i");
    el.setAttribute("data-lucide", name);
    el.setAttribute("aria-hidden", "true");
    node.insertBefore(el, node.firstChild);
  };
  const leading = (node, name) => {
    if (!node || node.querySelector("[data-lucide], svg")) return;
    const first = node.firstChild;
    if (first && first.nodeType === Node.TEXT_NODE) {
      first.textContent = first.textContent.replace(/^\s*[⌂▣▤▦✦◉◷⚙⇧◎↪]+\s*/, "");
    }
    const el = document.createElement("i");
    el.setAttribute("data-lucide", name);
    el.setAttribute("aria-hidden", "true");
    node.insertBefore(el, node.firstChild);
  };
  const brandSvg = (name) => {
    const paths = {
      youtube: '<path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z"/>',
      facebook: '<path d="M13.5 21v-8.2h2.8l.4-3.2h-3.2V7.5c0-.9.3-1.6 1.6-1.6h1.7V3.1c-.3 0-1.4-.1-2.6-.1-2.6 0-4.4 1.6-4.4 4.5v2.1H7v3.2h2.8V21h3.7Z"/>',
      instagram: '<path d="M7.8 2h8.4A5.8 5.8 0 0 1 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8A5.8 5.8 0 0 1 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2Zm0 2A3.8 3.8 0 0 0 4 7.8v8.4A3.8 3.8 0 0 0 7.8 20h8.4a3.8 3.8 0 0 0 3.8-3.8V7.8A3.8 3.8 0 0 0 16.2 4H7.8Zm4.2 3a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm5.2-3.5a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4Z"/>',
      tiktok: '<path d="M19.6 7.2a7.1 7.1 0 0 1-4.2-1.4v8.1a6.1 6.1 0 1 1-5.3-6v3.4a2.8 2.8 0 1 0 1.9 2.7V2h3.4c.2 2.4 1.9 4.3 4.2 4.6v.6Z"/>',
      whatsapp: '<path d="M12 2a9.8 9.8 0 0 0-8.5 14.7L2.2 22l5.5-1.4A9.9 9.9 0 1 0 12 2Zm0 2a7.9 7.9 0 0 1 0 15.8 7.8 7.8 0 0 1-3.8-1l-.4-.2-2.3.6.6-2.2-.3-.5A7.9 7.9 0 0 1 12 4Zm-3 3.7c-.2 0-.5.1-.7.4-.2.2-.8.8-.8 1.9s.8 2.2.9 2.4c.1.2 1.6 2.6 4 3.5 2 .8 2.4.6 2.8.6.4-.1 1.4-.6 1.6-1.2.2-.6.2-1.1.1-1.2-.1-.1-.3-.2-.6-.3l-1.5-.7c-.2-.1-.4-.1-.6.2l-.7.8c-.2.2-.3.2-.6.1-.3-.1-1.1-.4-2-1.2-.7-.6-1.2-1.4-1.3-1.7-.2-.3 0-.4.1-.6l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.7-1.6c-.2-.4-.4-.4-.7-.4H9Z"/>',
      tiktok: '<path d="M19.6 7.2a7.1 7.1 0 0 1-4.2-1.4v8.1a6.1 6.1 0 1 1-5.3-6v3.4a2.8 2.8 0 1 0 1.9 2.7V2h3.4c.2 2.4 1.9 4.3 4.2 4.6v.6Z"/>',
      whatsapp: '<path d="M12 2a9.8 9.8 0 0 0-8.5 14.7L2.2 22l5.5-1.4A9.9 9.9 0 1 0 12 2Zm0 2a7.9 7.9 0 0 1 0 15.8 7.8 7.8 0 0 1-3.8-1l-.4-.2-2.3.6.6-2.2-.3-.5A7.9 7.9 0 0 1 12 4Zm-3 3.7c-.2 0-.5.1-.7.4-.2.2-.8.8-.8 1.9s.8 2.2.9 2.4c.1.2 1.6 2.6 4 3.5 2 .8 2.4.6 2.8.6.4-.1 1.4-.6 1.6-1.2.2-.6.2-1.1.1-1.2-.1-.1-.3-.2-.6-.3l-1.5-.7c-.2-.1-.4-.1-.6.2l-.7.8c-.2.2-.3.2-.6.1-.3-.1-1.1-.4-2-1.2-.7-.6-1.2-1.4-1.3-1.7-.2-.3 0-.4.1-.6l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.7-1.6c-.2-.4-.4-.4-.7-.4H9Z"/>'
    };
    if (!paths[name]) return null;
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.setAttribute("focusable", "false");
    svg.innerHTML = paths[name];
    return svg;
  };
  const refresh = () => {
    // Replace unsupported social brand marks before any Lucide scan.
    document.querySelectorAll('i[data-lucide="youtube"],i[data-lucide="facebook"],i[data-lucide="instagram"]').forEach(node => { const svg = brandSvg(node.getAttribute("data-lucide")); if (svg) node.replaceWith(svg); });
    document.querySelectorAll(".heading-icon").forEach(node => {
      const heading = node.parentElement?.querySelector("h2")?.textContent.toLowerCase() || "";
      const name = heading.includes("latest") ? "clock-3" : heading.includes("movie") ? "clapperboard" : heading.includes("series") ? "tv" : heading.includes("action") ? "zap" : heading.includes("drama") ? "drama" : heading.includes("animation") ? "film" : heading.includes("romance") ? "heart" : heading.includes("horror") ? "ghost" : heading.includes("comedy") ? "laugh" : heading.includes("school") ? "graduation-cap" : "tags";
      icon(node, name);
    });
    document.querySelectorAll(".saved-action,.favorite-toggle").forEach(n => icon(n, "heart"));
    document.querySelectorAll(".profile-action").forEach(n => icon(n, "user-round"));
    document.querySelectorAll(".menu-action").forEach(n => icon(n, "menu"));
    document.querySelectorAll(".newsletter-icon").forEach(n => icon(n, "mail"));
    document.querySelectorAll(".agas-footer-spark").forEach(n => icon(n, "sparkles"));
    document.querySelectorAll(".vip-page-benefits b,.vip-benefits b").forEach(n => icon(n, "badge-check"));
    document.querySelectorAll("#heroPrev").forEach(n => icon(n, "chevron-left"));
    document.querySelectorAll("#heroNext").forEach(n => icon(n, "chevron-right"));
    document.querySelectorAll("#backTop").forEach(n => icon(n, "arrow-up"));
    document.querySelectorAll(".pro-nav a").forEach(n => {
      const label = n.textContent.toLowerCase();
      const name = label.includes("overview") ? "layout-dashboard" : label.includes("movies") ? "clapperboard" : label.includes("series") ? "tv" : label.includes("categories") ? "tags" : label.includes("translator") ? "languages" : label.includes("announcement") ? "megaphone" : label.includes("super admin") ? "shield-check" : label.includes("analytics") ? "chart-no-axes-combined" : "settings";
      leading(n, name);
    });
    document.querySelectorAll(".quick-actions button").forEach(n => {
      const label = n.textContent.toLowerCase();
      const name = label.includes("movie") ? "clapperboard" : label.includes("series") ? "tv" : label.includes("categor") ? "tags" : "cloud-upload";
      leading(n, name);
    });
    document.querySelectorAll(".row-heading>a,.agas-footer-note>a").forEach(n => {
      const text = n.textContent.trim();
      if (/view all|explore the collection/i.test(text) && !n.querySelector("[data-lucide], svg")) {
        const span = document.createElement("i"); span.setAttribute("data-lucide","arrow-right"); span.setAttribute("aria-hidden","true"); n.appendChild(span);
      }
    });
    // Shared navigation and action icons across every public and admin page.
    document.querySelectorAll(".premium-header a,.member-header a,.site-nav a,.mobile-nav a").forEach(n => {
      const label=(n.getAttribute("aria-label")||n.title||n.textContent).toLowerCase();
      const name=label.includes("home")?"house":label.includes("movie")?"clapperboard":label.includes("series")?"tv":label.includes("favorite")||label.includes("saved")?"heart":label.includes("vip")?"crown":label.includes("search")?"search":label.includes("profile")||label.includes("account")?"user-round":label.includes("sign in")?"log-in":label.includes("sign out")?"log-out":label.includes("menu")?"menu":null;
      if(name) leading(n,name);
    });
    document.querySelectorAll("button,a,[role=button]").forEach(n => {
      if(n.querySelector("[data-lucide],svg")) return;
      const label=((n.getAttribute("aria-label")||"")+" "+(n.getAttribute("title")||"")+" "+n.textContent).trim().toLowerCase();
      const name=label.includes("search")?"search":
        label.includes("watch")||label.includes("play")?"play":
        label.includes("download")?"download":
        label.includes("trailer")?"clapperboard":
        label.includes("share")?"share-2":
        label.includes("like")||label.includes("favorite")||label.includes("saved")||label.includes("save")?"heart":
        label.includes("add")?"plus":
        label.includes("back")?"arrow-left":label.includes("next")?"arrow-right":label.includes("previous")?"chevron-left":
        label.includes("close")?"x":label.includes("edit")?"pencil":label.includes("delete")||label.includes("remove")?"trash-2":
        label.includes("upload")?"upload-cloud":label.includes("refresh")?"refresh-cw":
        label.includes("filter")?"sliders-horizontal":label.includes("sort")?"arrow-down-wide-n":
        label.includes("settings")?"settings":null;
      if(name) leading(n,name);
    });
    document.querySelectorAll(".social-links a,.social-icon a,[data-social]").forEach(n => {
      const label=((n.getAttribute("aria-label")||"")+" "+n.href).toLowerCase();
      const brand = label.includes("youtube") ? "youtube" : label.includes("facebook") ? "facebook" : label.includes("instagram") ? "instagram" : label.includes("tiktok") ? "tiktok" : label.includes("whatsapp") ? "whatsapp" : null;
      if (brand) {
        const paths = {
          youtube: '<path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z"/>',
          facebook: '<path d="M13.5 21v-8.2h2.8l.4-3.2h-3.2V7.5c0-.9.3-1.6 1.6-1.6h1.7V3.1c-.3 0-1.4-.1-2.6-.1-2.6 0-4.4 1.6-4.4 4.5v2.1H7v3.2h2.8V21h3.7Z"/>',
          instagram: '<path d="M7.8 2h8.4A5.8 5.8 0 0 1 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8A5.8 5.8 0 0 1 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2Zm0 2A3.8 3.8 0 0 0 4 7.8v8.4A3.8 3.8 0 0 0 7.8 20h8.4a3.8 3.8 0 0 0 3.8-3.8V7.8A3.8 3.8 0 0 0 16.2 4H7.8Zm4.2 3a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm5.2-3.5a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4Z"/>'
        };
        n.replaceChildren();
        const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
        svg.setAttribute("viewBox", "0 0 24 24");
        svg.setAttribute("aria-hidden", "true");
        svg.setAttribute("focusable", "false");
        svg.innerHTML = paths[brand];
        n.appendChild(svg);
      } else {
        const name = label.includes("tiktok") ? "music-2" : label.includes("whatsapp") ? "message-circle" : null;
        if (name) { const svg=brandSvg(name); if(svg)n.replaceChildren(svg); else icon(n,name); }
      }
    });
    // Brand logos are not part of Lucide's icon pack. Replace any legacy
    // data-lucide brand nodes before Lucide scans the document.
    const brandPaths = {
      youtube: '<path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.6V8.4l6.3 3.6-6.3 3.6Z"/>',
      facebook: '<path d="M13.5 21v-8.2h2.8l.4-3.2h-3.2V7.5c0-.9.3-1.6 1.6-1.6h1.7V3.1c-.3 0-1.4-.1-2.6-.1-2.6 0-4.4 1.6-4.4 4.5v2.1H7v3.2h2.8V21h3.7Z"/>',
      instagram: '<path d="M7.8 2h8.4A5.8 5.8 0 0 1 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8A5.8 5.8 0 0 1 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2Zm0 2A3.8 3.8 0 0 0 4 7.8v8.4A3.8 3.8 0 0 0 7.8 20h8.4a3.8 3.8 0 0 0 3.8-3.8V7.8A3.8 3.8 0 0 0 16.2 4H7.8Zm4.2 3a5 5 0 1 1 0 10 5 5 0 0 1 0-10Zm0 2a3 3 0 1 0 0 6 3 3 0 0 0 0-6Zm5.2-3.5a1.2 1.2 0 1 1 0 2.4 1.2 1.2 0 0 1 0-2.4Z"/>'
    };
    document.querySelectorAll('i[data-lucide="youtube"],i[data-lucide="facebook"],i[data-lucide="instagram"]').forEach(node => {
      const name = node.getAttribute("data-lucide");
      const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
      svg.setAttribute("viewBox", "0 0 24 24");
      svg.setAttribute("aria-hidden", "true");
      svg.setAttribute("focusable", "false");
      svg.innerHTML = brandPaths[name];
      node.replaceWith(svg);
    });
    // Every button gets exactly one meaningful icon. Preserve its first existing
    // icon and remove additional decorative glyphs without touching button text/actions.
    document.querySelectorAll("button").forEach(button => {
      const existing = [...button.querySelectorAll('i[data-lucide],svg[data-lucide],svg:not([data-icon-ignore])')];
      if (existing.length > 1) existing.slice(1).forEach(node => node.remove());
      if (existing.length) return;
      const label = ((button.getAttribute("aria-label") || "") + " " +
        (button.getAttribute("title") || "") + " " + button.id + " " +
        button.className + " " + button.textContent).toLowerCase();
      const name =
        /search|find/.test(label) ? "search" :
        /play|watch|start/.test(label) ? "play" :
        /download|save file/.test(label) ? "download" :
        /trailer/.test(label) ? "clapperboard" :
        /share/.test(label) ? "share-2" :
        /favorite|favourite|saved|like/.test(label) ? "heart" :
        /vip|premium|membership/.test(label) ? "crown" :
        /profile|account|user/.test(label) ? "user-round" :
        /menu|navigation/.test(label) ? "menu" :
        /close|dismiss|cancel/.test(label) ? "x" :
        /back|previous/.test(label) ? "arrow-left" :
        /next|continue/.test(label) ? "arrow-right" :
        /edit|update/.test(label) ? "pencil" :
        /delete|remove/.test(label) ? "trash-2" :
        /upload|add file/.test(label) ? "upload-cloud" :
        /add|create|new/.test(label) ? "plus" :
        /filter/.test(label) ? "sliders-horizontal" :
        /sort/.test(label) ? "arrow-down-wide-n" :
        /refresh|reload/.test(label) ? "refresh-cw" :
        /setting|configure/.test(label) ? "settings" :
        /lock|secure|password/.test(label) ? "lock-keyhole" :
        /login|sign in/.test(label) ? "log-in" :
        /logout|sign out/.test(label) ? "log-out" :
        /send|submit|post|publish/.test(label) ? "send" :
        /pay|payment|purchase|buy/.test(label) ? "wallet" :
        /copy/.test(label) ? "copy" :
        /print/.test(label) ? "printer" :
        /email|mail/.test(label) ? "mail" :
        /help|support/.test(label) ? "circle-help" :
        /home/.test(label) ? "house" :
        /movie|film/.test(label) ? "clapperboard" :
        /series|episode/.test(label) ? "tv" :
        /category|tag/.test(label) ? "tags" :
        /show|view|open|details/.test(label) ? "eye" :
        /approve|verify|confirm/.test(label) ? "badge-check" :
        /reject|deny/.test(label) ? "ban" :
        /pause/.test(label) ? "pause" :
        /stop/.test(label) ? "square" :
        /play/.test(label) ? "play" : "circle";
      const node = document.createElement("i");
      node.setAttribute("data-lucide", name);
      node.setAttribute("aria-hidden", "true");
      button.insertBefore(node, button.firstChild);
    });
    if (window.lucide?.createIcons) window.lucide.createIcons({attrs:{"stroke-width":2}});

  };
  // Refresh icons for controls inserted later by catalogue, watch and admin scripts.
  window.refreshAgasobanuyeIcons = refresh;
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", refresh, {once:true});
  else refresh();
  let iconRefreshQueued = false;
  const observer = new MutationObserver(records => {
    const hasControls = records.some(record => [...record.addedNodes].some(node =>
      node.nodeType === 1 && (node.matches?.("button,a,[role=button]") || node.querySelector?.("button,a,[role=button]"))
    ));
    if (!hasControls || iconRefreshQueued) return;
    iconRefreshQueued = true;
    requestAnimationFrame(() => {
      iconRefreshQueued = false;
      refresh();
    });
  });
  observer.observe(document.body, {childList:true,subtree:true});
})();