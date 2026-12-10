// Legacy homepage hash links now open their dedicated pages.
const legacyPages = {"#movies":"movies.html","#series":"series.html","#favorite":"favorite.html","#vip":"vip.html"};
if (location.pathname.endsWith("/") && legacyPages[location.hash]) location.replace(legacyPages[location.hash]);
// INDUNDIFILMS homepage catalogue
// Demo entries are text-only until real titles and ImageKit artwork are added.
let movies = [];
let activeFilter = "All";
let featuredIndex = 0;
let featurePaused = false;
const SAVED_KEY = "agasobanuye257-favorites";
let savedIds = new Set();
try { savedIds = new Set(JSON.parse(localStorage.getItem(SAVED_KEY) || "[]").map(String)); } catch (_) {}
const $ = selector => document.querySelector(selector);

function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  })[char]);
}

// Only display artwork hosted by ImageKit. TMDB is used for metadata, not images.
function imageKitURL(value, transform = "w-420,h-630,fo-auto,q-82") {
  if (!value) return "";
  try {
    const url = new URL(value, window.location.href);
    const config = window.INDUNDIFILMS_CONFIG || {};
    const endpoint = config.imagekitUrlEndpoint || "";
    const endpointHost = endpoint ? new URL(endpoint).hostname : "";
    const allowed = url.protocol === "https:" &&
      (url.hostname === "ik.imagekit.io" || url.hostname.endsWith(".imagekit.io") ||
       (endpointHost && url.hostname === endpointHost));
    if (!allowed) return "";
    if (!url.searchParams.has("tr")) url.searchParams.set("tr", transform);
    return url.href;
  } catch (_) {
    return "";
  }
}

function card(movie) {
  const poster = imageKitURL(movie.poster);
  const title = escapeHTML(movie.title || "Untitled");
  const genreText = String(movie.genre || "MOVIE").split(/[,/&|]/)[0].trim() || "MOVIE";
  const genre = escapeHTML(genreText);
  const year = escapeHTML(movie.year || "—");
  const rating = escapeHTML(movie.rating || movie.voteAverage || "—");
  const translatorName = String(movie.translator || "").trim();
  const translated = !!translatorName;
  const translator = escapeHTML(translatorName);
  const newEpisode = movie.type === "series" && !!movie.hasNewEpisode;
  const artwork = poster
    ? '<img src="' + escapeHTML(poster) + '" alt="' + title + ' poster" loading="lazy" decoding="async">'
    : '<div class="poster-placeholder" aria-hidden="true"><span>INDUNDIFILMS</span></div>';
  const isSaved = savedIds.has(String(movie.id));
  const accessBadge = movie.isLocked ? '<span class="poster-access-badge">🔒 ' + Number(movie.priceAmount||0).toLocaleString() + ' ' + escapeHTML(movie.priceCurrency||"BIF") + '</span>' : "";
  return '<article class="poster-card" data-id="' + escapeHTML(movie.id) +
    '" tabindex="0" role="button" aria-label="Open ' + title + '">' +
    '<div class="poster-image">' + artwork +
    '<div class="poster-top-badges"><span class="poster-label">' + genre + '</span><span class="poster-year-badge">' + year + '</span>' + accessBadge + '</div>' +
    (newEpisode ? '<span class="new-episode-badge">NEW EP</span>' : '') +
    '<button class="favorite-toggle' + (isSaved ? ' is-saved' : '') + '" data-favorite-id="' + escapeHTML(movie.id) +
    '" type="button" aria-label="' + (isSaved ? 'Remove from' : 'Add to') + ' favorites" aria-pressed="' + isSaved + '">♥</button>' +
    '<div class="poster-card-overlay"><h3>' + title + '</h3>' +
    (translated ? '<div class="poster-translator"><span class="translator-mark" aria-hidden="true">AG</span><span>' + translator + '</span></div>' : '') +
    '</div></div><div class="poster-info"><div class="poster-meta"><span>' + genre + ' · ' + year +
    '</span><span>★ ' + rating + '</span></div></div></article>';
}

const HOME_CATEGORIES = ["Action", "Drama", "Animation", "Erotic", "Romance", "Horror", "Comedy", "HighSchool", "Others"];

function genreMatches(movie, category) {
  const genres = String(movie.genre || "").split(/[,/&|]/).map(value => value.trim().toLowerCase()).filter(Boolean);
  if (category === "Others") return !genres.some(value => HOME_CATEGORIES.slice(0, 8).some(name => name.toLowerCase() === value));
  return genres.includes(category.toLowerCase()) || genres.some(value => value.includes(category.toLowerCase()));
}

function renderRows() {
  const query = ($("#searchInput").value || "").trim().toLowerCase();
  $("#latestRow").innerHTML = movies.slice(0, 6).map(card).join("") || '<p class="empty-state">No movies have been published yet. New titles will appear here.</p>';
  const brRw = movies.filter(movie => /rwanda|burundi/i.test(String(movie.country || "")));
  const brRwRow = $("#brRwRow");
  if (brRwRow) brRwRow.innerHTML = brRw.length ? brRw.slice(0, 8).map(card).join("") : '<p class="empty-state">Burundian and Rwandan titles will appear here when published with Production Country set to Burundi or Rwanda.</p>';
  const series = movies.filter(movie => movie.type === "series").sort((a,b) => String(b.latestEpisodeAt || b.createdAt || "").localeCompare(String(a.latestEpisodeAt || a.createdAt || "")));
  $("#seriesRow").innerHTML = series.length
    ? series.slice(0, 6).map(card).join("")
    : '<p class="empty-state">Series will appear here when added in Admin Studio.</p>';
  HOME_CATEGORIES.forEach(category => {
    const row = document.getElementById("category-row-" + category.toLowerCase());
    if (!row) return;
    const matches = movies.filter(movie => genreMatches(movie, category));
    row.innerHTML = matches.length ? matches.slice(0, 6).map(card).join("") :
      '<p class="empty-state">No ' + escapeHTML(category.toLowerCase()) + ' titles published yet.</p>';
  });
  renderFavorites();
}

function persistFavorites() {
  try { localStorage.setItem(SAVED_KEY, JSON.stringify([...savedIds])); } catch (_) {}
}
function renderFavorites() {
  const row = $("#favoriteRow");
  if (!row) return;
  const saved = movies.filter(movie => savedIds.has(String(movie.id)));
  $("#savedCount").textContent = saved.length + (saved.length === 1 ? " saved" : " saved");
  row.innerHTML = saved.length ? saved.map(card).join("") :
    '<p class="empty-state">No favorites yet. Tap the heart on a movie or series to save it here.</p>';
}
async function toggleFavorite(id) {
  const key = String(id);
  const wasSaved = savedIds.has(key);
  if (wasSaved) savedIds.delete(key); else savedIds.add(key);
  persistFavorites();
  renderRows();
  try {
    if (window.AgasobanuyeDB?.configured) {
      const session = await window.AgasobanuyeDB.getSession();
      if (session) await window.AgasobanuyeDB.toggleWatchlist(id, wasSaved);
    }
  } catch (error) {
    console.warn("Cloud favorites sync:", error);
  }
}
function openWatch(movie) {
  try { sessionStorage.setItem("agasobanuyeSelectedTitle", JSON.stringify(movie)); } catch (_) {}
  location.href = "watch.html?id=" + encodeURIComponent(movie.slug || movie.id);
}

function renderFeature() {
  const titleNode = $("#featureTitle");
  const descriptionNode = $("#featureDescription");
  const tagsNode = $("#featureTags");
  const stackNode = $("#heroCoverStack");
  const progressNode = $("#heroProgress");
  const countNode = $("#heroCount");
  if (!movies.length) {
    if (titleNode) titleNode.textContent = "Discover your next favourite story";
    if (descriptionNode) descriptionNode.textContent = "New movies and series will appear here as soon as they are published.";
    if (tagsNode) tagsNode.innerHTML = "<span>INDUNDIFILMS</span><span>Movies & Series</span>";
    if (stackNode) stackNode.innerHTML = '<div class="hero-stack-empty">INDUNDIFILMS</div>';
    if (progressNode) progressNode.innerHTML = "";
    if (countNode) countNode.textContent = "00 / 00";
    const timerFill = $("#heroTimerFill");
    if (timerFill) timerFill.style.width = "0%";
    return;
  }

  const heroMovies = [...movies].sort((a,b) => { const fresh = item => Math.max(Date.parse(item.createdAt || "") || 0, Date.parse(item.latestEpisodeAt || "") || 0); return fresh(b)-fresh(a); }).slice(0, 10);
  const total = heroMovies.length;
  featuredIndex = ((featuredIndex % total) + total) % total;
  const movie = heroMovies[featuredIndex];
  const hero = $("#featureHero");
  if (hero) hero.classList.add("hero-changing");

  if (titleNode) titleNode.textContent = movie.title || "Discover your next favourite";
  if (descriptionNode) descriptionNode.textContent = movie.description || "Discover this title on INDUNDIFILMS.";
  if (tagsNode) tagsNode.innerHTML =
    "<span>" + escapeHTML(movie.genre || (movie.type === "series" ? "Series" : "Movie")) +
    "</span><span>" + escapeHTML(movie.year || "—") + "</span>";

  if (stackNode) {
    const offsets = [-4,-3,-2,-1,0,1,2,3,4];
    stackNode.innerHTML = offsets.map(offset => {
      const index = (featuredIndex + offset + total) % total;
      const item = heroMovies[index];
      const distance = Math.abs(offset);
      const src = imageKitURL(item.poster, offset === 0 ? "w-720,h-1080,fo-auto,q-88" : "w-420,h-630,fo-auto,q-82");
      const scale = Math.max(.72, 1 - distance * .055).toFixed(3);
      const opacity = Math.max(.34, 1 - distance * .145).toFixed(3);
      return '<button class="hero-stack-card' + (offset === 0 ? ' is-current' : '') +
        '" type="button" data-hero-index="' + index + '" style="--offset:' + offset +
        ';--x:' + (offset * 4.8) + 'vw;--rotation:' + (offset * -2.2) + 'deg;--scale:' + scale + ';--opacity:' + opacity + ';--distance:' + distance + ';--layer:' + (20-distance) + ';--brightness:' + (1-distance*.08).toFixed(3) +
        '" aria-label="Show ' + escapeHTML(item.title || "title") + '"' +
        (offset === 0 ? ' aria-current="true"' : '') + '>' +
        (src ? '<img src="' + escapeHTML(src) + '" alt="' + escapeHTML(item.title || "Movie poster") +
        '" loading="' + (offset === 0 ? 'eager' : 'lazy') + '"' +
        (offset === 0 ? ' fetchpriority="high"' : '') + ' decoding="async">' :
        '<span class="hero-stack-fallback">INDUNDIFILMS</span>') +
        '</button>';
    }).join("");
    stackNode.querySelectorAll("[data-hero-index]").forEach(button => {
      button.addEventListener("click", () => {
        const nextIndex = Number(button.dataset.heroIndex);
        if (Number.isInteger(nextIndex)) {
          featuredIndex = nextIndex;
          renderFeature();
        }
      });
    });
  }

  const watchLink = $("#featureWatch");
  const detailsLink = $("#featureDetails");
  if (watchLink) watchLink.onclick = event => { event.preventDefault(); openWatch(movie); };
  if (detailsLink) detailsLink.onclick = event => { event.preventDefault(); openWatch(movie); };
  if (countNode) countNode.textContent = String(featuredIndex + 1).padStart(2, "0") +
    " / " + String(total).padStart(2, "0");
  if (progressNode) progressNode.innerHTML = heroMovies.map((item, index) =>
    '<button type="button" data-hero-index="' + index + '" class="' +
    (index === featuredIndex ? 'is-active' : '') +
    '" aria-label="Show featured title ' + (index + 1) + '"></button>'
  ).join("");
  if (progressNode) progressNode.querySelectorAll("[data-hero-index]").forEach(button => {
    button.addEventListener("click", () => {
      featuredIndex = Number(button.dataset.heroIndex) || 0;
      renderFeature();
    });
  });
  const timerFill = $("#heroTimerFill");
  if (timerFill) { timerFill.style.animation = "none"; timerFill.style.width = "0%"; void timerFill.offsetWidth; timerFill.style.animation = featurePaused ? "none" : "heroTimerRun 4s linear forwards"; }
  if (hero) window.setTimeout(() => hero.classList.remove("hero-changing"), 500);
}
function advanceFeature(direction = 1) {
  const total = Math.min(movies.length, 10);
  if (total < 2) return;
  featuredIndex = (featuredIndex + direction + total) % total;
  renderFeature();
}

function applyFilter(category) {
  activeFilter = category;
  document.querySelectorAll(".filter-chip").forEach(button =>
    button.classList.toggle("selected", button.dataset.filter === category)
  );
  const target = category === "All" ? $("#latest") : document.getElementById("genre-" + category.toLowerCase());
  (target || $("#movies")).scrollIntoView({behavior:"smooth"});
  renderRows();
}

document.addEventListener("click", event => {
  const favoriteButton = event.target.closest("[data-favorite-id]");
  if (favoriteButton) {
    event.preventDefault();
    event.stopPropagation();
    toggleFavorite(favoriteButton.dataset.favoriteId);
    return;
  }
  const navLink = event.target.closest(".top-links a");
  if (navLink) $(".top-links").classList.remove("menu-open");
  const cardElement = event.target.closest(".poster-card");
  if (cardElement) {
    const movie = movies.find(item => String(item.id) === cardElement.dataset.id);
    if (movie) openWatch(movie);
  }
  const category = event.target.closest("[data-category]");
  if (category) applyFilter(category.dataset.category);
});

document.addEventListener("keydown", event => {
  if ((event.key === "Enter" || event.key === " ") && event.target.matches(".poster-card")) {
    event.preventDefault();
    const movie = movies.find(item => String(item.id) === event.target.dataset.id);
    if (movie) openWatch(movie);
  }
});

const searchInput = $("#searchInput");
if (searchInput) searchInput.addEventListener("input", renderRows);
const heroPrev = $("#heroPrev");
const heroNext = $("#heroNext");
const heroPause = $("#heroPause");
if (heroPrev) heroPrev.onclick = () => advanceFeature(-1);
if (heroNext) heroNext.onclick = () => advanceFeature(1);
if (heroPause) heroPause.onclick = () => {
  featurePaused = !featurePaused;
  const button = $("#heroPause");
  if (button) {
    button.textContent = featurePaused ? "▶" : "Ⅱ";
    button.setAttribute("aria-label", featurePaused ? "Resume slideshow" : "Pause slideshow");
    button.setAttribute("aria-pressed", String(featurePaused));
  }
  const timerFill = $("#heroTimerFill");
  if (timerFill) {
    timerFill.style.animation = "none";
    if (!featurePaused) { void timerFill.offsetWidth; timerFill.style.animation = "heroTimerRun 4s linear forwards"; }
  }
};
// Shared responsive navigation behavior is handled by js/header.js.
$("#savedTop").onclick = () => { location.href = "favorite.html"; };
$("#backTop").onclick = () => window.scrollTo({top:0, behavior:"smooth"});
const yearNode = $("#year");
if (yearNode) yearNode.textContent = new Date().getFullYear();
$("#newsletterForm").onsubmit = async event => {
  event.preventDefault();
  const form=event.currentTarget, input=form.querySelector('input[type="email"]');
  const button=form.querySelector('button[type="submit"],button');
  const email=String(input?.value||"").trim().toLowerCase();
  const status=$("#newsletterMessage");
  if(!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(email)){status.textContent="Enter a valid email address.";return;}
  const client=window.AgasobanuyeDB?.client;
  if(!client){status.textContent="Subscriptions are temporarily unavailable. Please try again later.";return;}
  if(button)button.disabled=true;
  status.textContent="Adding your email…";
  try{
    const {error}=await client.from("newsletter_subscribers").insert({email});
    if(error?.code==="23505"){status.textContent="This email is already on the update list.";return;}
    if(error)throw error;
    status.textContent="You're subscribed. Thanks for joining the INDUNDIFILMS update list.";
    form.reset();
  }catch(error){
    console.error("Newsletter subscription:",error);
    status.textContent="We couldn't save your subscription. Please try again.";
  }finally{if(button)button.disabled=false;}
};

renderRows();
renderFeature();
// Auto-rotate featured titles like a streaming-service hero carousel.
window.setInterval(() => {
  // Respect an explicit pause, hidden tabs and the visitor's reduced-motion preference.
  const reduceMotion = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
  if (featurePaused || document.hidden || reduceMotion) return;
  advanceFeature(1);
}, 4000);
window.addEventListener("hashchange", () => {
  const hash = location.hash || "#home";
  document.querySelectorAll(".top-links a,.mobile-bottom-nav a").forEach(link => link.classList.toggle("active", link.getAttribute("href") === hash));
});

if (window.AgasobanuyeDB?.configured) {
  window.AgasobanuyeDB.getMovies().then(rows => {
    movies = Array.isArray(rows) ? rows : [];
    renderRows();
    renderFeature();
    window.AgasobanuyeDB.getSession().then(session => {
      if (session) window.AgasobanuyeDB.getWatchlist().then(ids => {
        savedIds = new Set([...savedIds, ...ids.map(String)]); persistFavorites(); renderRows();
      }).catch(error => console.warn("Watchlist sync:", error));
    }).catch(() => {});
  }).catch(error => console.error("Catalogue:", error));
}


// Keep the public homepage catalogue synchronized for guests without manual reloads.
if(window.AgasobanuyeDB?.configured){
  let catalogueRefreshTimer=null,lastCatalogueRefresh=0,refreshInFlight=false;
  const refreshPublicCatalogue=async()=>{
    if(document.hidden||refreshInFlight)return;
    const now=Date.now();
    if(now-lastCatalogueRefresh<5000)return;
    refreshInFlight=true;
    try{
      const rows=await window.AgasobanuyeDB.getMovies(true);
      if(Array.isArray(rows)){
        movies=rows;
        featuredIndex=Math.min(featuredIndex,Math.max(0,Math.min(movies.length,10)-1));
        renderRows();
        renderFeature();
      }
      lastCatalogueRefresh=Date.now();
    }catch(error){console.warn("Automatic homepage refresh:",error);}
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
