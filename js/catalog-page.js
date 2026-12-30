(() => {
"use strict";
const kind=document.body.dataset.catalog || (location.pathname.includes("series")?"series":"movies");
const $=s=>document.querySelector(s), savedKey="agasobanuye257-favorites";
const params=new URLSearchParams(location.search);let all=[], filter=params.get("category")||params.get("genre")||"All", country=(params.get("country")||"").toLowerCase(), saved=new Set(), currentPage=1, signedIn=false;
const PAGE_SIZE=12;
try{saved=new Set(JSON.parse(localStorage.getItem(savedKey)||"[]").map(String));}catch(_){}
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function imageURL(v,transform="w-420,h-630,fo-auto,q-82"){if(!v)return"";try{const u=new URL(v,location.href);if(u.protocol!=="https:"||u.origin!==location.origin&&!(u.hostname==="ik.imagekit.io"||u.hostname.endsWith(".imagekit.io")))return"";if(u.hostname==="ik.imagekit.io"||u.hostname.endsWith(".imagekit.io")){if(!u.searchParams.has("tr"))u.searchParams.set("tr",transform);}return u.href;}catch(_){return"";}}
function genreMatch(m,g){const a=String(m.genre||"").split(/[,/&|]/).map(x=>x.trim().toLowerCase());if(g==="Others")return !a.some(x=>["action","drama","animation","erotic","romance","horror","comedy","highschool"].includes(x));return a.some(x=>x===g.toLowerCase()||x.includes(g.toLowerCase()));}
function card(m){
 const id=String(m.id),title=esc(m.title||"Untitled"),poster=imageURL(m.poster);
 const art=poster?'<img src="'+esc(poster)+'" alt="'+title+' poster" loading="lazy" decoding="async">':'<div class="poster-placeholder"><span>INDUNDIFILMS</span></div>';
 const yes=saved.has(id),translator=String(m.translator||"").trim(),genre=String(m.genre||"Uncategorised").split(/[,/&|]/)[0].trim(),accessBadge=m.isLocked?'<span class="poster-access-badge">🔒 '+Number(m.priceAmount||0).toLocaleString()+' '+esc(m.priceCurrency||"BIF")+"</span>":"";
 if(m.isLocked&&window.IndundiLockCard)return window.IndundiLockCard.html(m,{poster,saved:yes,saveAttr:"data-save"});
 return '<article class="poster-card catalog-card"'+(window.AgeGate?.isAdult(m.genre)?' data-adult':'')+' data-id="'+esc(id)+'"><div class="poster-image">'+art+
 '<div class="poster-top-badges"><span class="poster-rating">★ '+esc(m.rating||m.voteAverage||"—")+'</span>'+accessBadge+(m.type==="series"&&m.hasNewEpisode?'<span class="new-episode-badge">NEW EP</span>':"")+'</div>'+
 '<button class="favorite-toggle '+(yes?"is-saved":"")+'" data-save="'+esc(id)+'" aria-label="Toggle favorite" aria-pressed="'+yes+'">♥</button>'+
 '<span class="poster-play" aria-hidden="true"></span></div>'+
 '<div class="poster-info"><h3><a href="theatre.html?id='+encodeURIComponent(id)+'">'+title+'</a></h3><div class="poster-meta"><span>'+esc(genre)+' · '+esc(m.year||"—")+'</span></div>'+(translator?'<div class="poster-translator"><span class="translator-mark" aria-hidden="true">AG</span><span>'+esc(translator)+'</span></div>':"")+'</div></article>';
}
function render(){const q=($("#catalogSearch").value||"").trim().toLowerCase();let rows=all.filter(m=>(kind==="series"?m.type==="series":m.type!=="series")&&(filter==="All"||genreMatch(m,filter))&&(!country||(country==="br-rw"?/rwanda|burundi/i.test(String(m.country||"")):String(m.country||"").toLowerCase().includes(country)))&&(!q||[m.title,m.genre,m.description,m.year,m.language,m.country,m.translator].join(" ").toLowerCase().includes(q)));const sort=$("#catalogSort").value;if(sort==="newest")rows.sort((a,b)=>String(b.created_at||"").localeCompare(String(a.created_at||"")));if(sort==="az")rows.sort((a,b)=>String(a.title).localeCompare(String(b.title)));if(sort==="year")rows.sort((a,b)=>Number(b.year||0)-Number(a.year||0));if(sort==="rating")rows.sort((a,b)=>Number(b.rating||b.voteAverage||0)-Number(a.rating||a.voteAverage||0));const pageCount=Math.max(1,Math.ceil(rows.length/PAGE_SIZE));currentPage=Math.min(Math.max(1,currentPage),pageCount);const start=(currentPage-1)*PAGE_SIZE;const visible=rows.slice(start,start+PAGE_SIZE);$("#catalogGrid").innerHTML=visible.length?visible.map(card).join(""):"";$("#catalogEmpty").hidden=rows.length>0;$("#catalogCount").textContent=rows.length+" "+(rows.length===1?"title":"titles")+" · Page "+currentPage+" of "+pageCount;renderPagination(pageCount,rows.length);const heading=document.querySelector(".catalog-heading h1,.member-heading h1,.catalog-hero h1");if(heading&&country)heading.textContent=country==="br-rw"?"Burundi & Rwanda Movies & Series":(country==="rwanda"?"Rwandan":"Burundian")+" Movies & Series";}

function renderPagination(pageCount,total){
 let nav=$("#catalogPagination");
 if(!nav){nav=document.createElement("nav");nav.id="catalogPagination";nav.className="catalog-pagination";nav.setAttribute("aria-label","Catalogue pages");$("#catalogGrid").after(nav);}
 if(total<=PAGE_SIZE){nav.innerHTML="";nav.hidden=true;return;}
 nav.hidden=false;const buttons=[];
 buttons.push('<button type="button" data-page="'+(currentPage-1)+'" '+(currentPage===1?"disabled":"")+' aria-label="Previous page">‹</button>');
 for(let p=1;p<=pageCount;p++){
  if(pageCount>7&&p>2&&p<pageCount-1&&Math.abs(p-currentPage)>1){if(p===3||p===pageCount-2)buttons.push('<span class="pagination-ellipsis">…</span>');continue;}
  buttons.push('<button type="button" data-page="'+p+'" class="'+(p===currentPage?"is-active":"")+'" '+(p===currentPage?'aria-current="page"':"")+'>'+p+'</button>');
 }
 buttons.push('<button type="button" data-page="'+(currentPage+1)+'" '+(currentPage===pageCount?"disabled":"")+' aria-label="Next page">›</button>');
 nav.innerHTML=buttons.join("");
}
document.addEventListener("click",e=>{const b=e.target.closest("#catalogPagination [data-page]");if(!b||b.disabled)return;currentPage=Number(b.dataset.page)||1;render();document.querySelector(".catalog-toolbar")?.scrollIntoView({behavior:"smooth",block:"start"});});
$("#catalogSearch").addEventListener("input",()=>{currentPage=1;render();});
$("#catalogSort").addEventListener("change",()=>{currentPage=1;render();});
document.querySelectorAll("[data-filter]").forEach(x=>{const active=x.dataset.filter===filter;x.classList.toggle("selected",active);x.setAttribute("aria-pressed",String(active));});
$("#catalogFilters").addEventListener("click",e=>{const b=e.target.closest("[data-filter]");if(!b)return;filter=b.dataset.filter;currentPage=1;document.querySelectorAll("[data-filter]").forEach(x=>{const active=x===b;x.classList.toggle("selected",active);x.setAttribute("aria-pressed",String(active));});render();});
document.addEventListener("click",async e=>{const b=e.target.closest("[data-save]");if(!b)return;e.preventDefault();e.stopPropagation();const id=b.dataset.save;b.disabled=true;try{if(signedIn){const next=await window.AgasobanuyeDB.toggleWatchlist(id,saved.has(id));if(next)saved.add(id);else saved.delete(id);}else{if(saved.has(id))saved.delete(id);else saved.add(id);try{localStorage.setItem(savedKey,JSON.stringify([...saved]));}catch(_){}}render();}catch(error){b.disabled=false;const message=$("#catalogEmpty");message.hidden=false;message.textContent=error.message||"Could not update favorites. Please try again.";}});
if(window.AgasobanuyeDB?.configured){Promise.all([window.AgasobanuyeDB.getMovies(),window.AgasobanuyeDB.getSession()]).then(async([rows,session])=>{all=Array.isArray(rows)?rows:[];signedIn=!!session;if(signedIn){try{saved=new Set((await window.AgasobanuyeDB.getWatchlist()).map(String));}catch(error){console.warn("Watchlist sync:",error);}}else{try{saved=new Set(JSON.parse(localStorage.getItem(savedKey)||"[]").map(String));}catch(_){saved=new Set();}}render();}).catch(e=>{console.error("Catalogue:",e);$("#catalogGrid").innerHTML='<p class="empty-state">Could not load titles. Please refresh the page.</p>';});}else{$("#catalogGrid").innerHTML='<p class="empty-state">Catalogue connection is not configured yet.</p>';$("#catalogCount").textContent="0 titles";}

if(window.AgasobanuyeDB?.configured){
 let catalogueRefreshTimer=null,lastCatalogueRefresh=0,refreshInFlight=false;
 const refreshPublicCatalogue=async()=>{
  if(document.hidden||refreshInFlight||Date.now()-lastCatalogueRefresh<5000)return;
  refreshInFlight=true;
  try{
   const rows=await window.AgasobanuyeDB.getMovies(true);
   if(Array.isArray(rows)){all=rows;currentPage=1;render();}
   lastCatalogueRefresh=Date.now();
  }catch(error){console.warn("Automatic catalogue refresh:",error);}
  finally{refreshInFlight=false;}
 };
 const schedulePublicRefresh=()=>{
  window.clearTimeout(catalogueRefreshTimer);
  catalogueRefreshTimer=window.setTimeout(refreshPublicCatalogue,900);
 };
 window.AgasobanuyeDB.subscribeToCatalogueChanges?.(schedulePublicRefresh);
 window.setInterval(()=>{if(!document.hidden)refreshPublicCatalogue();},60000);
 window.addEventListener("focus",refreshPublicCatalogue);
 document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshPublicCatalogue();});
}
})();
// Open a title in the INDUNDIFILMS Theatre experience; favourite controls remain independent.
document.addEventListener("click",event=>{const card=event.target.closest(".catalog-card[data-id]");if(!card||event.target.closest("[data-save]"))return;location.href="theatre.html?id="+encodeURIComponent(card.dataset.id);});
