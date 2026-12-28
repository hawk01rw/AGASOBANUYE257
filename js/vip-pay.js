/* Builds a complete payment-confirmation message for WhatsApp. Nothing is stored or charged here. */
(() => {
  "use strict";
  const form = document.getElementById("vipPayForm");
  if (!form) return;
  form.addEventListener("submit", event => {
    event.preventDefault();
    const data = new FormData(form);
    const rwanda = String(data.get("method")).includes("Rwanda");
    const reference = String(data.get("reference") || "").trim();
    const message = [
      "Hello INDUNDIFILMS, I want VIP.",
      "Plan: " + data.get("plan"),
      "Payment method: " + data.get("method"),
      "Account email: " + String(data.get("email")).trim(),
      reference ? "Transaction reference: " + reference : "Please send me the official payment instructions."
    ].join("\n");
    window.open("https://wa.me/" + (rwanda ? "250794669266" : "25767443807") + "?text=" + encodeURIComponent(message), "_blank", "noopener");
  });
})();
