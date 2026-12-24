// Legacy homepage hash links now open their dedicated pages.
const legacyPages = {"#movies":"movies.html","#series":"series.html","#favorite":"favorite.html","#vip":"vip.html"};
if (location.pathname.endsWith("/") && legacyPages[location.hash]) location.replace(legacyPages[location.hash]);
// INDUNDIFILMS homepage catalogue
// Demo entries are text-only until real titles and ImageKit artwork are added.
let movies = [];
let featuredHeroIndex = 0;
let featuredHeroItems = [];
let featuredHeroTimer = null;
let featuredHeroPaused = false;
let activeFilter = "All";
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

function renderFeaturedHero() {
  const hero = $("#featuredHero");
  if (!hero) return;
  const candidates = movies.filter(movie => movie && movie.id != null && movie.poster && imageKitURL(movie.poster));
  featuredHeroItems = candidates.slice(0, 7);
  if (!featuredHeroItems.length) {
    hero.hidden = true;
    if (featuredHeroTimer) { clearInterval(featuredHeroTimer); featuredHeroTimer = null; }
    return;
  }
  hero.hidden = false;
  featuredHeroIndex = Math.min(featuredHeroIndex, featuredHeroItems.length - 1);
  const movie = featuredHeroItems[featuredHeroIndex];
  const title = String(movie.title || "Featured title");
  const image = imageKitURL(movie.poster, "w-1920,h-1080,fo-auto,q-86");
  const description = String(movie.description || movie.overview || movie.synopsis || "").trim();
  const genre = String(movie.genre || (movie.type === "series" ? "SERIES" : "MOVIE")).split(/[,/&|]/)[0].trim();
  const meta = [movie.type === "series" ? "SERIES" : "MOVIE", genre, movie.year, movie.rating || movie.voteAverage ? "★ " + (movie.rating || movie.voteAverage) : ""].filter(Boolean);
  $("#featuredHeroBackdrop").style.backgroundImage = 'url("' + image.replace(/["\\\n\r]/g, "") + '")';
  $("#featuredHeroMeta").textContent = meta.join("  ·  ");
  $("#featuredHeroTitle").textContent = title;
  $("#featuredHeroDescription").textContent = description || "Discover this title and more stories on INDUNDIFILMS.";
  $("#featuredHeroCount").textContent = String(featuredHeroIndex + 1).padStart(2,"0") + " / " + String(featuredHeroItems.length).padStart(2,"0");
  $("#featuredHeroDots").innerHTML = featuredHeroItems.map((item,index) =>
    '<button type="button" data-featured-index="' + index + '" aria-label="Show featured title ' + (index + 1) + '" aria-current="' + (index === featuredHeroIndex ? "true" : "false") + '"></button>'
  ).join("");
  const watch = $("#featuredHeroWatch"), info = $("#featuredHeroInfo");
  watch.dataset.featuredId = String(movie.id);
  info.dataset.featuredId = String(movie.id);
  hero.style.setProperty("--if-hero-progress", "0%");
  hero.classList.remove("is-changing");
  void hero.offsetWidth;
  hero.classList.add("is-changing");
  if (!featuredHeroTimer && featuredHeroItems.length > 1 && !featuredHeroPaused) {
    featuredHeroTimer = window.setInterval(() => {
      if (document.hidden || window.matchMedia("(prefers-reduced-motion: reduce)").matches || hero.matches(":hover")) return;
      showFeaturedHero(featuredHeroIndex + 1);
    }, 6500);
  }
}
function showFeaturedHero(index) {
  if (!featuredHeroItems.length) return;
  featuredHeroIndex = (index + featuredHeroItems.length) % featuredHeroItems.length;
  renderFeaturedHero();
}
function stopFeaturedHero() {
  featuredHeroPaused = true;
  if (featuredHeroTimer) { clearInterval(featuredHeroTimer); featuredHeroTimer = null; }
  const button = $("#featuredHeroPause");
  if (button) { button.textContent = "▶"; button.setAttribute("aria-label","Resume featured rotation"); button.setAttribute("aria-pressed","true"); }
}
function startFeaturedHero() {
  featuredHeroPaused = false;
  const button = $("#featuredHeroPause");
  if (button) { button.textContent = "Ⅱ"; button.setAttribute("aria-label","Pause featured rotation"); button.setAttribute("aria-pressed","false"); }
  if (featuredHeroItems.length > 1 && !featuredHeroTimer) {
    featuredHeroTimer = window.setInterval(() => {
      if (document.hidden || window.matchMedia("(prefers-reduced-motion: reduce)").matches || $("#featuredHero")?.matches(":hover")) return;
      showFeaturedHero(featuredHeroIndex + 1);
    }, 6500);
  }
}
function renderRows() {
  renderFeaturedHero();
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

function applyFilter(category) {
  activeFilter = category;
  document.querySelectorAll(".filter-chip").forEach(button =>
    button.classList.toggle("selected", button.dataset.filter === category)
  );
  const target = category === "All" ? $("#latest") : document.getElementById("genre-" + category.toLowerCase());
  (target || $("#movies")).scrollIntoView({behavior:"smooth"});
  renderRows();
}

$("#featuredHeroPrev")?.addEventListener("click", () => showFeaturedHero(featuredHeroIndex - 1));
$("#featuredHeroNext")?.addEventListener("click", () => showFeaturedHero(featuredHeroIndex + 1));
$("#featuredHeroPause")?.addEventListener("click", () => featuredHeroPaused ? startFeaturedHero() : stopFeaturedHero());
$("#featuredHeroDots")?.addEventListener("click", event => {
  const dot = event.target.closest("[data-featured-index]");
  if (dot) showFeaturedHero(Number(dot.dataset.featuredIndex));
});
$("#featuredHeroWatch")?.addEventListener("click", () => {
  const movie = featuredHeroItems.find(item => String(item.id) === $("#featuredHeroWatch").dataset.featuredId);
  if (movie) openWatch(movie);
});
$("#featuredHeroInfo")?.addEventListener("click", () => {
  const movie = featuredHeroItems.find(item => String(item.id) === $("#featuredHeroInfo").dataset.featuredId);
  if (movie) openWatch(movie);
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) {
    if (featuredHeroTimer) { clearInterval(featuredHeroTimer); featuredHeroTimer = null; }
  } else if (!featuredHeroPaused && featuredHeroItems.length > 1) startFeaturedHero();
});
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
window.addEventListener("hashchange", () => {
  const hash = location.hash || "#home";
  document.querySelectorAll(".top-links a,.mobile-bottom-nav a").forEach(link => link.classList.toggle("active", link.getAttribute("href") === hash));
});

if (window.AgasobanuyeDB?.configured) {
  window.AgasobanuyeDB.getMovies().then(rows => {
    movies = Array.isArray(rows) ? rows : [];
    renderRows();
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
        renderRows();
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
