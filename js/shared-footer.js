/* INDUNDIFILMS shared footer: consistent structure, links and current year. */
(()=>{"use strict";
const links=[
 ["About INDUNDIFILMS","about.html"],
 ["Help & support","help.html"],
 ["Privacy","privacy.html"],
 ["Terms","terms.html"],
 ["Payments & access","payment-policy.html"]
];
const quick=[
 ["Home","index.html"],
 ["Movies","movies.html"],
 ["Series","series.html"],
 ["BR · RW collection","movies.html?country=BR-RW"],
 ["VIP membership","vip.html"],
 ["My account","account.html"]
];
const socials=[
 ["YouTube","https://youtube.com/@daprophetstudio?si=_BvuSHQaYdnn_khO"],
 ["Instagram","https://www.instagram.com/daprophet_official?knvt=MWpydzN4azB2dmxnOQ=="],
 ["TikTok","https://vm.tiktok.com/ZS9PQv8o3XTSj-JbFlj/"],
 ["Facebook","https://www.facebook.com/share/1ADoiuvgGy/"]
];
const column=(className,label,items)=>{
 const nav=document.createElement("nav");nav.className="agas-footer-column "+className;nav.setAttribute("aria-label",label);
 const heading=document.createElement("h2");heading.textContent=label;nav.appendChild(heading);
 items.forEach(([text,href])=>{const a=document.createElement("a");a.href=href;a.textContent=text;if(/^https:\/\//.test(href)){a.target="_blank";a.rel="noopener noreferrer";}nav.appendChild(a);});
 return nav;
};
const enhance=()=>{
 let footer=document.querySelector(".agas-footer");
 if(!footer){
  footer=document.createElement("footer");footer.className="agas-footer agas-footer-reference";
  const inner=document.createElement("div");inner.className="agas-footer-inner";
  const main=document.createElement("div");main.className="agas-footer-main";
  const brand=document.createElement("a");brand.className="agas-footer-brand";brand.href="index.html";brand.setAttribute("aria-label","INDUNDIFILMS home");
  const logo=document.createElement("img");logo.src="assets/indundi-official-logo.svg";logo.alt="INDUNDIFILMS logo";
  const name=document.createElement("span");name.append("INDUNDIFILMS");const sub=document.createElement("small");sub.textContent="PREMIUM ENTERTAINMENT";name.appendChild(sub);brand.append(logo,name);
  const intro=document.createElement("p");intro.className="agas-footer-intro";intro.textContent="Discover translated movies and series, explore regional stories, and find a clear way to watch.";
  main.append(brand,intro);inner.appendChild(main);footer.appendChild(inner);
  const bottom=document.createElement("div");bottom.className="agas-footer-bottom";bottom.innerHTML='<span>© <span data-footer-year></span> INDUNDIFILMS. All rights reserved.</span><span class="agas-footer-credit">Made by <strong>IT HAWK RW</strong> <span class="agas-heart" aria-label="love">♥</span></span>';
  footer.appendChild(bottom);
  const mobileNav=document.querySelector(".mobile-bottom-nav");
  if(mobileNav)mobileNav.insertAdjacentElement("beforebegin",footer);else document.body.appendChild(footer);
 }
 const inner=footer.querySelector(".agas-footer-inner");
 if(inner){
  if(!inner.querySelector('[aria-label="Quick links"]'))inner.appendChild(column("agas-footer-quick","Quick links",quick));
  if(!inner.querySelector(".agas-footer-follow"))inner.appendChild(column("agas-footer-follow","Follow us",socials));
  if(!inner.querySelector("[data-trust-links]"))inner.appendChild(column("agas-footer-trust","Information",links));
 }
 footer.querySelectorAll("[data-footer-year]").forEach(node=>{node.textContent=String(new Date().getFullYear());});
};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",enhance,{once:true});else enhance();
})();