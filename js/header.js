/* INDUNDIFILMS — accessible shared header behaviour */
(() => {
  const header = document.querySelector(".premium-header");
  if (!header) return;
  let nav = header.querySelector("#primaryNavigation, .top-links");
  if (!nav) return;
  if (!nav.id) nav.id = "primaryNavigation";
  nav.setAttribute("aria-label", nav.getAttribute("aria-label") || "Main navigation");

  let actions = header.querySelector(".top-actions");
  if (!actions) {
    actions = document.createElement("div");
    actions.className = "top-actions";
    header.append(actions);
  }
  let menu = actions.querySelector("#menuButton");
  if (!menu) {
    menu = document.createElement("button");
    menu.className = "menu-action";
    menu.id = "menuButton";
    menu.type = "button";
    menu.setAttribute("aria-label", "Open navigation menu");
    menu.setAttribute("aria-controls", nav.id);
    menu.setAttribute("aria-expanded", "false");
    menu.innerHTML = '<span></span><span></span><span></span>';
    actions.append(menu);
  } else {
    menu.setAttribute("aria-controls", nav.id);
  }

  const search = header.querySelector("[data-site-search]");
  const setOpen = (open) => {
    nav.classList.toggle("menu-open", open);
    menu.setAttribute("aria-expanded", String(open));
    menu.setAttribute("aria-label", open ? "Close navigation menu" : "Open navigation menu");
    document.body.classList.toggle("navigation-open", open);
  };
  menu.addEventListener("click", () => setOpen(menu.getAttribute("aria-expanded") !== "true"));
  nav.addEventListener("click", (event) => {
    if (event.target.closest("a")) setOpen(false);
  });
  document.addEventListener("click", (event) => {
    if (!header.contains(event.target) && nav.classList.contains("menu-open")) setOpen(false);
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && nav.classList.contains("menu-open")) {
      setOpen(false);
      menu.focus();
    }
    if (event.key === "/" && !event.ctrlKey && !event.metaKey && !event.altKey &&
        !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName) && search) {
      event.preventDefault();
      search.focus();
    }
  });
  window.addEventListener("resize", () => {
    if (window.innerWidth > 1180) setOpen(false);
  }, { passive: true });

  const current = location.pathname.split("/").pop() || "index.html";
  const regional = new URLSearchParams(location.search).get("country") === "BR-RW";
  nav.querySelectorAll("a").forEach((link) => {
    const target = (link.getAttribute("href") || "").split("?")[0].split("#")[0];
    const isRegional = (link.getAttribute("href") || "").includes("country=BR-RW");
    const active = target.replace(/\.html$/, "") === current.replace(/\.html$/, "") && isRegional === regional;
    link.classList.toggle("active", active);
    if (active) link.setAttribute("aria-current", "page");
    else link.removeAttribute("aria-current");
  });
})();