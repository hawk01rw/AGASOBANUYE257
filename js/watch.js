"use strict";
const $=s=>document.querySelector(s);
let title=null,allTitles=[],commentsChannel=null,commentsChannelKey="",authMode="signin",watchlistSaved=false;
try{title=JSON.parse(sessionStorage.getItem("agasobanuyeSelectedTitle")||"null")}catch(e){}
const id=new URLSearchParams(location.search).get("id");
const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function imageKitAsset(value,transform="w-420,h-630,fo-auto,q-82"){try{const u=new URL(value,location.href);if(u.protocol!=="https:"||!(u.hostname==="ik.imagekit.io"||u.hostname.endsWith(".imagekit.io")))return"";if(!u.searchParams.has("tr"))u.searchParams.set("tr",transform);return u.href;}catch(_){return"";}}
function customPlayerUrl(value){
 try{
  const u=new URL(String(value||"").trim(),location.href);
  if(!["https:","http:"].includes(u.protocol))return "";
  const host=u.hostname.toLowerCase().replace(/^www\./,"");
  const youtubeHosts=["youtube.com","m.youtube.com","music.youtube.com","youtube-nocookie.com"];
  if(host==="youtu.be"){
   const key=u.pathname.split("/").filter(Boolean)[0];
   return key&&/^[a-zA-Z0-9_-]{11}$/.test(key)?"https://www.youtube.com/embed/"+key+"?playsinline=1&rel=0":"";
  }
  if(youtubeHosts.includes(host)){
   const path=u.pathname.split("/").filter(Boolean);
   const key=u.searchParams.get("v")||
    (["embed","shorts","live","v"].includes(path[0])?path[1]:"");
   if(key&&/^[a-zA-Z0-9_-]{11}$/.test(key)){
    const params=new URLSearchParams({playsinline:"1",rel:"0"});
    const start=u.searchParams.get("start")||u.searchParams.get("t");
    if(start){const seconds=/^\d+$/.test(start)?start:(start.match(/(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?/)||[]).slice(1).reduce((n,v,i)=>n+(Number(v||0)*[3600,60,1][i]),0);if(Number(seconds)>0)params.set("start",String(Number(seconds)));}
    return "https://www.youtube.com/embed/"+key+"?"+params.toString();
   }
   const playlist=u.searchParams.get("list");
   if(playlist&&/^[a-zA-Z0-9_-]+$/.test(playlist))return "https://www.youtube.com/embed/videoseries?list="+encodeURIComponent(playlist);
   return "";
  }
  if(host==="vimeo.com"){const key=u.pathname.split("/").filter(Boolean).pop();return key&&/^\d+$/.test(key)?"https://player.vimeo.com/video/"+key:u.href;}
  if(host==="drive.google.com"||host==="docs.google.com"){
   const key=u.pathname.match(/\/file\/d\/([^/]+)/)?.[1]||u.searchParams.get("id");
   return key?"https://drive.google.com/file/d/"+encodeURIComponent(key)+"/preview":u.href;
  }
  return u.href;
 }catch(_){return "";}
}
function attachPlaybackUX(video,storageKey){
 const host=$("#watchPlayer");if(!video||!host)return;
 const key="indundifilms:resume:"+String(storageKey||id||"unknown");
 let saved=0,lastWrite=0;
 try{saved=Number(localStorage.getItem(key)||0)}catch(_){}
 const resume=document.createElement("button");resume.type="button";resume.className="watch-resume-prompt";resume.hidden=true;resume.textContent="Resume watching";
 resume.addEventListener("click",()=>{if(Number.isFinite(saved)&&saved>0){try{video.currentTime=saved;video.play().catch(()=>{});}catch(_){}}resume.hidden=true;});
 host.appendChild(resume);
 video.addEventListener("loadedmetadata",()=>{
  if(saved>15&&Number.isFinite(video.duration)&&saved<video.duration-20){
   const stamp=seconds=>{const n=Math.floor(seconds),h=Math.floor(n/3600),m=Math.floor(n%3600/60),s=n%60;return h?[h,m,s].map(v=>String(v).padStart(2,"0")).join(":"):[m,s].map(v=>String(v).padStart(2,"0")).join(":")};
   resume.textContent="Resume from "+stamp(saved);resume.hidden=false;
  }
 });
 video.addEventListener("timeupdate",()=>{
  if(!Number.isFinite(video.currentTime)||video.currentTime<5||Date.now()-lastWrite<8000)return;
  lastWrite=Date.now();
  try{localStorage.setItem(key,String(Math.floor(video.currentTime)))}catch(_){}
 });
 const savePosition=()=>{
  if(!Number.isFinite(video.currentTime)||video.currentTime<5)return;
  try{localStorage.setItem(key,String(Math.floor(video.currentTime)))}catch(_){}
 };
 video.addEventListener("pause",savePosition);
 video.addEventListener("ended",()=>{try{localStorage.removeItem(key)}catch(_){}resume.hidden=true;});
 video.addEventListener("error",()=>{
  let note=host.querySelector(".player-error-note");if(!note){note=document.createElement("p");note.className="player-error-note";note.setAttribute("role","status");host.appendChild(note);}
  note.textContent="Playback could not start. Check the video link or connection, then reload this title.";
 });
}

function mountCustomPlayer(value,storageKey=id){
 const url=customPlayerUrl(value);if(!url)return false;
 const host=$("#watchPlayer");
 let pathname="";try{pathname=new URL(url).pathname.toLowerCase()}catch(_){}
 const isHls=/\.m3u8$/i.test(pathname);
 const isVideo=/\.(mp4|webm|ogg|mov|m4v)$/i.test(pathname)||isHls;
 if(isVideo){
  const video=document.createElement("video");video.controls=true;video.playsInline=true;video.preload="metadata";video.setAttribute("controlsList","nodownload");video.poster=title?.backdrop||title?.poster||"";host.replaceChildren(video);attachPlaybackUX(video,storageKey);
  const spinner=document.createElement("div");spinner.className="watch-player-loading";spinner.innerHTML='<span></span><small>Preparing video…</small>';host.appendChild(spinner);video.addEventListener("loadedmetadata",()=>spinner.remove(),{once:true});video.addEventListener("canplay",()=>spinner.remove(),{once:true});
  const fail=()=>{host.querySelector(".watch-player-loading")?.remove();let note=host.querySelector(".player-error-note");if(!note){note=document.createElement("p");note.className="player-error-note";note.setAttribute("role","status");note.setAttribute("aria-live","polite");host.appendChild(note)}note.textContent="This video source could not be played. Check that the link is public, direct and supports video streaming."};
  video.addEventListener("error",fail,{once:true});
  if(isHls){
   if(video.canPlayType("application/vnd.apple.mpegurl"))video.src=url;
   else{
    const start=()=>{if(!window.Hls||!window.Hls.isSupported()){fail();return}const hls=new window.Hls({enableWorker:true,lowLatencyMode:false});hls.loadSource(url);hls.attachMedia(video);hls.on(window.Hls.Events.ERROR,(_event,data)=>{if(data?.fatal){hls.destroy();fail()}});video._indundiHls=hls};
    if(window.Hls)start();else{const script=document.createElement("script");script.src="https://cdn.jsdelivr.net/npm/hls.js@1.5.17/dist/hls.min.js";script.onload=start;script.onerror=fail;document.head.appendChild(script)}
   }
  }else video.src=url;
 }else{
  const frame=document.createElement("iframe");frame.src=url;frame.title="Video player";frame.allow="autoplay; encrypted-media; picture-in-picture; fullscreen";frame.allowFullscreen=true;frame.loading="eager";frame.referrerPolicy="strict-origin-when-cross-origin";host.replaceChildren(frame);
 }
 return true;
}

const dateLabel=v=>{try{return new Intl.DateTimeFormat(undefined,{dateStyle:"medium",timeStyle:"short"}).format(new Date(v))}catch(_){return""}};
function commentTarget(m){return m.type==="episode"&&m.episodeTableId?{episodeId:m.episodeTableId}:{movieId:m.id};}
function renderComment(c,session){const own=session?.user?.id===c.user_id;return '<article class="comment-card"><div class="comment-avatar">'+esc((c.author_name||"M").slice(0,1).toUpperCase())+'</div><div class="comment-content"><div class="comment-byline"><strong>'+esc(c.author_name||"Member")+'</strong><time>'+esc(dateLabel(c.created_at))+'</time>'+(own?'<button class="comment-delete" data-delete-comment="'+esc(c.id)+'" type="button" aria-label="Delete your comment">Delete</button>':"")+'</div><p>'+esc(c.body)+'</p></div></article>'}
async function loadComments(){
 const list=$("#commentsList"),status=$("#commentsStatus");
 if(!window.AgasobanuyeDB?.configured||!title?.id){status.textContent="Comments are temporarily unavailable.";return}
 try{
  const rows=await window.AgasobanuyeDB.getComments(commentTarget(title));
  const session=await window.AgasobanuyeDB.getSession();
  $("#commentsCount").textContent=rows.length+" comments";
  list.innerHTML=rows.length?rows.map(c=>renderComment(c,session)).join(""):'<div class="comments-empty">No comments yet. Be the first to comment.</div>';
  status.textContent="Join the discussion — no account required.";
  const target=commentTarget(title),channelKey=(target.episodeId?"episode_id":"movie_id")+"-"+(target.episodeId||target.movieId);
  if(commentsChannelKey!==channelKey){
   if(commentsChannel)window.AgasobanuyeDB.client.removeChannel(commentsChannel);
   const column=target.episodeId?"episode_id":"movie_id",value=target.episodeId||target.movieId;
   commentsChannelKey=channelKey;
   commentsChannel=window.AgasobanuyeDB.client.channel("comments-"+String(value)).on("postgres_changes",{event:"*",schema:"public",table:"comments",filter:column+"=eq."+value},()=>loadComments()).subscribe();
  }
 }catch(e){status.textContent="Could not load comments. "+(e.message||"Please try again.");}
}
function renderSeriesEpisodeStrip(episodes,currentEpisode){
 const strip=$("#seriesEpisodeStrip"),tabs=$("#seriesEpisodeTabs"),next=$("#seriesNextEpisode");
 if(!strip||!tabs)return;
 const ordered=[...(episodes||[])].sort((a,b)=>(Number(a.season_number||1)-Number(b.season_number||1))||(Number(a.episode_number||0)-Number(b.episode_number||0)));
 if(!ordered.length){strip.hidden=true;return;}
 const currentIndex=ordered.findIndex(ep=>String(ep.id)===String(currentEpisode?.id));
 document.body.classList.add("is-series-episode-watch");
 strip.hidden=false;
 tabs.innerHTML=ordered.map((ep,index)=>{
  const number=Number(ep.episode_number||index+1),active=index===currentIndex;
  return '<a class="series-episode-tab '+(active?'active':'')+'" href="watch.html?id='+encodeURIComponent(ep.id)+'" '+(active?'aria-current="page"':'')+'>EP'+number+'</a>';
 }).join("");
 const upcoming=ordered[currentIndex>=0?currentIndex+1:0];
 if(upcoming){next.hidden=false;next.textContent=currentIndex<0?"Play first episode ›":"Next episode ›";next.onclick=()=>location.href="watch.html?id="+encodeURIComponent(upcoming.id);}
 else{next.hidden=true;next.onclick=null;}
}
function renderEpisodeRows(episodes){
 const host=$("#seriesEpisodes");
 if(!episodes.length){host.innerHTML='<div class="episode-empty"><strong>No episodes published yet</strong><span>Published episodes for this series will appear here.</span></div>';return;}
 const seasons=[...new Set(episodes.map(ep=>Number(ep.season_number||1)))];
 host.innerHTML=seasons.map(season=>{
  const items=episodes.filter(ep=>Number(ep.season_number||1)===season);
  return '<section class="episode-season"><div class="episode-season-heading"><span>SEASON '+season+'</span><small>'+items.length+' '+(items.length===1?'EPISODE':'EPISODES')+'</small></div><div class="episode-season-list">'+items.map(ep=>{
   const number=String(Number(ep.episode_number||0)).padStart(2,'0');
   const name=ep.episode_title||ep.title||('Episode '+number);
   const locked=!!ep.isLocked;
   const ready=!!(ep.watchUrl||ep.videoPath);
   let safeDownloadUrl="";
   try{const u=new URL(ep.downloadUrl||"");if(["https:","http:"].includes(u.protocol))safeDownloadUrl=u.href;}catch(_){}
   const downloadOnly=!ready&&!!safeDownloadUrl;
   const status=locked?"LOCKED · "+Number(ep.priceAmount||0).toLocaleString()+" "+(ep.priceCurrency||"BIF"):ready?"READY TO WATCH":downloadOnly?"DOWNLOAD ONLY":"PLAYBACK NOT SET";
   return '<article class="episode-row"><div class="episode-thumb">'+(imageKitAsset(ep.poster)?'<img src="'+esc(imageKitAsset(ep.poster,"w-180,h-180,fo-auto,q-78"))+'" alt="" loading="lazy" decoding="async">':'<span>▶</span>')+'</div><div class="episode-info"><span class="episode-number">EPISODE '+number+'</span><strong>'+esc(name)+'</strong><small>'+esc(ep.description||'')+'</small><em class="episode-status '+(ready?'is-ready':downloadOnly?'is-download':'is-pending')+'">'+status+'</em></div><div class="episode-actions">'+(locked?'<a class="episode-watch" href="watch.html?id='+encodeURIComponent(ep.id)+'">🔒 Unlock</a>':ready?'<a class="episode-watch" href="watch.html?id='+encodeURIComponent(ep.id)+'">▶ Watch</a>':downloadOnly?'<span class="episode-unavailable">Streaming not added</span>':'<span class="episode-unavailable">Coming soon</span>')+(safeDownloadUrl?'<a class="episode-download" href="'+esc(safeDownloadUrl)+'" target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer">↓ Download</a>':ep.videoPath?'<button class="episode-download" data-episode-download="'+esc(ep.videoPath)+'" type="button">↓ Download</button>':'')+'</div></article>';
  }).join('')+'</div></section>';
 }).join('');
}
async function loadSeriesEpisodes(seriesId){
 const host=$("#seriesEpisodes");
 host.innerHTML='<div class="episode-empty"><span class="episode-loading-dot"></span><strong>Loading episodes</strong><span>Getting the latest episodes for this series…</span></div>';
 try{const episodes=await window.AgasobanuyeDB.getEpisodes(seriesId);renderEpisodeRows(episodes);return episodes;}
 catch(error){host.innerHTML='<div class="episode-empty"><strong>Episodes could not be loaded</strong><span>'+esc(error.message||'Please try again.')+'</span><button type="button" class="episode-retry" id="retryEpisodes">Try again</button></div>';const retry=$("#retryEpisodes");if(retry)retry.onclick=()=>loadSeriesEpisodes(seriesId);return [];}
}
function renderTmdbCredits(meta){
 const host=$("#tmdbCredits");if(!host)return;
 const cast=Array.isArray(meta.cast)?meta.cast:[],crew=Array.isArray(meta.crew)?meta.crew:[];
 const directors=crew.filter(x=>x.job==="Director"),writers=crew.filter(x=>["Writer","Screenplay","Story","Teleplay"].includes(x.job));
 const names=arr=>arr.map(x=>x.name).filter(Boolean).join(", "),parts=[];
 if(meta.tagline)parts.push("<p class=\"tmdb-tagline\">“"+esc(meta.tagline)+"”</p>");
 if(meta.genres?.length)parts.push("<p class=\"tmdb-production\"><b>TMDB genres</b> "+esc(meta.genres.join(", "))+"</p>");
 if(meta.release_date)parts.push("<p class=\"tmdb-production\"><b>Original release</b> "+esc(meta.release_date)+"</p>");
 if(meta.runtime)parts.push("<p class=\"tmdb-production\"><b>Runtime</b> "+esc(meta.runtime)+" minutes</p>");
 if(meta.countries?.length)parts.push("<p class=\"tmdb-production\"><b>Production countries</b> "+esc(meta.countries.join(", "))+"</p>");
 if(meta.networks?.length)parts.push("<p class=\"tmdb-production\"><b>Networks</b> "+esc(meta.networks.join(", "))+"</p>");
 if(cast.length)parts.push("<div class=\"tmdb-credit-group\"><h3>Top cast</h3><div class=\"tmdb-cast-grid\">"+cast.slice(0,12).map(p=>"<article class=\"tmdb-cast-card\"><strong>"+esc(p.name)+"</strong><span>"+esc(p.character||"Cast")+"</span></article>").join("")+"</div></div>");
 if(directors.length||writers.length)parts.push("<div class=\"tmdb-credit-line\">"+(directors.length?"<p><b>Director</b> "+esc(names(directors))+"</p>":"")+(writers.length?"<p><b>Writers</b> "+esc(names(writers))+"</p>":"")+"</div>");
 if(meta.production_companies?.length)parts.push("<p class=\"tmdb-production\"><b>Production</b> "+esc(meta.production_companies.join(", "))+"</p>");
 host.innerHTML=parts.join("");host.hidden=!parts.length;
 const section=$("#tmdbCreditsSection");if(section)section.hidden=!parts.length;
}

function updateWatchSeo(movie){
 const clean=String(movie.description||"Watch "+movie.title+" on INDUNDIFILMS.").replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim().slice(0,300);
 const canonical=location.origin+location.pathname+location.search;
 const pageTitle=String(movie.title||"Title")+" — Watch on INDUNDIFILMS";
 document.title=pageTitle;
 const set=(kind,key,value)=>{let el=document.head.querySelector('meta['+kind+'="'+key+'"]');if(!el){el=document.createElement("meta");el.setAttribute(kind,key);document.head.appendChild(el);}el.setAttribute("content",value);};
 set("name","description",clean);set("name","robots","noindex,follow");
 set("property","og:type","video.movie");set("property","og:title",pageTitle);set("property","og:description",clean);set("property","og:url",canonical);
 set("name","twitter:title",pageTitle);set("name","twitter:description",clean);
 const poster=String(movie.poster||"").trim();
 if(poster){set("property","og:image",poster);set("name","twitter:image",poster);}
 const link=document.querySelector('link[rel="canonical"]');if(link)link.href=canonical;
 const schema={ "@context":"https://schema.org","@type":movie.type==="series"?"TVSeries":movie.type==="episode"?"TVEpisode":"Movie",
   "name":String(movie.title||"Title"),"description":clean,"url":canonical,
   "image":poster||undefined,"genre":movie.genre||undefined,"inLanguage":movie.language||undefined,
   "datePublished":movie.releaseDate||undefined,"countryOfOrigin":movie.country||undefined,
   "aggregateRating":Number(movie.voteAverage)>0?{"@type":"AggregateRating","ratingValue":Number(movie.voteAverage),"bestRating":10,"ratingCount":Number(movie.voteCount)||undefined}:undefined
 };
 let ld=document.getElementById("watchStructuredData");if(!ld){ld=document.createElement("script");ld.id="watchStructuredData";ld.type="application/ld+json";document.head.appendChild(ld);}
 ld.textContent=JSON.stringify(schema);
}

async function refreshTmdbDetails(movie,meta){
 if(!movie?.tmdbId||!["movie","series"].includes(movie.type)||!window.AgasobanuyeDB?.client)return;
 try{
  const {data,error}=await window.AgasobanuyeDB.client.functions.invoke("tmdb-public-details",{body:{tmdb_id:Number(movie.tmdbId),content_type:movie.type}});
  if(error)throw error;
  if(!data?.metadata)return;
  Object.assign(meta,data.metadata);
  if(!movie.description&&meta.overview){$("#watchDescription").textContent=meta.overview;$("#watchSynopsis").textContent=meta.overview;}
  const genres=Array.isArray(meta.genres)?meta.genres:[];
  const release=meta.release_date||movie.releaseDate||"";
  $("#watchChips").innerHTML=[movie.quality,...genres.slice(0,3),movie.year,release,movie.country].filter(Boolean).map(x=>"<span>"+esc(x)+"</span>").join("");
  if(!movie.duration&&meta.runtime)$("#watchDuration").textContent="Duration: "+meta.runtime+" minutes";
  const score=Number(meta.vote_average||movie.voteAverage||movie.rating||0);
  $("#watchRating").textContent=score>0?"TMDB Rating: ★ "+score.toFixed(1)+"/10 · "+Number(meta.vote_count||movie.voteCount||0).toLocaleString()+" votes":"TMDB Rating: Not rated";
  renderTmdbCredits(meta);
  if(!movie.description&&meta.overview)updateWatchSeo({...movie,description:meta.overview});
 }catch(error){console.warn("Live TMDB details unavailable; using saved metadata:",error);}
}
async function showTitle(m){
 if(!m)return;title=m;watchlistSaved=false;const saveButton=$("#watchlistButton");if(saveButton){saveButton.textContent="♡ Save";saveButton.setAttribute("aria-pressed","false");saveButton.disabled=false;}if(window.AgasobanuyeDB?.getSession&&window.AgasobanuyeDB?.getWatchlist){(async()=>{try{const session=await window.AgasobanuyeDB.getSession();if(!session)return;const saved=await window.AgasobanuyeDB.getWatchlist();watchlistSaved=saved.map(String).includes(String(m.id));if(saveButton){saveButton.textContent=watchlistSaved?"✓ Saved":"♡ Save";saveButton.setAttribute("aria-pressed",String(watchlistSaved));}}catch(error){console.warn("Could not load saved-title state:",error);}})();}updateWatchSeo(m);
 const tmdb=m.tmdbMetadata||{};
 $("#watchTitle").textContent=m.title;const crumb=$("#watchBreadcrumbTitle");if(crumb)crumb.textContent=m.title;$("#watchDescription").textContent=m.description||tmdb.overview||"Watch this title on INDUNDIFILMS.";
 $("#watchSynopsis").textContent=m.description||tmdb.overview||"No synopsis has been added yet.";
 const kind=m.type==="series"?"SERIES":m.type==="episode"?"EPISODE":"MOVIE";
 $("#watchMeta").textContent=kind+" · "+(m.genre||"Entertainment")+" · "+(m.year||"");
 const backdrop=imageKitAsset(m.backdrop||m.poster,"w-1600,h-900,fo-auto,q-78");
  $("#watchBackdrop").style.backgroundImage=backdrop?'url("'+backdrop.replace(/["\\]/g,"")+'")':"none";
 $("#watchChips").innerHTML=[m.quality,m.genre,m.year,m.country,m.releaseDate?new Date(m.releaseDate+"T00:00:00").toLocaleDateString(): ""].filter(Boolean).map(x=>"<span>"+esc(x)+"</span>").join("");
 $("#watchLanguage").textContent="Language: "+(m.language||"Not specified");
 $("#watchDuration").textContent="Duration: "+(m.duration?m.duration+" minutes":"Not specified");
 const country=$("#watchCountry"),translator=$("#watchTranslator");if(country)country.textContent="Country: "+(m.country||"Not specified");if(translator)translator.textContent="Translator: "+(m.translator||"Not specified");
 const score=Number(m.voteAverage||m.rating||tmdb.vote_average||0);
 $("#watchRating").textContent=score>0?"TMDB Rating: ★ "+score.toFixed(1)+"/10 · "+Number(m.voteCount||tmdb.vote_count||0).toLocaleString()+" votes":"TMDB Rating: Not rated";
 renderTmdbCredits(tmdb);
 refreshTmdbDetails(m,tmdb);
 let parentSeries=null;
 if(m.type==="episode"&&m.seriesId&&window.AgasobanuyeDB?.getTitleById){
  try{parentSeries=await window.AgasobanuyeDB.getTitleById(m.seriesId);}catch(_){}
 }
 const lockedTarget=parentSeries?.isLocked?parentSeries:m;
 const isPaywalled=!!(m.isLocked||parentSeries?.isLocked);
 const gate=$("#contentPurchaseGate");
 if(gate){
  gate.hidden=true;
  if(isPaywalled&&window.AgasobanuyeDB?.getContentPurchaseStatus){
   let access={signedIn:false,approved:false,pending:false};
   try{access=await window.AgasobanuyeDB.getContentPurchaseStatus(m.id,parentSeries?.id||null);}catch(error){console.warn("Purchase status unavailable:",error);}
   if(!access.approved){
    gate.hidden=false;
    $("#purchaseGatePrice").textContent=Number(lockedTarget.priceAmount||0).toLocaleString()+" "+(lockedTarget.priceCurrency||"BIF");
    $("#purchaseGateDescription").textContent=access.pending?"Your request is recorded. Send your payment reference to INDUNDIFILMS on WhatsApp; an administrator will verify it before access is unlocked.":"Sign in or create a free account, submit your access request, then contact INDUNDIFILMS on WhatsApp for payment instructions. Your title unlocks permanently after an administrator verifies your payment.";
    const request=$("#requestContentPurchase"),wa=$("#purchaseGateWhatsApp"),status=$("#purchaseGateMessage");
    request.textContent=access.pending?"Request pending":"Request payment";
    request.disabled=!!access.pending;
    wa.hidden=!access.pending;
    const message="Hello INDUNDIFILMS, I want access to "+lockedTarget.title+" for "+Number(lockedTarget.priceAmount||0).toLocaleString()+" "+(lockedTarget.priceCurrency||"BIF")+". My account email is: ";
    wa.href="https://wa.me/25767443807?text="+encodeURIComponent(message);
    request.onclick=async()=>{
     if(!window.AgasobanuyeDB?.getSession){status.textContent="Please sign in to request access.";return;}
     try{
      const session=await window.AgasobanuyeDB.getSession();
      if(!session){status.textContent="Sign in or create an account first.";window.AgasobanuyeAuth?.open();return;}
      request.disabled=true;status.textContent="Submitting your request…";
      await window.AgasobanuyeDB.requestContentPurchase({id:lockedTarget.id,title:lockedTarget.title,priceAmount:lockedTarget.priceAmount,priceCurrency:lockedTarget.priceCurrency,paymentReference:$("#purchaseGateReference")?.value||""});
      status.textContent="Request submitted. Contact the admin on WhatsApp and send your payment reference. Access opens after admin approval.";
      wa.hidden=false;request.textContent="Request submitted";
     }catch(error){status.textContent=error.message||"Could not submit request.";request.disabled=false;}
    };
    $("#watchPlayer").innerHTML='<div class="player-placeholder"><div class="play-large">🔒</div><h2>Paid access required</h2><p>Complete payment and wait for admin approval to unlock this title.</p></div>';
    $("#watchNowButton").hidden=true;$("#movieDownloadButton").hidden=true;
    $("#moviePartsSection").hidden=true;$("#movieDownloadsSection").hidden=true;
    $("#seriesEpisodesSection").hidden=true;$("#seriesEpisodeStrip").hidden=true;
    $("#commentsSection").hidden=false;await loadComments();return;
   }
  }
 }
 $("#watchNowButton").hidden=false;
 const dl=$("#movieDownloadButton");dl.hidden=true;dl.removeAttribute("href");dl.removeAttribute("download");
 const downloadsSection=$("#movieDownloadsSection"),downloadsList=$("#movieDownloadsList");
 if(downloadsSection&&downloadsList){downloadsSection.hidden=true;downloadsList.replaceChildren();if(m.type==="movie"&&window.AgasobanuyeDB?.configured){try{const links=await window.AgasobanuyeDB.getMovieDownloadLinks(m.id);const safe=links.filter(item=>{try{return ["https:","http:"].includes(new URL(item.url).protocol)}catch(_){return false}});if(safe.length){downloadsList.innerHTML=safe.map(item=>'<a class="movie-download-option" href="'+esc(item.url)+'" target="_blank" rel="noopener noreferrer"><span>↓</span><strong>'+esc(item.label||"Download")+'</strong></a>').join("");downloadsSection.hidden=false;}}catch(error){console.warn("Additional downloads unavailable:",error);}}}
 $("#seriesEpisodesSection").hidden=m.type!=="series";
 $("#commentsSection").hidden=false;
 if(m.type==="series"){
  document.body.classList.add("is-series-episode-watch");
  $("#watchPlayer").innerHTML='<div class="player-placeholder"><div class="play-large">▣</div><h2>Choose an episode</h2><p>Select an episode below to start watching.</p></div>';
  const episodes=await loadSeriesEpisodes(m.id);
  renderSeriesEpisodeStrip(episodes,{id:""});
  await loadComments();return;
 }
 if(m.downloadUrl){dl.href=m.downloadUrl;dl.hidden=false;dl.target="_blank";dl.rel="noopener noreferrer"}
 let movieParts=[];
 if(m.type==="movie"&&window.AgasobanuyeDB?.configured){try{movieParts=await window.AgasobanuyeDB.getMovieParts(m.id)}catch(error){console.warn("Movie parts could not be loaded:",error)}}
 const partsSection=$("#moviePartsSection"),partsList=$("#moviePartsList");
 if(partsSection)partsSection.hidden=!movieParts.length;
 if(partsList)partsList.innerHTML=movieParts.map((part,index)=>{const canDownload=!!(part.download_url||part.video_path);return '<div class="movie-part-item"><button type="button" class="movie-part-button '+(index===0?'active':'')+'" data-movie-part="'+index+'"><span>'+esc(part.part_label)+'</span><small>'+(index===0?'Now playing':'Play part')+'</small></button><a class="movie-part-download '+(canDownload?'':'is-disabled')+'" data-part-download="'+index+'" '+(part.download_url?'href="'+esc(part.download_url)+'" target="_blank" rel="noopener noreferrer"':'href="#" aria-disabled="'+(!canDownload)+'"')+' download><span aria-hidden="true">↓</span> Download '+esc(part.part_label)+'</a></div>';}).join("");
 if(movieParts.length){
  const playPart=async index=>{
   const part=movieParts[index];if(!part)return;
   partsList.querySelectorAll(".movie-part-button").forEach((button,i)=>{button.classList.toggle("active",i===index);button.querySelector("small").textContent=i===index?"Now playing":"Play part"});
   try{
    if(part.watch_url){if(!mountCustomPlayer(part.watch_url))throw new Error("This part has an invalid watch URL.");const activeVideo=$("#watchPlayer video");if(activeVideo)activeVideo.addEventListener("ended",()=>{if(index+1<movieParts.length)playPart(index+1)});}
    else if(part.video_path){const playUrl=await window.AgasobanuyeDB.getVideoUrl(part.video_path);if(!mountCustomPlayer(playUrl,String(title?.id||id)+":part:"+String(part.id||index)))throw new Error("This uploaded part has an invalid playback URL.");const v=$("#watchPlayer video");if(v)v.addEventListener("ended",()=>{if(index+1<movieParts.length)playPart(index+1)});}
    else throw new Error("No watch URL or uploaded video is available for this part.");
    dl.hidden=true;dl.removeAttribute("href");
   }
   catch(error){const p=$("#watchPlayer .player-placeholder");if(p){p.querySelector("h2").textContent="This part is not available";p.querySelector("p").textContent=error.message||"Please try again."}else{const note=document.createElement("p");note.className="player-error-note";note.textContent=error.message||"Please try again.";$("#watchPlayer").append(note);}}
  };
  partsList.onclick=async e=>{const download=e.target.closest("[data-part-download]");if(download){e.preventDefault();const index=Number(download.dataset.partDownload),part=movieParts[index];if(!part)return;if(part.download_url){window.open(part.download_url,"_blank","noopener,noreferrer");return;}if(part.video_path){try{download.classList.add("is-loading");const url=await window.AgasobanuyeDB.getVideoUrl(part.video_path,true);window.open(url,"_blank","noopener,noreferrer");}catch(error){const note=document.createElement("p");note.className="player-error-note";note.textContent=error.message||"Download is unavailable.";partsList.appendChild(note);}finally{download.classList.remove("is-loading");}}return;}const button=e.target.closest("[data-movie-part]");if(button)playPart(Number(button.dataset.moviePart));};
  await playPart(0);
 }else if(m.watchUrl&&mountCustomPlayer(m.watchUrl)){await loadComments();return;
 }else if(m.videoPath&&window.AgasobanuyeDB?.configured){
  try{const [playUrl,downloadUrl]=await Promise.all([window.AgasobanuyeDB.getVideoUrl(m.videoPath),window.AgasobanuyeDB.getVideoUrl(m.videoPath,true)]);if(!mountCustomPlayer(playUrl,m.id))throw new Error("The uploaded video URL is invalid.");if(!m.downloadUrl){dl.href=downloadUrl;dl.hidden=false;dl.setAttribute("download","")}}
  catch(e){const p=$("#watchPlayer .player-placeholder");if(p){p.querySelector("h2").textContent="Video is not available right now";p.querySelector("p").textContent=e.message||"Please contact support."}}
 }else if(m.trailerUrl){const p=document.createElement("p");p.textContent="A trailer is available, but full playback requires an authorized video file.";const placeholder=$("#watchPlayer").querySelector(".player-placeholder");if(placeholder)placeholder.appendChild(p)}
 await loadComments();
}
function renderRelated(){
 const current=String(title?.id||"");
 const categories=String(title?.genre||"").split(/[,/&|]/).map(x=>x.trim().toLowerCase()).filter(Boolean);
 let related=allTitles.filter(x=>x.type!=="episode"&&x.type!=="series"&&String(x.id)!==current);
 if(categories.length){const matched=related.filter(x=>String(x.genre||"").split(/[,/&|]/).some(g=>categories.some(c=>g.trim().toLowerCase()===c||g.trim().toLowerCase().includes(c))));related=[...matched,...related.filter(x=>!matched.includes(x))]}
 related=related.slice(0,8);
 const host=$("#relatedRow");
 if(!host)return;
 host.innerHTML=related.map(m=>'<article class="watch-recommendation-card" data-id="'+esc(m.id)+'" tabindex="0" role="button" aria-label="Watch '+esc(m.title)+'"><div class="watch-recommendation-poster"><img src="'+esc(imageKitAsset(m.poster)||"assets/indundi-official-logo.svg")+'" alt="" loading="lazy" decoding="async"><span class="watch-recommendation-genre">'+esc((m.genre||"Movie").split(/[,/&|]/)[0])+'</span><span class="watch-recommendation-year">'+esc(m.year||"")+'</span>'+(Number(m.partsCount||0)>1?'<span class="watch-recommendation-parts">'+Number(m.partsCount)+' parts</span>':'')+'</div><div class="watch-recommendation-info"><strong>'+esc(m.title)+'</strong><small>'+esc(m.language||"INDUNDIFILMS")+'</small></div></article>').join("")||'<p class="comments-empty">More titles will appear here as the catalogue grows.</p>';
 const openCard=c=>{if(!c)return;const m=allTitles.find(x=>String(x.id)===c.dataset.id);if(m){sessionStorage.setItem("agasobanuyeSelectedTitle",JSON.stringify(m));location.href="watch.html?id="+encodeURIComponent(m.slug||m.id)}};
 host.onclick=e=>openCard(e.target.closest("[data-id]"));
 host.onkeydown=e=>{if((e.key==="Enter"||e.key===" ")&&e.target.matches("[data-id]")){e.preventDefault();openCard(e.target)}};
}
$("#commentForm").addEventListener("submit",async e=>{e.preventDefault();const input=$("#commentInput"),name=$("#commentName"),button=e.currentTarget.querySelector("button[type=submit]"),message=$("#commentMessage"),body=input.value.trim(),author=name.value.trim();if(!body||!author)return;button.disabled=true;message.textContent="Posting…";try{await window.AgasobanuyeDB.addComment(commentTarget(title),author,body);input.value="";message.textContent="Your comment has been posted.";await loadComments()}catch(err){message.textContent=err.message||"Could not post your comment."}finally{button.disabled=false}});
$("#commentsList").addEventListener("click",async e=>{const b=e.target.closest("[data-delete-comment]");if(!b)return;if(!confirm("Delete your comment?"))return;try{await window.AgasobanuyeDB.removeComment(b.dataset.deleteComment);await loadComments()}catch(err){alert(err.message)}});
$("#seriesEpisodes").addEventListener("click",async e=>{const b=e.target.closest("[data-episode-download]");if(!b)return;const old=b.textContent;b.disabled=true;b.textContent="Preparing…";try{const url=await window.AgasobanuyeDB.getVideoUrl(b.dataset.episodeDownload,true);const a=document.createElement("a");a.href=url;a.download="";a.rel="noopener";document.body.appendChild(a);a.click();a.remove()}catch(err){alert(err.message||"Download unavailable")}finally{b.disabled=false;b.textContent=old}});
$("#watchNowButton").onclick=()=>{$("#watchPlayer").scrollIntoView({behavior:"smooth",block:"center"});const media=$("#watchPlayer video, #watchPlayer iframe");if(media)media.focus?.()};
$("#watchlistButton").onclick=async()=>{const button=$("#watchlistButton");if(!window.AgasobanuyeDB?.configured||!title?.id){alert("Sign in and connect your account to save titles.");return}button.disabled=true;try{watchlistSaved=await window.AgasobanuyeDB.toggleWatchlist(title.id,watchlistSaved);button.textContent=watchlistSaved?"✓ Saved":"♡ Save";button.setAttribute("aria-pressed",String(watchlistSaved));}catch(e){alert(e.message||"Please sign in to update saved titles.");}finally{button.disabled=false;}};
$("#shareTitleButton").onclick=async()=>{
 const shareData={title:title?.title||$("#watchTitle").textContent,text:"Watch "+(title?.title||"this title")+" on INDUNDIFILMS",url:location.href};
 const button=$("#shareTitleButton");
 try{
  if(navigator.share)await navigator.share(shareData);
  else if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(shareData.url);button.textContent="Link copied";setTimeout(()=>{button.textContent="Share";},1800);}
  else{const field=document.createElement("textarea");field.value=shareData.url;field.style.position="fixed";field.style.opacity="0";document.body.appendChild(field);field.select();document.execCommand("copy");field.remove();button.textContent="Link copied";setTimeout(()=>{button.textContent="Share";},1800);}
 }catch(error){if(error.name!=="AbortError")alert("Could not share this title. Please copy the page link.");}
};
async function init(){
 if(!window.AgasobanuyeDB?.configured){if(title)await showTitle(title);return}
 try{
  const rows=await window.AgasobanuyeDB.getMovies();allTitles=rows||[];
  let found=allTitles.find(m=>String(m.id)===id||String(m.slug)===id);
  // Catalogue rows intentionally omit private playback fields. Always hydrate the
  // selected record through the protected playback RPC, even when it was found
  // in the public catalogue cache; otherwise cards can open a watch page with no
  // video source attached.
  if(id){
   try{
    const hydrated=await window.AgasobanuyeDB.getTitleById(id);
    if(hydrated)found={...(found||{}),...hydrated};
   }catch(playbackError){
    console.warn("Protected playback details could not be loaded:",playbackError);
   }
  }
  if(found){
   await showTitle(found);
   if(found.type==="episode"&&found.seriesId){
    const parent=allTitles.find(x=>String(x.id)===String(found.seriesId));
    if(parent){
     $("#seriesEpisodesSection").hidden=false;
     const episodes=await loadSeriesEpisodes(parent.id);
     renderSeriesEpisodeStrip(episodes,found);
    }
   }
  }else if(title&&String(title.id)===id){
   // A session-cached title is display metadata only; playback still requires
   // a successful protected lookup above.
   await showTitle(title);
  }else $("#watchTitle").textContent="Title not found";
  renderRelated();
 }catch(e){console.error("Watch page:",e);if(title)await showTitle(title);else $("#watchTitle").textContent="Unable to load this title"}
}
init();
