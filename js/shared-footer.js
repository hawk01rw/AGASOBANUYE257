/* INDUNDIFILMS unified premium footer — one shared design for every public page. */
(()=>{"use strict";
const quick=[["Home","index.html"],["Movies","movies.html"],["Series","series.html"],["BR · RW collection","movies.html?country=BR-RW"],["VIP membership","vip.html"],["My account","account.html"]];
const info=[["About INDUNDIFILMS","about.html"],["Help & support","help.html"],["Privacy","privacy.html"],["Terms","terms.html"],["Payments & access","payment-policy.html"]];
const socials=[
 ["YouTube","https://youtube.com/@daprophetstudio?si=_BvuSHQaYdnn_khO","M12 19.5c-4.2 0-7.7-.3-9.5-.8a3.1 3.1 0 0 1-2.2-2.2A25 25 0 0 1 5.8 12a25 25 0 0 1 .5-4.5 3.1 3.1 0 0 1 2.2-2.2c1.8-.5 5.3-.8 9.5-.8s7.7.3 9.5.8a3.1 3.1 0 0 1 2.2 2.2A25 25 0 0 1 30.2 12a25 25 0 0 1-.5 4.5 3.1 3.1 0 0 1-2.2 2.2c-1.8.5-5.3.8-9.5.8ZM14 8.5v7l6-3.5-6-3.5Z"],
 ["Instagram","https://www.instagram.com/daprophet_official?knvt=MWpydzN4azB2dmxnOQ==","M12 2.5h8A5.5 5.5 0 0 1 25.5 8v8a5.5 5.5 0 0 1-5.5 5.5h-8A5.5 5.5 0 0 1 6.5 16V8A5.5 5.5 0 0 1 12 2.5Zm0 2A3.5 3.5 0 0 0 8.5 8v8a3.5 3.5 0 0 0 3.5 3.5h8a3.5 3.5 0 0 0 3.5-3.5V8A3.5 3.5 0 0 0 20 4.5h-8Zm4 3a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9Zm0 2a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Zm5.2-3.1a1.1 1.1 0 1 1 0 2.2 1.1 1.1 0 0 1 0-2.2Z"],
 ["TikTok","https://vm.tiktok.com/ZS9PQv8o3XTSj-JbFlj/","M19.4 7.2a6.1 6.1 0 0 1-4-1.5v9.1a6.2 6.2 0 1 1-6.2-6.2c.4 0 .8 0 1.2.1v3.3a2.9 2.9 0 1 0 1.7 2.7V2.5h3.3c.2 2.4 1.7 4.3 4 4.7v3.2Z"],
 ["Facebook","https://www.facebook.com/share/1ADoiuvgGy/","M18.2 13.2l.5-3.5h-3.4V7.4c0-1 .3-1.7 1.8-1.7h1.8v-3c-.3 0-1.5-.2-2.9-.2-2.9 0-4.8 1.8-4.8 5v2.2H8v3.5h3.2v8.5h4.1v-8.5Z"]
];
const make=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;};
const link=(label,href)=>{const a=make("a","",label);a.href=href;if(/^https:\/\//.test(href)){a.target="_blank";a.rel="noopener noreferrer";}return a;};
const heading=(parent,label)=>parent.appendChild(make("h2","",label));
const nav=(label,items,cls)=>{const n=make("nav","agas-footer-column "+(cls||""));n.setAttribute("aria-label",label);heading(n,label);items.forEach(([t,u])=>n.appendChild(link(t,u)));return n;};
const svg=(path)=>{const s=document.createElementNS("http://www.w3.org/2000/svg","svg");s.setAttribute("viewBox","0 0 32 24");s.setAttribute("aria-hidden","true");const p=document.createElementNS("http://www.w3.org/2000/svg","path");p.setAttribute("d",path);s.appendChild(p);return s;};
function render(){
 const existing=document.querySelector(".agas-footer");
 const footer=make("footer","agas-footer agas-footer-reference");
 const inner=make("div","agas-footer-inner");
 const main=make("div","agas-footer-main");
 const brand=make("a","agas-footer-brand");brand.href="index.html";brand.setAttribute("aria-label","INDUNDIFILMS home");
 const logo=make("img");logo.src="assets/indundi-official-logo.svg";logo.alt="INDUNDIFILMS logo";
 const brandText=make("span","");brandText.append("INDUNDIFILMS");brandText.appendChild(make("small","","PREMIUM ENTERTAINMENT"));brand.append(logo,brandText);
 main.append(brand,make("p","agas-footer-intro","Discover translated movies and series, explore regional stories, and find your next favourite on INDUNDIFILMS."));
 inner.append(main,nav("Quick links",quick,"agas-footer-quick"));
 const follow=make("div","agas-footer-column agas-footer-follow");heading(follow,"Follow us");
 socials.forEach(([label,url,path])=>{const a=link(label,url);a.setAttribute("aria-label",label);a.prepend(svg(path));follow.appendChild(a);});
 const contactTitle=make("h2","agas-footer-subheading","Contact");follow.appendChild(contactTitle);
 const phone=link("+257 67 44 38 07","tel:+25767443807");phone.prepend(make("i","", "☎"));follow.appendChild(phone);
 const wa=link("WhatsApp support","https://wa.me/250794669266");wa.prepend(make("i","","◉"));follow.appendChild(wa);
 inner.append(follow,nav("Information",info,"agas-footer-trust"));
 const bottom=make("div","agas-footer-bottom");
 const year=make("span","");year.append("© ");const yearValue=make("span","");yearValue.dataset.footerYear="";yearValue.textContent=String(new Date().getFullYear());year.append(yearValue," INDUNDIFILMS. All rights reserved.");
 const credit=make("span","agas-footer-credit");credit.append("Made by ");credit.appendChild(make("strong","","IT HAWK RW"));credit.append(" ");credit.appendChild(make("span","agas-heart","♥"));
 bottom.append(year,credit);footer.append(inner,bottom);
 if(existing)existing.replaceWith(footer);else{
  const mobileNav=document.querySelector(".mobile-bottom-nav");
  if(mobileNav)mobileNav.insertAdjacentElement("beforebegin",footer);else document.body.appendChild(footer);
 }
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",render,{once:true});else render();
})();