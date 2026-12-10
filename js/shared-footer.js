/* Shared footer enhancements: current year and transparent help/policy links. */
(()=>{"use strict";
const links=[
 ["About INDUNDIFILMS","about.html"],
 ["Help & support","help.html"],
 ["Privacy","privacy.html"],
 ["Terms","terms.html"],
 ["Payments & access","payment-policy.html"]
];
const enhance=()=>{
 document.querySelectorAll("[data-footer-year]").forEach(node=>{node.textContent=String(new Date().getFullYear());});
 const footer=document.querySelector(".agas-footer");
 if(footer&&!footer.querySelector("[data-trust-links]")){
  const nav=document.createElement("nav");
  nav.className="agas-footer-column agas-footer-trust";
  nav.setAttribute("aria-label","Information and policies");
  nav.setAttribute("data-trust-links","");
  const heading=document.createElement("h2"); heading.textContent="Information";
  nav.appendChild(heading);
  links.forEach(([label,href])=>{const a=document.createElement("a");a.href=href;a.textContent=label;nav.appendChild(a);});
  const inner=footer.querySelector(".agas-footer-inner");
  if(inner)inner.appendChild(nav);
 }
};
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",enhance,{once:true});else enhance();
})();