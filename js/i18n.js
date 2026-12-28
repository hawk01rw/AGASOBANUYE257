/* Menu and button translations (Kinyarwanda, Kirundi). Text not listed here stays in English. */
(() => {
  "use strict";
  const KEY = "indundi-lang";
  // [English, Kinyarwanda, Kirundi]
  const WORDS = [
    ["Home","Ahabanza","Intango"],["Movies","Filime","Amafilime"],["Series","Filime z'uruhererekane","Amafilime y'uruhererekane"],
    ["My account","Konti yanjye","Konti yanje"],["Account","Konti","Konti"],["Saved","Izabitswe","Ivyabitswe"],
    ["Search movies and series...","Shakisha filime...","Rondera amafilime..."],
    ["Latest Added","Izongerewemo vuba","Izongewemwo vuba"],["Continue Watching","Komeza urebe","Bandanya uraba"],
    ["View All →","Reba zose →","Raba zose →"],["Browse all","Reba zose","Raba zose"],["▶ View title","▶ Reba filime","▶ Raba filime"],
    ["Play","Tangira","Tangura"],["Download","Kurura","Manura"],["Save","Bika","Bika"],["Share","Sangiza","Sangiza"],
    ["Help & support","Ubufasha","Imfashanyo"],["About","Abo turi bo","Abo turi bo"],["Subscribe","Iyandikishe","Iyandikishe"]
  ];
  let lang = "en";
  try { lang = localStorage.getItem(KEY) || "en"; } catch (_) {}
  const column = { rw: 1, rn: 2 }[lang];
  const table = new Map(column ? WORDS.map(row => [row[0], row[column]]) : []);
  const translate = root => {
    if (!column || !root) return;
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node; node = walker.nextNode()) {
      // Only interface elements: never film titles or descriptions.
      if (!node.parentElement?.closest("nav,.row-heading h2,.row-heading>a,.theatre-button,.if-hero-actions,.newsletter button,footer")) continue;
      const text = node.nodeValue.trim();
      if (table.has(text)) node.nodeValue = node.nodeValue.replace(text, table.get(text));
    }
    root.querySelectorAll?.("input[placeholder]").forEach(input => { if (table.has(input.placeholder)) input.placeholder = table.get(input.placeholder); });
  };
  document.addEventListener("DOMContentLoaded", () => {
    const nav = document.getElementById("primaryNavigation");
    if (nav) {
      const select = document.createElement("select");
      select.className = "lang-select";
      select.setAttribute("aria-label", "Language");
      select.innerHTML = '<option value="en">English</option><option value="rw">Kinyarwanda</option><option value="rn">Kirundi</option>';
      select.value = column ? lang : "en";
      select.addEventListener("change", () => { try { localStorage.setItem(KEY, select.value); } catch (_) {} location.reload(); });
      nav.appendChild(select);
    }
    if (column) document.documentElement.lang = lang;
    translate(document.body);
    if (column) new MutationObserver(records => records.forEach(r => r.addedNodes.forEach(n => translate(n.nodeType === 1 ? n : n.parentElement)))).observe(document.body, { childList: true, subtree: true });
  });
})();
