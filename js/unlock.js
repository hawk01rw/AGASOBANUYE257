/* Pay screen for a locked title: price, WhatsApp payment and unlock code.
   Wallet design adapted from the snippet supplied by the site owner. */
(() => {
  "use strict";
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const NUMBERS = { Burundi: "25767443807", Rwanda: "250794669266" };
  const eye = (cls, slash) => '<svg class="iw-eye ' + cls + '" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle>' + (slash ? '<line x1="3" y1="3" x2="21" y2="21"></line>' : "") + "</svg>";
  const card = (cls, name, tail, label, who, number) => '<div class="iw-card ' + cls + '"><div class="iw-inner"><div class="iw-top"><span>' + name + '</span><div class="iw-chip"></div></div><div class="iw-bottom"><div><span class="iw-label">' + label + '</span><span class="iw-value">' + who + '</span></div><div class="iw-numbers"><span class="iw-stars">**** ' + tail + '</span><span class="iw-number">' + number + "</span></div></div></div></div>";
  const wallet = price => '<div class="iw-wallet" tabindex="0" role="img" aria-label="Price ' + esc(price) + '"><div class="iw-back"></div>' +
    card("iw-one", "Lumicash", "3807", "Burundi", "INDUNDIFILMS", "+257 67 44 38 07") +
    card("iw-two", "EcoCash", "3807", "Burundi", "INDUNDIFILMS", "+257 67 44 38 07") +
    card("iw-three", "MoMo · Airtel", "9266", "Rwanda", "INDUNDIFILMS", "+250 794 669 266") +
    '<div class="iw-pocket"><svg viewBox="0 0 280 160" fill="none" aria-hidden="true"><path d="M 0 20 C 0 10, 5 10, 10 10 C 20 10, 25 25, 40 25 L 240 25 C 255 25, 260 10, 270 10 C 275 10, 280 10, 280 20 L 280 120 C 280 155, 260 160, 240 160 L 40 160 C 20 160, 0 155, 0 120 Z" fill="#1e341e"></path><path d="M 8 22 C 8 16, 12 16, 15 16 C 23 16, 27 29, 40 29 L 240 29 C 253 29, 257 16, 265 16 C 268 16, 272 16, 272 22 L 272 120 C 272 150, 255 152, 240 152 L 40 152 C 25 152, 8 152, 8 120 Z" stroke="#3d5635" stroke-width="1.5" stroke-dasharray="6 4"></path></svg>' +
    '<div class="iw-content"><div class="iw-amount"><div class="iw-hidden">******</div><div class="iw-real">' + esc(price) + '</div></div><div class="iw-caption">Price</div><div class="iw-eyes">' + eye("iw-closed", true) + eye("iw-open", false) + "</div></div></div></div>";

  function show(item, status) {
    document.getElementById("unlockDialog")?.remove();
    const price = Number(item.priceAmount || 0).toLocaleString() + " " + (item.priceCurrency || "BIF");
    const dialog = document.createElement("dialog");
    dialog.id = "unlockDialog";
    dialog.className = "iw-dialog";
    const wa = country => "https://wa.me/" + NUMBERS[country] + "?text=" + encodeURIComponent(
      "Hello INDUNDIFILMS, I want to unlock \"" + item.title + "\" for " + price + ".\nAccount email: " + (status.email || "") + "\nPlease confirm my payment and send my unlock code.");
    dialog.innerHTML = '<button type="button" class="iw-close" aria-label="Close">×</button><h2>' + esc(item.title) + '</h2><p class="iw-lead">This title is locked. Pay <b>' + esc(price) + "</b> once to watch it on your account.</p>" + wallet(price) +
      (status.signedIn
        ? '<p class="iw-step">1. Pay on WhatsApp and we send you a code</p><div class="iw-pay"><a class="iw-button" data-pay target="_blank" rel="noopener noreferrer" href="' + esc(wa("Burundi")) + '">Pay ' + esc(price) + ' · Burundi</a><a class="iw-button" data-pay target="_blank" rel="noopener noreferrer" href="' + esc(wa("Rwanda")) + '">Pay ' + esc(price) + " · Rwanda</a></div>" +
          '<form class="iw-form"><label for="unlockCode">2. Enter your unlock code</label><div><input id="unlockCode" autocomplete="off" autocapitalize="characters" spellcheck="false" maxlength="20" placeholder="XXXX-XXXX-XXXX" required><button type="submit" class="iw-button">Unlock</button></div></form>'
        : '<a class="iw-button iw-wide" data-signin href="account.html">Sign in or create an account to pay ' + esc(price) + "</a>") +
      '<p class="iw-message" role="status">' + (status.pending ? "Your payment request is waiting for confirmation." : "") + '</p><a class="iw-vip" href="vip.html">Or get VIP and watch everything</a>';
    const note = () => dialog.querySelector(".iw-message");
    let requested = !!status.pending;
    dialog.addEventListener("click", event => {
      if (event.target === dialog || event.target.closest(".iw-close")) return dialog.close();
      event.target.closest(".iw-wallet")?.classList.toggle("is-open");
      if (event.target.closest("[data-signin]")) {
        try { sessionStorage.setItem("indundi-return", "theatre.html?id=" + item.id); } catch (_) {}
      }
      // the link itself opens WhatsApp; the request is recorded alongside it
      if (event.target.closest("[data-pay]") && !requested) {
        requested = true;
        window.AgasobanuyeDB.requestContentPurchase(item).then(
          () => { note().textContent = "Request recorded. Enter the code here when you receive it."; },
          error => { requested = false; note().textContent = error.message; });
      }
    });
    dialog.querySelector(".iw-form")?.addEventListener("submit", async event => {
      event.preventDefault();
      const button = event.target.querySelector("button");
      button.disabled = true;
      note().textContent = "Checking your code…";
      const { error } = await window.AgasobanuyeDB.client.rpc("redeem_unlock_code", { p_code: dialog.querySelector("#unlockCode").value, p_content_id: item.id });
      button.disabled = false;
      if (error) { note().textContent = error.message; return; }
      note().textContent = "Unlocked. Opening your title…";
      location.reload();
    });
    document.body.appendChild(dialog);
    dialog.showModal();
  }
  window.IndundiUnlock = { show };
})();
