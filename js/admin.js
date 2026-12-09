(function () {
  const $ = s => document.querySelector(s);
  const adminStorageKey = "agasobanuye257-admin-auth";
  // Admin auth is isolated from public-site sign-in and cleared on every page load.
  try { window.sessionStorage.removeItem(adminStorageKey); } catch (_) {}
  const config = window.AGASOBANUYE257_CONFIG || {};
  const adminClient = window.supabase && config.supabaseUrl && config.supabaseAnonKey
    ? window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey, {
        auth: {
          storage: window.sessionStorage,
          storageKey: adminStorageKey,
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true
        }
      })
    : null;
  const state = { catalogue: [], editing: null, session: null, selectedSeries: null, categories: [], translators: [], announcements: [], tmdbResults: [], tmdbMetadata: null, vipMembers: [] };
  const db = () => adminClient || window.AgasobanuyeDB?.client;
  const msg = (node, value, error=false) => { node.textContent=value; node.classList.toggle("error",error); };
  const esc = value => String(value ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const slugify = value => String(value||"").toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"").slice(0,190);
  const normalizeTitle = value => String(value||"").normalize("NFKC").trim().replace(/\s+/g," ").toLocaleLowerCase();
  const findDuplicateTitle = (title,excludeId=null) => state.catalogue.find(item=>item.id!==excludeId&&normalizeTitle(item.title)===normalizeTitle(title));
  const ownerEmail = "mrhawk2007@gmail.com";

  async function searchTmdb(event) {
    event.preventDefault();
    const query=$("#tmdbQuery").value.trim();
    if(query.length<2){msg($("#tmdbSearchMessage"),"Enter at least two characters to search.",true);return;}
    const button=$("#tmdbSearchButton");button.disabled=true;
    msg($("#tmdbSearchMessage"),"Searching TMDB...");
    $("#tmdbSearchResults").innerHTML="";
    try{
      const {data,error}=await db().functions.invoke("tmdb-search",{body:{query}});
      if(error)throw error;
      if(data?.error)throw new Error(data.error);
      state.tmdbResults=Array.isArray(data?.results)?data.results:[];
      $("#tmdbSearchResults").innerHTML=state.tmdbResults.map((item,index)=>{
        const kind=item.content_type==="series"?"Series":"Movie";
        const meta=[kind,item.release_year||"Year unknown",item.vote_average?"★ "+Number(item.vote_average).toFixed(1):"No rating"].join(" · ");
        return '<article class="tmdb-result"><div class="tmdb-result-copy"><strong>'+esc(item.title||"Untitled")+'</strong><small>'+esc(meta)+'</small><p>'+esc(item.synopsis||"No synopsis available.")+'</p></div><button class="admin-button subtle" type="button" data-tmdb-select="'+index+'">Use details</button></article>';
      }).join("")||'<p class="admin-hint">No matching movies or series found.</p>';
      msg($("#tmdbSearchMessage"),state.tmdbResults.length+" TMDB result(s). Choose one to fill the editor.");
    }catch(error){msg($("#tmdbSearchMessage"),error.message||"TMDB search failed.",true);}
    finally{button.disabled=false;}
  }

  async function chooseTmdbResult(index) {
    const item=state.tmdbResults[Number(index)];
    if(!item)return;
    resetEditor();
    msg($("#tmdbSearchMessage"),"Fetching full TMDB details, cast and crew...");
    try{
      const {data,error}=await db().functions.invoke("tmdb-search",{body:{tmdb_id:item.tmdb_id,content_type:item.content_type,details:true}});
      if(error)throw error;
      if(data?.error)throw new Error(data.error);
      state.tmdbMetadata=data.metadata||null;
    }catch(error){
      state.tmdbMetadata=null;
      msg($("#tmdbSearchMessage"),"Basic details loaded; full credits could not be fetched: "+(error.message||"Try again."),true);
    }
    $("#contentType").value=item.content_type==="series"?"series":"movie";
    $("#contentTitle").value=item.title||"";
    $("#contentSlug").value=slugify(item.title||"");
    $("#contentSlug").dataset.edited="true";
    $("#contentSynopsis").value=state.tmdbMetadata?.overview||item.synopsis||"";
    $("#contentYear").value=item.release_year||"";
    if(state.tmdbMetadata?.genres?.length)$("#contentGenre").value=state.tmdbMetadata.genres[0];
    if(state.tmdbMetadata?.runtime)$("#contentDuration").value=state.tmdbMetadata.runtime;
    $("#contentTmdbMetadata").value=JSON.stringify(state.tmdbMetadata||{});
    $("#contentTmdbId").value=item.tmdb_id||"";
    $("#contentTmdbVoteAverage").value=Number(item.vote_average)||"";
    $("#contentTmdbVoteCount").value=Number(item.vote_count)||"";
    updateTypeFields();
    msg($("#tmdbSearchMessage"),state.tmdbMetadata?"Full TMDB details added, including rating, genres and available cast/crew. Add your authorized artwork and video before publishing.":"Basic TMDB details added. Full credits were unavailable; you can retry the selection.");
    openEditor();
  }


  async function requireAdmin() {
    if (!db()) throw new Error("Supabase is not configured. Check the public Supabase configuration.");
    const {data:{session},error}=await db().auth.getSession();
    if(error) throw error;
    if(!session) return false;
    const {data:profile,error:profileError}=await db().from("profiles").select("is_admin").eq("id",session.user.id).maybeSingle();
    if(profileError) throw new Error("Admin profile check failed: "+profileError.message);
    if(profile?.is_admin!==true) throw new Error("This signed-in account does not have administrator permission.");
    state.session=session;document.body.classList.remove("admin-readonly");
    $("#adminEmail").textContent=session.user.email||"Administrator";
    $("#sidebarUser").textContent=(session.user.email||"admin").split("@")[0];$("#sidebarEmail").textContent=session.user.email||"";
    $("#dashboardDate").textContent=new Intl.DateTimeFormat("en",{weekday:"long",month:"long",day:"numeric",year:"numeric"}).format(new Date());
    $("#loginPanel").hidden=true;$("#studioPanel").hidden=false;$("#signOutButton").hidden=false;
    if((session.user.email||"").toLowerCase()===ownerEmail){$("#adminManagementPanel").hidden=false;$("#adminAccessDenied").hidden=true;await loadAdmins();}else{$("#adminAccessDenied").hidden=false;}
    await loadCatalogue();
    await loadCategories();
    await loadTranslators();
    await loadAnnouncements();
    await loadVipMembers();
    await loadPurchaseRequests();
    return true;
  }

  function updateTypeFields() {
    const type=$("#contentType").value, episode=type==="episode";
    $("#seriesPickerWrap").hidden=!episode;
    $("#seasonWrap").hidden=!episode;
    $("#episodeWrap").hidden=!episode;
    $("#playbackFields").hidden=type!=="movie";
    $("#moviePartsSection").hidden=type!=="movie";
    $("#durationWrap").hidden=type==="series";
    $("#artworkFields").hidden=episode;
    $("#editorHeading").textContent=state.editing?"Edit "+type:"Add "+(type==="episode"?"episode":type==="series"?"new series":"new movie");
    
  }

  async function populateSeries() {
    const select=$("#seriesPicker"), selected=select.value;
    const series=state.catalogue.filter(x=>x.content_type==="series");
    select.innerHTML='<option value="">Select a series</option>'+series.map(s=>'<option value="'+esc(s.id)+'">'+esc(s.title)+'</option>').join("");
    if(selected && series.some(s=>s.id===selected)) select.value=selected;
  }

  async function loadCatalogue() {
    msg($("#catalogueMessage"),"Loading catalogue...");
    const {data,error}=await db().from("movies").select("id,title,slug,synopsis,genre,release_year,release_date,production_country,translator,quality,thumbnail_url,poster_url,backdrop_url,imagekit_file_id,backdrop_imagekit_file_id,video_path,download_url,trailer_url,duration_minutes,language,featured,published,content_type,series_id,season_number,episode_number,episode_title,watch_url,is_locked,price_amount,price_currency,created_at").order("created_at",{ascending:false}).limit(5000);
    if(error) throw error;
    state.catalogue=data||[];
    $("#statMovies").textContent=state.catalogue.filter(x=>x.content_type==="movie"||!x.content_type).length;
    $("#statSeries").textContent=state.catalogue.filter(x=>x.content_type==="series").length;
    $("#statEpisodes").textContent=state.catalogue.filter(x=>x.content_type==="episode").length;
    $("#statPublished").textContent=state.catalogue.filter(x=>x.published).length;
    await populateSeries();renderCatalogue();renderSeriesCatalogue();renderRecentMovies();
    $("#analyticsMovies").textContent=$("#statMovies").textContent;$("#analyticsSeries").textContent=$("#statSeries").textContent;$("#analyticsEpisodes").textContent=$("#statEpisodes").textContent;$("#analyticsPublished").textContent=$("#statPublished").textContent;
    $("#analyticsSummary").textContent=state.catalogue.length+" content records loaded directly from your Supabase database.";
    msg($("#catalogueMessage"),"");
  }

  async function loadPurchaseRequests(){
    const host=$("#contentPurchaseRequests");if(!host||!state.session)return;
    const {data,error}=await db().from("content_purchase_requests").select("id,user_id,customer_email,content_id,content_title,price_amount,price_currency,payment_reference,status,created_at").order("created_at",{ascending:false}).limit(300);
    if(error)throw error;
    host.innerHTML=(data||[]).length?(data||[]).map(x=>'<article class="catalogue-item"><div class="catalogue-copy"><strong>'+esc(x.content_title)+'</strong><small>'+esc(x.customer_email||x.user_id)+' · '+esc(Number(x.price_amount).toLocaleString())+' '+esc(x.price_currency)+' · '+esc(x.payment_reference||"No reference")+' · '+esc(new Date(x.created_at).toLocaleString())+'</small><span class="status-pill '+(x.status==="approved"?"published":"")+'">'+esc(x.status.toUpperCase())+'</span></div><div class="catalogue-actions">'+(x.status==="pending"?'<button class="admin-button primary" data-purchase-approve="'+esc(x.id)+'">Approve</button><button class="admin-button danger" data-purchase-reject="'+esc(x.id)+'">Reject</button>':'')+'</div></article>').join(""):'<p class="admin-hint">No content payment requests yet.</p>';
  }
  async function loadVipMembers(){
    msg($("#vipMessage"),"Loading VIP members...");
    const {data,error}=await db().rpc("admin_studio_list_vip_members");
    if(error)throw error;
    state.vipMembers=Array.isArray(data)?data:[];
    renderVipMembers();
    msg($("#vipMessage"),"");
  }
  function renderVipMembers(){
    const query=($("#vipSearch")?.value||"").trim().toLowerCase();
    const rows=state.vipMembers.filter(x=>!query||String(x.email||"").toLowerCase().includes(query));
    const host=$("#vipMembersList");
    if(!rows.length){host.innerHTML='<p class="admin-hint">No VIP members match this search yet.</p>';return;}
    host.innerHTML=rows.map(member=>{
      const expired=member.status!=="active"||new Date(member.expires_at).getTime()<=Date.now();
      const remaining=expired?0:Math.max(1,Math.ceil((new Date(member.expires_at).getTime()-Date.now())/86400000));
      const status=expired?(member.status==="revoked"?"Revoked":"Expired"):"Active · "+remaining+" day(s) left";
      return '<article class="catalogue-item"><div class="catalogue-copy"><strong>'+esc(member.email||"Unknown account")+'</strong><small>'+esc((member.plan||"custom").toUpperCase())+' · '+Number(member.days_granted||0)+' days granted · Expires '+esc(new Date(member.expires_at).toLocaleString())+'</small><span class="status-pill '+(!expired?"published":"")+'">'+esc(status)+'</span><small>Payment: '+esc(member.payment_method||"—")+(member.payment_reference?" · Ref: "+esc(member.payment_reference):"")+'</small></div><div class="catalogue-actions"><button class="admin-button subtle" type="button" data-vip-extend="7" data-vip-email="'+esc(member.email||"")+'">＋ 7 days</button><button class="admin-button subtle" type="button" data-vip-extend="30" data-vip-email="'+esc(member.email||"")+'">＋ 30 days</button>'+(member.status==="revoked"||expired?'':'<button class="admin-button danger" type="button" data-vip-revoke="'+esc(member.email||"")+'">Revoke</button>')+'</div></article>';
    }).join("");
  }
  async function grantVip(email,plan,days,paymentMethod,paymentReference,notes){
    const {data,error}=await db().rpc("admin_studio_grant_vip",{
      target_email:email,plan_name:plan,days_to_add:Number(days),
      payment_method_name:paymentMethod||"whatsapp_manual",
      payment_ref:paymentReference||null,admin_notes:notes||null
    });
    if(error)throw error;
    return data;
  }

  function renderCatalogue() {
    const query=$("#catalogueSearch").value.trim().toLowerCase(), type=$("#catalogueType").value;
    const seriesById=new Map(state.catalogue.filter(x=>x.content_type==="series").map(x=>[x.id,x.title]));
    const rows=state.catalogue.filter(m=>(type==="all"||m.content_type===type||(!m.content_type&&type==="movie"))&&(!query||[m.title,m.genre,m.slug].join(" ").toLowerCase().includes(query)));
    $("#catalogueList").innerHTML=rows.length?rows.map(m=>{
      const kind=m.content_type||"movie", extra=kind==="episode"?"Season "+m.season_number+" · Episode "+m.episode_number+" · "+(seriesById.get(m.series_id)||"Series"):kind.toUpperCase();
      const poster=m.poster_url||m.thumbnail_url||m.backdrop_url||"";
      const image=poster?'<img class="admin-card-poster" src="'+esc(poster)+'" alt="" loading="lazy">':'<div class="admin-card-poster admin-card-poster-empty"><span>INF</span></div>';
      const price=m.is_locked?'Locked · '+Number(m.price_amount||0).toLocaleString()+' '+(m.price_currency||'BIF'):'Free';
      return '<article class="catalogue-item admin-content-card">'+image+'<div class="catalogue-copy"><div class="admin-card-topline"><span class="admin-kind">'+esc(kind)+'</span><span class="status-pill '+(m.published?"published":"")+'">'+(m.published?"Published":"Draft")+'</span></div><strong>'+esc(m.title)+'</strong><small>'+esc(extra)+' · '+esc(m.release_year||"Year not set")+(state.publicReadOnly?"":(m.video_path?" · Video ready":" · No video"))+'</small><span class="admin-price-line '+(m.is_locked?"is-locked":"")+'">'+(m.is_locked?"🔒 ":"") + esc(price)+'</span></div><div class="catalogue-actions">'+(state.publicReadOnly?'':'<button class="admin-button subtle" data-action="lock" data-id="'+esc(m.id)+'" type="button">'+(m.is_locked?'Unlock':'Lock')+'</button><button class="admin-button subtle" data-action="edit" data-id="'+esc(m.id)+'" type="button">Edit</button><button class="admin-button subtle" data-action="publish" data-id="'+esc(m.id)+'" type="button">'+(m.published?"Unpublish":"Publish")+'</button><button class="admin-button danger" data-action="delete" data-id="'+esc(m.id)+'" type="button">Delete</button>')+'</div></article>';
    }).join(""):'<div class="admin-empty-state"><strong>No matching titles</strong><span>Try another search or add new content to your library.</span></div>';
  }


  function renderRecentMovies(){
    const rows=state.catalogue.filter(x=>(x.content_type||"movie")==="movie").slice(0,6);
    $("#recentMovies").innerHTML=rows.length?rows.map(m=>'<tr><td><strong>'+esc(m.title)+'</strong></td><td>'+esc(m.genre||"—")+'</td><td>'+esc(m.created_at?new Date(m.created_at).toLocaleDateString():"—")+'</td><td><span class="status-pill '+(m.published?"published":"")+'">'+(m.published?"Active":"Draft")+'</span></td><td><button class="admin-button subtle" data-recent-edit="'+esc(m.id)+'">Open control</button></td></tr>').join(""):'<tr><td colspan="5">No movies have been added yet.</td></tr>';
  }
  function renderSeriesCatalogue(){
    const rows=state.catalogue.filter(x=>x.content_type==="series");
    $("#seriesCatalogueList").innerHTML=rows.length?rows.map(item=>{const n=state.catalogue.filter(e=>e.content_type==="episode"&&e.series_id===item.id).length,poster=item.poster_url||item.thumbnail_url||item.backdrop_url||"";const image=poster?'<img class="admin-card-poster" src="'+esc(poster)+'" alt="" loading="lazy">':'<div class="admin-card-poster admin-card-poster-empty"><span>INF</span></div>';return '<article class="catalogue-item admin-content-card">'+image+'<div class="catalogue-copy"><div class="admin-card-topline"><span class="admin-kind">SERIES</span><span class="status-pill '+(item.published?"published":"")+'">'+(item.published?"Published":"Draft")+'</span></div><strong>'+esc(item.title)+'</strong><small>'+esc(item.genre||"Series")+' · '+n+' episodes</small></div><div class="catalogue-actions"><button class="admin-button primary" data-open-series="'+esc(item.id)+'">Episodes · '+n+'</button><button class="admin-button subtle" data-edit-series="'+esc(item.id)+'">Edit</button></div></article>'}).join(""):'<div class="admin-empty-state"><strong>No series yet</strong><span>Add a series to start organizing episodes.</span></div>';
    const picker=$("#bulkSeriesPicker");if(picker){const old=picker.value;picker.innerHTML='<option value="">Choose series</option>'+rows.map(s=>'<option value="'+esc(s.id)+'">'+esc(s.title)+'</option>').join("");if(rows.some(s=>s.id===old))picker.value=old;}
  }
  function openSeriesManager(id){
    const series=state.catalogue.find(x=>x.id===id&&x.content_type==="series");if(!series)return;
    state.selectedSeries=series;$("#episodeManagerTitle").textContent=series.title+" — Episodes";
    const episodes=state.catalogue.filter(x=>x.content_type==="episode"&&x.series_id===id).sort((a,b)=>(a.season_number-b.season_number)||(a.episode_number-b.episode_number));
    $("#seriesEpisodeList").innerHTML=episodes.length?episodes.map(ep=>{const poster=ep.thumbnail_url||ep.poster_url||"";const image=poster?'<img class="admin-card-poster admin-episode-poster" src="'+esc(poster)+'" alt="" loading="lazy">':'<div class="admin-card-poster admin-card-poster-empty admin-episode-poster"><span>EP '+esc(ep.episode_number)+'</span></div>';return '<article class="catalogue-item admin-content-card admin-episode-card">'+image+'<div class="catalogue-copy"><div class="admin-card-topline"><span class="admin-kind">S'+esc(ep.season_number)+' · E'+esc(ep.episode_number)+'</span><span class="status-pill '+(ep.published?"published":"")+'">'+(ep.published?"Published":"Draft")+'</span></div><strong>'+esc(ep.episode_title||ep.title)+'</strong><small>'+(ep.video_path?"Video uploaded":"Download-only / no video")+'</small></div><div class="catalogue-actions"><button class="admin-button subtle" data-edit-episode="'+esc(ep.id)+'">Edit</button><button class="admin-button subtle" data-toggle-episode="'+esc(ep.id)+'">'+(ep.published?"Unpublish":"Publish")+'</button><button class="admin-button danger" data-delete-episode="'+esc(ep.id)+'">Delete</button></div></article>'}).join(""):'<div class="admin-empty-state"><strong>No episodes yet</strong><span>Add episodes or use the bulk episode uploader.</span></div>';
    $("#seriesEpisodeManager").hidden=false;$("#seriesEpisodeManager").scrollIntoView({behavior:"smooth",block:"start"});
  }
  async function loadCategories(){
    const {data,error}=await db().from("site_categories").select("id,name,slug,description,is_active,sort_order").order("sort_order").order("name");
    if(error){msg($("#categoryMessage"),"Categories unavailable: "+error.message,true);return;}
    state.categories=data||[];const genre=$("#contentGenre"),selectedGenre=genre.value;genre.innerHTML=state.categories.map(x=>"<option value=\""+esc(x.name)+"\">"+esc(x.name)+"</option>").join("")||"<option>Others</option>";if(state.categories.some(x=>x.name===selectedGenre))genre.value=selectedGenre;$("#categoryList").innerHTML=state.categories.map(x=>'<article class="catalogue-item"><div class="catalogue-copy"><strong>'+esc(x.name)+'</strong><small>'+esc(x.description||x.slug)+'</small></div><div class="catalogue-actions"><span class="status-pill '+(x.is_active?"published":"")+'">'+(x.is_active?"Active":"Hidden")+'</span><button class="admin-button subtle" data-category-toggle="'+esc(x.id)+'">'+(x.is_active?"Hide":"Activate")+'</button><button class="admin-button danger" data-category-delete="'+esc(x.id)+'">Delete</button></div></article>').join("")||'<p class="admin-hint">No categories yet.</p>';
  }
  function resetTranslatorForm(){ $("#translatorForm").reset(); $("#translatorId").value=""; $("#translatorOrder").value="0"; $("#translatorActive").checked=true; $("#translatorSave").textContent="Save translator"; }
  async function loadTranslators(){
    const {data,error}=await db().from("site_translators").select("id,name,languages,bio,contact_url,sort_order,is_active").order("sort_order").order("name");
    if(error){msg($("#translatorMessage"),"Translators unavailable: "+error.message,true);return;}
    state.translators=data||[];
    $("#translatorList").innerHTML=state.translators.map(x=>'<article class="catalogue-item"><div class="catalogue-copy"><strong>'+esc(x.name)+'</strong><small>'+esc(x.languages||"Languages not specified")+(x.bio?" · "+esc(x.bio):"")+'</small></div><div class="catalogue-actions"><span class="status-pill '+(x.is_active?"published":"")+'">'+(x.is_active?"Active":"Hidden")+'</span><button class="admin-button subtle" type="button" data-translator-edit="'+esc(x.id)+'">Edit</button><button class="admin-button subtle" type="button" data-translator-toggle="'+esc(x.id)+'">'+(x.is_active?"Hide":"Activate")+'</button><button class="admin-button danger" type="button" data-translator-delete="'+esc(x.id)+'">Delete</button></div></article>').join("")||'<p class="admin-hint">No translators have been added.</p>';
  }
  function resetAnnouncementForm(){ $("#announcementForm").reset(); $("#announcementId").value=""; $("#announcementTone").value="info"; $("#announcementActive").checked=true; $("#announcementSave").textContent="Save announcement"; }
  async function loadAnnouncements(){
    const {data,error}=await db().from("site_announcements").select("id,title,message,tone,is_active,starts_at,ends_at,created_at").order("created_at",{ascending:false});
    if(error){msg($("#announcementMessage"),"Announcements unavailable: "+error.message,true);return;}
    state.announcements=data||[];
    $("#announcementList").innerHTML=state.announcements.map(x=>'<article class="catalogue-item"><div class="catalogue-copy"><strong>'+esc(x.title)+'</strong><small>'+esc(x.message)+' · '+esc(x.tone)+' · '+(x.is_active?"Published":"Hidden")+'</small></div><div class="catalogue-actions"><button class="admin-button subtle" type="button" data-announcement-edit="'+esc(x.id)+'">Edit</button><button class="admin-button subtle" type="button" data-announcement-toggle="'+esc(x.id)+'">'+(x.is_active?"Unpublish":"Publish")+'</button><button class="admin-button danger" type="button" data-announcement-delete="'+esc(x.id)+'">Delete</button></div></article>').join("")||'<p class="admin-hint">No announcements have been created.</p>';
  }
  function toLocalInput(value){if(!value)return"";const d=new Date(value);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16);}
  function toIso(value){return value?new Date(value).toISOString():null;}
  function createBulkEpisodeRow(values={}){
    const wrap=document.createElement("article");
    wrap.className="bulk-episode-row";
    wrap.dataset.bulkEpisodeRow="";
    const number=values.episodeNo||($("#bulkEpisodeRows").children.length+1);
    wrap.innerHTML=`
      <div class="bulk-episode-row-head"><strong>Episode ${number}</strong><button type="button" class="admin-button danger" data-remove-bulk-episode>Remove</button></div>
      <div class="bulk-episode-fields">
        <label>Season Number *<input type="number" min="1" step="1" data-ep-season value="${values.season||$("#bulkSeason").value||1}" required></label>
        <label>Episode Number *<input type="number" min="1" step="1" data-ep-number value="${values.episodeNo||number}" required></label>
        <label class="full-field">Episode Title (optional)<input type="text" maxlength="180" data-ep-title placeholder="Leave empty to use Ep number" value="${esc(values.title||"")}"></label>
        <label>Duration (minutes)<input type="number" min="1" max="1000" data-ep-duration value="${values.duration||""}" placeholder="e.g. 42"></label>
        <label class="full-field">Video File (optional)<input type="file" accept="video/*" data-ep-file><small>Optional. You can publish this episode using its Download URL only.</small></label>
        <label class="full-field">Thumbnail URL<input type="url" inputmode="url" data-ep-thumbnail placeholder="https://example.com/thumbnail.jpg" value="${esc(values.thumbnail||"")}"></label>
        <label class="full-field">Episode Watch URL<input type="text" inputmode="url" data-ep-watch placeholder="Optional custom watch URL" value="${esc(values.watch||"")}"></label>
        <label class="full-field">Episode Download URL *<input type="url" inputmode="url" data-ep-download required placeholder="https://example.com/download" value="${esc(values.download||"")}"></label>
        <label class="full-field">Description<textarea rows="2" maxlength="5000" data-ep-description placeholder="Optional episode description">${esc(values.description||"")}</textarea></label>
      </div><p class="bulk-episode-status" data-ep-status>Pending</p>`;
    $("#bulkEpisodeRows").appendChild(wrap);
    return wrap;
  }
  function addEpisodeFilesToQueue(files){
    const selected=Array.from(files||[]).filter(file=>file.type.startsWith("video/"));
    if(!selected.length)return;
    const startNumber=Math.max(1,Number($("#bulkEpisodeStart").value)||1);
    let rows=Array.from($("#bulkEpisodeRows").querySelectorAll("[data-bulk-episode-row]"));
    selected.forEach((file,index)=>{
      const base=file.name.replace(/\.[^.]+$/,"").replace(/[_-]+/g," ").trim();
      let row=rows.find(item=>!item.querySelector("[data-ep-title]").value.trim()&&!item.querySelector("[data-ep-file]").files.length&&!item.querySelector("[data-ep-download]").value.trim()&&!item.querySelector("[data-ep-watch]").value.trim());
      if(!row){
        const number=startNumber+rows.length;
        row=createBulkEpisodeRow({episodeNo:number,title:base,season:Number($("#bulkSeason").value)||1});
        rows.push(row);
      }else{
        row.querySelector("[data-ep-title]").value=base;
      }
      const input=row.querySelector("[data-ep-file]");
      try{const transfer=new DataTransfer();transfer.items.add(file);input.files=transfer.files;}catch(_){}
      row.querySelector("[data-ep-status]").textContent="Ready · "+file.name+" · add the required download URL";
    });
    const summary=$("#bulkQueueSummary");
    if(summary)summary.textContent=selected.length+" file(s) added · "+rows.length+" episode rows in queue.";
  }
  function setBulkUploadMode(){
    const episode=$("#bulkType").value==="episode";
    $("#bulkSeriesWrap").hidden=!episode;$("#bulkSeasonWrap").hidden=!episode;
    $("#bulkMovieFilesWrap").hidden=episode;$("#bulkFiles").required=!episode;
    $("#bulkEpisodeBuilder").hidden=!episode;
    if(episode&&!$("#bulkEpisodeRows").children.length)for(let i=0;i<10;i++)createBulkEpisodeRow({episodeNo:i+1});
  }
  async function bulkUploadEpisodes(button,progress,seriesId){
    const all=Array.from($("#bulkEpisodeRows").querySelectorAll("[data-bulk-episode-row]"));
    const rows=all.filter(row=>{
      const get=selector=>row.querySelector(selector);
      return get("[data-ep-title]").value.trim()||get("[data-ep-file]").files.length||
        get("[data-ep-download]").value.trim()||get("[data-ep-watch]").value.trim();
    });
    if(!rows.length)throw new Error("Add an episode and enter its required Download URL.");
    const tasks=rows.map((row,index)=>{
      const value=selector=>row.querySelector(selector);
      const file=value("[data-ep-file]").files[0]||null;
      const season=Number(value("[data-ep-season]").value),episodeNo=Number(value("[data-ep-number]").value);
      const enteredTitle=value("[data-ep-title]").value.trim();
      if(!season||season<1||!Number.isInteger(season)||!episodeNo||episodeNo<1||!Number.isInteger(episodeNo))
        throw new Error("Enter a valid season number and episode number for row "+(index+1)+".");
      const title=enteredTitle||("Ep"+episodeNo);
      if(file&&!file.type.startsWith("video/"))throw new Error("Episode row "+(index+1)+" must contain a valid video file.");
      const watch=value("[data-ep-watch]").value.trim(),download=value("[data-ep-download]").value.trim(),thumbnail=value("[data-ep-thumbnail]").value.trim();
      const validUrl=(url,relative=false)=>{if(!url)return true;try{const u=new URL(url,location.href);return ["http:","https:"].includes(u.protocol)&&(relative?url.startsWith("/")||url.startsWith("./")||/^https?:\/\//i.test(url):/^https?:\/\//i.test(url));}catch(_){return false;}};
      if(!download)throw new Error("Download URL is required for episode row "+(index+1)+".");
      if(!validUrl(watch,true)||!validUrl(download)||!validUrl(thumbnail))throw new Error("Check the URL fields in episode row "+(index+1)+".");
      return {row,file,title,season,episodeNo,watch,download,thumbnail,duration:Number(value("[data-ep-duration]").value)||null,description:value("[data-ep-description]").value.trim()};
    });
    button.disabled=true;progress.innerHTML="";
    let next=0,done=0,failed=0;
    const worker=async()=>{
      while(true){
        const index=next++;if(index>=tasks.length)return;
        const task=tasks[index],status=task.row.querySelector("[data-ep-status]");
        try{
          const slug=slugify(task.title)+"-s"+task.season+"e"+task.episodeNo+"-"+Date.now().toString(36)+"-"+index;
          const duplicate=findDuplicateTitle(task.title);
          if(duplicate)throw new Error("Duplicate title already exists: "+duplicate.title);
          let path=null;
          if(task.file){status.textContent="Uploading video…";path=await uploadVideo(task.file,"episode",slug,status);}
          else status.textContent="No video file selected — saving download-only episode…";
          status.textContent="Saving episode details…";
          const record={title:task.title,slug,content_type:"episode",genre:$("#bulkGenre").value,release_year:$("#bulkYear").value?Number($("#bulkYear").value):null,language:$("#bulkLanguage").value.trim()||"Kinyarwanda",video_path:path,thumbnail_url:task.thumbnail||null,watch_url:task.watch||null,download_url:task.download,duration_minutes:task.duration,synopsis:task.description||null,featured:false,published:true,created_by:state.session.user.id,series_id:seriesId,season_number:task.season,episode_number:task.episodeNo,episode_title:task.title};
          const {error}=await db().from("movies").insert(record);
          if(error)throw error;
          done++;task.row.classList.add("success");status.textContent=path?"Video uploaded and episode published":"Download-only episode published";
        }catch(error){failed++;task.row.classList.add("failed");status.textContent="Failed: "+(error.message||"Upload failed");}
      }
    };
    const concurrency=Math.min(10,tasks.length);
    msg($("#bulkMessage"),"Saving "+tasks.length+" episode(s), up to "+concurrency+" at a time…");
    await Promise.all(Array.from({length:concurrency},worker));
    await loadCatalogue();showView("series");openSeriesManager(seriesId);
    msg($("#bulkMessage"),"Episode save complete: "+done+" successful, "+failed+" failed.",failed>0);
    button.disabled=false;
  }

  async function bulkUpload(e){
    e.preventDefault();
    const type=$("#bulkType").value,seriesId=$("#bulkSeriesPicker").value;
    const button=$("#bulkUploadButton"),progress=$("#bulkProgress");
    if(type==="episode"){
      if(!seriesId){msg($("#bulkMessage"),"Choose the series first.",true);return;}
      try{await bulkUploadEpisodes(button,progress,seriesId);}catch(error){msg($("#bulkMessage"),error.message||"Could not start episode uploads.",true);button.disabled=false;}
      return;
    }
    const files=Array.from($("#bulkFiles").files||[]);
    if(!files.length){msg($("#bulkMessage"),"Select at least one video file.",true);return;}
    button.disabled=true;progress.innerHTML="";
    const rows=files.map((file,i)=>{
      const base=file.name.replace(/\.[^.]+$/,"").replace(/[_-]+/g," ").trim(),title=base;
      const row=document.createElement("div");row.className="bulk-progress-row";row.textContent=(i+1)+"/"+files.length+" · "+title+" — waiting";progress.appendChild(row);
      return {file,index:i,base,title,row};
    });
    let next=0,done=0,failed=0;
    const worker=async()=>{while(true){
      const taskIndex=next++;if(taskIndex>=rows.length)return;
      const task=rows[taskIndex],{file,index,base,title,row}=task,slug=slugify(base)+"-"+Date.now().toString(36)+"-"+index;
      try{
        row.textContent=(index+1)+"/"+files.length+" · "+title+" — preparing upload…";
        const duplicate=findDuplicateTitle(title);if(duplicate)throw new Error("Duplicate title: already exists as \""+duplicate.title+"\".");
        if(!file.type.startsWith("video/"))throw new Error("Not a video file");
        const path=await uploadVideo(file,"movie",slug,row);
        const record={title,slug,content_type:"movie",genre:$("#bulkGenre").value,release_year:$("#bulkYear").value?Number($("#bulkYear").value):null,language:$("#bulkLanguage").value.trim()||"Kinyarwanda",video_path:path,download_url:null,featured:false,published:true,created_by:state.session.user.id};
        const {error}=await db().from("movies").insert(record);if(error)throw error;
        done++;row.classList.add("success");row.textContent=(index+1)+"/"+files.length+" · "+title+" — uploaded successfully";
      }catch(error){failed++;row.classList.add("failed");row.textContent=(index+1)+"/"+files.length+" · "+title+" — "+(error.message||"Upload failed");}
    }};
    const workerCount=Math.min(10,rows.length);msg($("#bulkMessage"),"Uploading "+files.length+" movie(s), up to "+workerCount+" concurrent transfers…");
    await Promise.all(Array.from({length:workerCount},worker));await loadCatalogue();
    msg($("#bulkMessage"),"Bulk upload finished: "+done+" successful, "+failed+" failed.",failed>0);button.disabled=false;
  }


  function addMovieDownloadRow(item={}){
    const wrap=document.createElement("div");wrap.className="admin-dynamic-row movie-download-row";
    wrap.innerHTML='<div class="admin-dynamic-row-head"><strong>Download option</strong><button type="button" class="admin-button danger" data-remove-dynamic>Remove</button></div><div class="admin-dynamic-fields"><label>Button label<input type="text" maxlength="80" data-download-label placeholder="e.g. 1080p · Server 1" value="'+esc(item.label||"")+'"></label><label>Download URL *<input type="url" data-download-url required placeholder="https://..." value="'+esc(item.url||"")+'"></label></div>';
    $("#movieDownloadRows").appendChild(wrap);return wrap;
  }
  function addMoviePartRow(item={}){
    const count=$("#moviePartRows").querySelectorAll(".movie-part-row").length;
    if(count>=5){msg($("#saveMessage"),"A movie can have a maximum of 5 parts.",true);return null;}
    const label=item.part_label||("Part "+String.fromCharCode(65+count));
    const wrap=document.createElement("div");wrap.className="admin-dynamic-row movie-part-row";
    wrap.innerHTML='<div class="admin-dynamic-row-head"><strong>'+esc(label)+'</strong><button type="button" class="admin-button danger" data-remove-dynamic>Remove</button></div><div class="admin-dynamic-fields"><label>Part name<input type="text" maxlength="40" data-part-label value="'+esc(label)+'"></label><label>Part Watch URL<input type="text" inputmode="url" data-part-watch placeholder="https://... or /watch.html" value="'+esc(item.watch_url||"")+'"></label><label>Part Download URL<input type="url" data-part-download placeholder="https://..." value="'+esc(item.download_url||"")+'"></label><label class="part-video-field">Part Video File (Optional)<input type="file" accept="video/*" data-part-file><small>'+(item.video_path?"Existing uploaded video will be kept unless replaced.":"Optional. A part can be saved with only its Download URL.")+'</small></label></div><input type="hidden" data-existing-video value="'+esc(item.video_path||"")+'">';
    $("#moviePartRows").appendChild(wrap);return wrap;
  }
  function resetMovieLinkRows(){
    $("#movieDownloadRows").innerHTML='<p class="admin-empty-row">No additional download links added yet.</p>';
    $("#moviePartRows").innerHTML='<p class="admin-empty-row">No movie parts added. Add at least one complete part if the main Movie Watch URL is empty.</p>';
  }
  async function loadMovieLinkRows(movieId){
    resetMovieLinkRows();if(!movieId)return;
    const results=await Promise.all([
      db().from("movie_download_links").select("id,label,url,sort_order").eq("movie_id",movieId).order("sort_order",{ascending:true}),
      db().from("movie_parts").select("id,part_label,video_path,watch_url,download_url,sort_order").eq("movie_id",movieId).order("sort_order",{ascending:true})
    ]);
    if(results[0].error)throw results[0].error;if(results[1].error)throw results[1].error;
    if(results[0].data&&results[0].data.length){$("#movieDownloadRows").innerHTML="";results[0].data.forEach(addMovieDownloadRow);}
    if(results[1].data&&results[1].data.length){$("#moviePartRows").innerHTML="";results[1].data.forEach(addMoviePartRow);}
  }
  function resetEditor() {
    state.editing=null;$("#contentForm").reset();$("#contentId").value="";$("#contentTmdbId").value="";$("#contentTmdbVoteAverage").value="";$("#contentTmdbVoteCount").value="";$("#contentTmdbMetadata").value="";state.tmdbMetadata=null;$("#contentType").value="movie";$("#contentLanguage").value="Kinyarwanda";$("#contentActive").checked=true;$("#contentFeatured").checked=false;$("#contentLocked").checked=false;$("#contentPrice").value="0";$("#contentPriceCurrency").value="BIF";
    $("#posterPreview").hidden=true;$("#backdropPreview").hidden=true;$("#thumbnailPreview").hidden=true;$("#posterUrl").value="";$("#backdropUrl").value="";$("#thumbnailUrl").value="";$("#posterFile").value="";$("#backdropFile").value="";$("#thumbnailFile").value="";$("#videoFiles").value="";resetMovieLinkRows();
    $("#posterStatus").textContent="Upload an image or paste a direct image URL.";
    $("#backdropStatus").textContent="Upload a wide image or paste a direct image URL.";$("#thumbnailStatus").textContent="Optional card thumbnail.";$("#videoStatus").textContent="Optional. Upload a movie video now, or add a Watch URL later."
    $("#videoStatus").textContent="Choose your authorized video. It will be uploaded to the private Supabase movie-videos bucket.";
    $("#saveContentButton").textContent="Save content";$("#editorHeading").textContent="Add new content";
    updateTypeFields();
  }

  async function editContent(id) {
    const m=state.catalogue.find(x=>x.id===id);if(!m)return;
    state.editing=m;$("#contentId").value=m.id;$("#contentTmdbId").value=m.tmdb_id||"";$("#contentTmdbVoteAverage").value=m.tmdb_vote_average??"";$("#contentTmdbVoteCount").value=m.tmdb_vote_count??"";$("#contentTmdbMetadata").value=JSON.stringify(m.tmdb_metadata||{});state.tmdbMetadata=m.tmdb_metadata||null;$("#contentType").value=m.content_type||"movie";
    $("#contentTitle").value=m.title||"";$("#contentSlug").value=m.slug||"";$("#contentActive").checked=!!m.published;$("#contentFeatured").checked=!!m.featured;$("#contentLocked").checked=!!m.is_locked;$("#contentPrice").value=Number(m.price_amount||0);$("#contentPriceCurrency").value=m.price_currency||"BIF";
    $("#contentGenre").value=m.genre||"Drama";$("#contentYear").value=m.release_year||"";
    $("#contentReleaseDate").value=m.release_date||"";$("#contentCountry").value=m.production_country||"";$("#contentTranslator").value=m.translator||"";$("#contentQuality").value=({"720p HD":"HD","1080p Full HD":"FHD","2160p 4K":"4K","480p":"SD","HDRip":"HD","WEB-DL":"HD"}[m.quality]||m.quality||"");
    $("#contentLanguage").value=m.language||"Kinyarwanda";$("#contentDuration").value=m.duration_minutes||"";
    $("#contentSynopsis").value=m.synopsis||"";$("#contentTrailer").value=m.trailer_url||"";$("#contentWatchUrl").value=m.watch_url||"";$("#contentDownloadUrl").value=m.download_url||"";
    $("#seasonNumber").value=m.season_number||"";$("#episodeNumber").value=m.episode_number||"";
    
    updateTypeFields();if(m.series_id)$("#seriesPicker").value=m.series_id;
    $("#videoStatus").textContent=m.video_path?"Current video: "+m.video_path+" (choose a file only to replace it).":"No video uploaded yet.";
    $("#posterUrl").value=m.poster_url||"";if(m.poster_url){$("#posterPreview").src=m.poster_url;$("#posterPreview").hidden=false;$("#posterStatus").textContent="Current poster loaded.";}
    $("#backdropUrl").value=m.backdrop_url||"";if(m.backdrop_url){$("#backdropPreview").src=m.backdrop_url;$("#backdropPreview").hidden=false;$("#backdropStatus").textContent="Current backdrop loaded.";}$("#thumbnailUrl").value=m.thumbnail_url||"";if(m.thumbnail_url){$("#thumbnailPreview").src=m.thumbnail_url;$("#thumbnailPreview").hidden=false;$("#thumbnailStatus").textContent="Current thumbnail loaded.";}$("#videoStatus").textContent=m.video_path?"Current main video: "+m.video_path+" (select a file to replace it).":"No main video file uploaded.";try{await loadMovieLinkRows(m.id);}catch(error){msg($("#saveMessage"),"Could not load existing links or parts: "+error.message,true);}
    $("#saveContentButton").textContent="Save changes";$("#editorHeading").textContent="Edit "+(m.content_type||"movie");
    openEditor();
  }

  async function uploadArtwork(file,url,folder,status,currentUrl,currentFileId,fileBase) {
    if(!file&&!url)return null;
    if(!file&&url===currentUrl&&currentFileId&&url.includes("ik.imagekit.io/")){
      status.textContent="Existing ImageKit artwork kept.";
      return {url:currentUrl,fileId:currentFileId};
    }
    const source=file||url;
    let fileName=file?.name||"";
    if(!fileName){
      let extension=".jpg";
      try { const path=new URL(url).pathname; const match=path.match(/\.(jpe?g|png|webp|gif|avif)$/i); if(match)extension="."+match[1].toLowerCase(); } catch(_){}
      fileName=(fileBase||"artwork")+extension;
    }
    status.textContent=file?"Uploading artwork to ImageKit...":"Importing image URL into ImageKit...";
    const result=await window.AgasobanuyeImageKit.uploadImage(source,{folder,fileName,client:db(),tags:["agasobanuye257"]});
    status.textContent="Image stored in ImageKit successfully.";
    return result;
  }

  async function uploadVideo(file,kind,slug,statusTarget) {
    if(!file)return null;
    if(!file.type.startsWith("video/"))throw new Error("Choose a valid video file.");
    const safeName=file.name.replace(/[^a-zA-Z0-9._-]/g,"-");
    // A stable path lets TUS resume an interrupted upload of the same file.
    const path=kind+"/"+slug+"/"+(file.lastModified||0)+"-"+file.size+"-"+safeName;
    const status=statusTarget||$("#videoStatus");
    status.textContent="Preparing secure video upload...";
    const client=db();
    if(file.size>6*1024*1024){
      if(!window.tus?.Upload)throw new Error("The resumable upload service did not load. Refresh Admin Studio and try again.");
      const {data:{session},error:sessionError}=await client.auth.getSession();
      if(sessionError)throw sessionError;
      if(!session?.access_token)throw new Error("Your administrator session expired. Sign in again.");
      const config=window.AGASOBANUYE257_CONFIG||{};
      const projectId=(new URL(config.supabaseUrl)).hostname.split(".")[0];
      status.textContent="Uploading large video with resumable transfer...";
      await new Promise((resolve,reject)=>{
        const upload=new window.tus.Upload(file,{
          endpoint:"https://"+projectId+".storage.supabase.co/storage/v1/upload/resumable",
          retryDelays:[0,3000,5000,10000,20000],
          headers:{authorization:"Bearer "+session.access_token,apikey:config.supabaseAnonKey,"x-upsert":"true"},
          uploadDataDuringCreation:true,
          removeFingerprintOnSuccess:true,
          chunkSize:6*1024*1024,
          allowedMetaFields:["bucketName","objectName","contentType","cacheControl"],
          metadata:{bucketName:"movie-videos",objectName:path,contentType:file.type||"application/octet-stream",cacheControl:"3600"},
          onError:error=>reject(error),
          onProgress:(uploaded,total)=>{
            const percent=total?Math.round(uploaded/total*100):0;
            status.textContent="Uploading video · "+percent+"%";
          },
          onSuccess:()=>resolve()
        });
        upload.findPreviousUploads().then(previous=>{
          if(previous.length)upload.resumeFromPreviousUpload(previous[0]);
          upload.start();
        }).catch(reject);
      });
    }else{
      status.textContent="Uploading video...";
      const {data,error}=await client.storage.from("movie-videos").upload(path,file,{contentType:file.type,cacheControl:"3600",upsert:true});
      if(error)throw error;
    }
    status.textContent="Video uploaded successfully.";
    return path;
  }


  async function saveContent(e){
    e.preventDefault();const button=$("#saveContentButton");button.disabled=true;msg($("#saveMessage"),"Saving your content...");
    try{
      const type=$("#contentType").value,title=$("#contentTitle").value.trim(),slug=slugify($("#contentSlug").value||title);
      if(!title||!slug)throw new Error("Enter a title.");
      $("#contentSlug").value=slug;
      const duplicate=findDuplicateTitle(title,state.editing?.id||null);
      if(duplicate)throw new Error('This name is already used by "'+duplicate.title+'". Choose a different title.');
      const seriesId=type==="episode"?$("#seriesPicker").value:null;
      if(type==="episode"&&!seriesId)throw new Error("Choose the series this episode belongs to.");
      if(type==="episode"&&(!Number($("#seasonNumber").value)||!Number($("#episodeNumber").value)))throw new Error("Enter both season and episode numbers.");
      const videoFiles=type==="movie"?Array.from($("#videoFiles").files||[]):[];
      if(videoFiles.length>1)throw new Error("Upload one main movie video here. Use Movie Parts to add up to 5 separate parts.");
      if(videoFiles.some(file=>!file.type.startsWith("video/")))throw new Error("Choose a valid video file.");
      const partRows=type==="movie"?Array.from($("#moviePartRows").querySelectorAll(".movie-part-row")):[];
      if(partRows.length>5)throw new Error("A movie can have a maximum of 5 parts.");
      const validUrl=(value,relative=false)=>{
        if(!value)return true;
        try{const u=new URL(value,location.href);const web=u.protocol==="http:"||u.protocol==="https:";
          const absolute=value.startsWith("http://")||value.startsWith("https://");
          return web&&(relative?(value.startsWith("/")||value.startsWith("./")||absolute):absolute);
        }catch(_){return false;}
      };
      const parts=partRows.map((row,index)=>{
        const get=s=>row.querySelector(s),label=get("[data-part-label]").value.trim()||("Part "+String.fromCharCode(65+index));
        const watch=get("[data-part-watch]").value.trim(),download=get("[data-part-download]").value.trim(),file=get("[data-part-file]").files[0]||null,existing=get("[data-existing-video]").value||null;
        // Watch URL and video file are both optional; a part may be download-only.
        if(!validUrl(watch,true)||!validUrl(download))throw new Error("Check the Watch or Download URL for "+label+".");
        if(file&&!file.type.startsWith("video/"))throw new Error("Choose a valid video file for "+label+".");
        return {label,watch,download,file,video_path:existing,sort_order:index+1};
      });
      const downloadRows=type==="movie"?Array.from($("#movieDownloadRows").querySelectorAll(".movie-download-row")):[];
      const downloads=downloadRows.map((row,index)=>({label:row.querySelector("[data-download-label]").value.trim()||("Download "+(index+1)),url:row.querySelector("[data-download-url]").value.trim(),sort_order:index+1}));
      for(let i=0;i<downloads.length;i++){if(!validUrl(downloads[i].url))throw new Error("Enter a valid URL for additional download "+(i+1)+".");}
      const posterFile=$("#posterFile").files[0],backdropFile=$("#backdropFile").files[0],thumbnailFile=$("#thumbnailFile").files[0];
      const posterUrl=$("#posterUrl").value.trim(),backdropUrl=$("#backdropUrl").value.trim(),thumbnailUrl=$("#thumbnailUrl").value.trim();
      const watchUrl=$("#contentWatchUrl").value.trim(),downloadUrl=$("#contentDownloadUrl").value.trim();
      if(!validUrl(posterUrl)||!validUrl(backdropUrl)||!validUrl(thumbnailUrl)||!validUrl(downloadUrl))throw new Error("Enter valid http:// or https:// URLs.");
      if(!validUrl(watchUrl,true))throw new Error("Enter a valid http://, https:// or same-site relative Watch URL.");
      const poster=await uploadArtwork(posterFile,posterUrl,"/agasobanuye257/posters",$("#posterStatus"),state.editing?.poster_url,state.editing?.imagekit_file_id,slug+"-poster");
      const backdrop=await uploadArtwork(backdropFile,backdropUrl,"/agasobanuye257/backdrops",$("#backdropStatus"),state.editing?.backdrop_url,state.editing?.backdrop_imagekit_file_id,slug+"-backdrop");
      const thumbnail=await uploadArtwork(thumbnailFile,thumbnailUrl,"/agasobanuye257/thumbnails",$("#thumbnailStatus"),state.editing?.thumbnail_url,null,slug+"-thumbnail");
      const video=videoFiles.length?await uploadVideo(videoFiles[0],"movie",slug):null;
      const record={
        title,slug,content_type:type,tmdb_id:$("#contentTmdbId").value?Number($("#contentTmdbId").value):null,
        tmdb_vote_average:$("#contentTmdbVoteAverage").value?Number($("#contentTmdbVoteAverage").value):null,
        tmdb_vote_count:$("#contentTmdbVoteCount").value?Number($("#contentTmdbVoteCount").value):null,
        tmdb_metadata:$("#contentTmdbMetadata").value?JSON.parse($("#contentTmdbMetadata").value):{},
        synopsis:$("#contentSynopsis").value.trim(),genre:$("#contentGenre").value,
        release_year:$("#contentYear").value?Number($("#contentYear").value):null,release_date:$("#contentReleaseDate").value||null,
        production_country:$("#contentCountry").value.trim()||null,translator:$("#contentTranslator").value.trim()||null,
        quality:$("#contentQuality").value||null,language:$("#contentLanguage").value.trim()||"Kinyarwanda",
        duration_minutes:type==="series"||!$("#contentDuration").value?null:Number($("#contentDuration").value),
        trailer_url:$("#contentTrailer").value.trim()||null,watch_url:watchUrl||null,download_url:downloadUrl||null,
        featured:$("#contentFeatured").checked,published:$("#contentActive").checked,is_locked:$("#contentLocked").checked,price_amount:Math.max(0,Number($("#contentPrice").value||0)),price_currency:$("#contentPriceCurrency").value||"BIF",series_id:seriesId,season_number:type==="episode"?Number($("#seasonNumber").value):null,
        episode_number:type==="episode"?Number($("#episodeNumber").value):null,episode_title:type==="episode"?title:null
      };
      if(poster){record.poster_url=poster.url;record.imagekit_file_id=poster.fileId;}else if(state.editing?.poster_url){record.poster_url=state.editing.poster_url;record.imagekit_file_id=state.editing.imagekit_file_id||null;}else{record.poster_url=null;record.imagekit_file_id=null;}
      if(backdrop){record.backdrop_url=backdrop.url;record.backdrop_imagekit_file_id=backdrop.fileId;}else if(state.editing?.backdrop_url){record.backdrop_url=state.editing.backdrop_url;record.backdrop_imagekit_file_id=state.editing.backdrop_imagekit_file_id||null;}else{record.backdrop_url=null;record.backdrop_imagekit_file_id=null;}
      record.thumbnail_url=thumbnail?.url||state.editing?.thumbnail_url||poster?.url||record.poster_url||null;
      if(video)record.video_path=video;else if(state.editing?.video_path)record.video_path=state.editing.video_path;
      let savedId=state.editing?.id||null;
      if(state.editing){const result=await db().from("movies").update(record).eq("id",savedId);if(result.error)throw result.error;}
      else{record.created_by=state.session.user.id;const result=await db().from("movies").insert(record).select("id").single();if(result.error)throw result.error;savedId=result.data.id;}
      if(type==="movie"){
        const prepared=[];
        for(let i=0;i<parts.length;i++){
          const part=parts[i];let path=part.video_path;
          if(part.file){$("#saveMessage").textContent="Uploading "+part.label+" ("+(i+1)+"/"+parts.length+")…";path=await uploadVideo(part.file,"movie",slug+"-"+slugify(part.label));}
          prepared.push({movie_id:savedId,part_label:part.label,video_path:path||null,watch_url:part.watch||null,download_url:part.download||null,sort_order:part.sort_order});
        }
        let result=await db().from("movie_parts").delete().eq("movie_id",savedId);if(result.error)throw result.error;
        if(prepared.length){result=await db().from("movie_parts").insert(prepared);if(result.error)throw result.error;}
        result=await db().from("movie_download_links").delete().eq("movie_id",savedId);if(result.error)throw result.error;
        if(downloads.length){result=await db().from("movie_download_links").insert(downloads.map(x=>({movie_id:savedId,label:x.label,url:x.url,sort_order:x.sort_order})));if(result.error)throw result.error;}
      }
      await loadCatalogue();resetEditor();msg($("#saveMessage"),"Content saved successfully.");
    }catch(error){const duplicate=error?.code==="23505"||String(error?.message||"").includes("movies_title_normalized_unique_idx");msg($("#saveMessage"),duplicate?"A content with this title already exists. Titles are checked without regard to capital letters or extra spaces. Please choose a different title.":(error.message||"Could not save content."),true);}
    finally{button.disabled=false;}
  }

  async function deleteContent(id) {
    const m=state.catalogue.find(x=>x.id===id);if(!m)return;
    const prompt=m.content_type==="series"?"Delete this series and all its episodes? This cannot be undone.":"Delete this content? This cannot be undone.";
    if(!confirm(prompt))return;
    msg($("#catalogueMessage"),"Deleting content...");
    try{
      let paths=[];
      if(m.content_type==="series"){
        paths=state.catalogue.filter(x=>x.series_id===id&&x.video_path).map(x=>x.video_path);
      }
      if(m.video_path)paths.push(m.video_path);
      const {data:parts,error:partsError}=await db().from("movie_parts").select("video_path").eq("movie_id",id);
      if(partsError)throw partsError;
      paths.push(...(parts||[]).map(part=>part.video_path).filter(Boolean));
      const {error}=await db().from("movies").delete().eq("id",id);if(error)throw error;
      if(paths.length)await db().storage.from("movie-videos").remove([...new Set(paths)]);
      await loadCatalogue();msg($("#catalogueMessage"),"Content deleted.");
    }catch(error){msg($("#catalogueMessage"),error.message||"Delete failed.",true);}
  }

  async function setPublished(id) {
    const m=state.catalogue.find(x=>x.id===id);if(!m)return;
    const {error}=await db().from("movies").update({published:!m.published}).eq("id",id);
    if(error){msg($("#catalogueMessage"),error.message,true);return;}
    await loadCatalogue();
  }

  async function loadAdmins() {
    const {data,error}=await db().rpc("admin_studio_list_admins");
    if(error){msg($("#adminMessage"),"Admin management setup needed: "+error.message,true);return;}
    $("#adminUsersList").innerHTML=(data||[]).map(a=>'<div class="catalogue-item"><div><strong>'+esc(a.email)+'</strong><small>Administrator</small></div>'+(a.email.toLowerCase()===ownerEmail?'<span class="status-pill published">Project owner</span>':'<button class="admin-button danger" type="button" data-revoke="'+esc(a.email)+'">Revoke access</button>')+'</div>').join("")||'<p class="admin-hint">No administrator accounts found.</p>';
  }


  const menuToggle=$("#adminMenuToggle");
  menuToggle?.addEventListener("click",()=>{const open=document.body.classList.toggle("admin-nav-open");menuToggle.setAttribute("aria-expanded",String(open));menuToggle.setAttribute("aria-label",open?"Close navigation":"Open navigation");});
  document.addEventListener("click",e=>{if(document.body.classList.contains("admin-nav-open")&&!e.target.closest(".pro-sidebar")&&!e.target.closest("#adminMenuToggle")){document.body.classList.remove("admin-nav-open");menuToggle?.setAttribute("aria-expanded","false");}});
  document.querySelectorAll("[data-view]").forEach(b=>b.addEventListener("click",()=>{showView(b.dataset.view);document.body.classList.remove("admin-nav-open");menuToggle?.setAttribute("aria-expanded","false");}));
  function openEditor(){
    const editor=$("#contentEditorCard");
    if(!editor)return;
    editor.hidden=false;
    editor.classList.add("editor-open");
    editor.style.setProperty("display","block","important");
    document.body.classList.add("editor-modal-open");
    editor.setAttribute("aria-hidden","false");
    requestAnimationFrame(()=>editor.querySelector("input:not([type=hidden]),select,textarea")?.focus({preventScroll:true}));
  }
  function closeEditor(){
    const editor=$("#contentEditorCard");
    if(!editor)return;
    editor.classList.remove("editor-open");
    editor.style.removeProperty("display");
    editor.setAttribute("aria-hidden","true");
    document.body.classList.remove("editor-modal-open");
  }
  document.addEventListener("keydown",event=>{
    if(event.key==="Escape"){
      if($("#contentEditorCard")?.classList.contains("editor-open"))closeEditor();
      if(document.body.classList.contains("admin-nav-open")){document.body.classList.remove("admin-nav-open");menuToggle?.setAttribute("aria-expanded","false");}
    }
  });
  window.addEventListener("hashchange",()=>{const view=location.hash.slice(1);if(view)showView(view);});
  function showView(name){
    const validViews=["overview","movies","series","bulk","categories","newsletter","translators","announcements","vip","superadmin","analytics","settings"];
    if(!validViews.includes(name))name="overview";
    document.querySelectorAll(".pro-view").forEach(v=>v.classList.toggle("active",v.id==="view-"+name));
    document.querySelectorAll(".pro-nav [data-view]").forEach(v=>v.classList.toggle("active",v.dataset.view===name));
    $("#viewTitle").textContent=({overview:"Overview",movies:"Movies",series:"Series",bulk:"Bulk Upload",categories:"Categories",superadmin:"Super Admin",analytics:"Analytics",settings:"Settings",translators:"Translators",announcements:"Announcements",vip:"VIP Members"})[name]||"Overview";
    if(name==="series")renderSeriesCatalogue();
    document.title=({overview:"Overview",movies:"Movies",series:"Series",bulk:"Bulk Upload",categories:"Categories",newsletter:"Newsletter",translators:"Translators",announcements:"Announcements",vip:"VIP Members",superadmin:"Super Admin",analytics:"Analytics",settings:"Settings"})[name]+" — INDUNDIFILMS Admin";
    if(location.hash!=="#"+name)history.replaceState(null,"","#"+name);
    document.querySelectorAll(".pro-nav [data-view]").forEach(link=>link.setAttribute("aria-current",link.dataset.view===name?"page":"false"));
  }
  $("#addMovieButton").addEventListener("click",()=>{resetEditor();$("#contentType").value="movie";updateTypeFields();openEditor();});
  $("#addSeriesButton").addEventListener("click",()=>{resetEditor();$("#contentType").value="series";updateTypeFields();showView("movies");openEditor();});
  $("#addEpisodeButton").addEventListener("click",()=>{if(!state.selectedSeries)return;resetEditor();$("#contentType").value="episode";updateTypeFields();$("#seriesPicker").value=state.selectedSeries.id;showView("movies");openEditor();});
  $("#bulkSeriesEpisodes").addEventListener("click",()=>{if(!state.selectedSeries)return;showView("bulk");$("#bulkType").value="episode";$("#bulkSeriesPicker").value=state.selectedSeries.id;setBulkUploadMode();});
  $("#bulkType").addEventListener("change",setBulkUploadMode);
  $("#addBulkEpisodeRow")?.addEventListener("click",()=>createBulkEpisodeRow({episodeNo:$("#bulkEpisodeRows").children.length+1}));
  $("#bulkEpisodeRows")?.addEventListener("click",e=>{const button=e.target.closest("[data-remove-bulk-episode]");if(!button)return;const row=button.closest("[data-bulk-episode-row]");if(row)row.remove();Array.from($("#bulkEpisodeRows").children).forEach((item,index)=>{const title=item.querySelector(".bulk-episode-row-head strong");if(title)title.textContent="Episode "+(index+1);});});
  $("#bulkUploadForm").addEventListener("submit",bulkUpload);
  $("#bulkEpisodeFiles")?.addEventListener("change",e=>addEpisodeFilesToQueue(e.target.files));
  $("#closeBulkUpload")?.addEventListener("click",()=>{showView(state.selectedSeries?"series":"overview");$("#bulkUploadForm").reset();$("#bulkProgress").innerHTML="";msg($("#bulkMessage"),"");});
  $("#seriesCatalogueList").addEventListener("click",e=>{const b=e.target.closest("button");if(!b)return;const id=b.dataset.openSeries||b.dataset.editSeries;if(!id)return;if(b.dataset.openSeries)openSeriesManager(id);else{showView("movies");editContent(id);}});
  $("#seriesEpisodeList").addEventListener("click",async e=>{const b=e.target.closest("button");if(!b)return;const id=b.dataset.editEpisode||b.dataset.toggleEpisode||b.dataset.deleteEpisode;if(!id)return;if(b.dataset.editEpisode){showView("movies");editContent(id);return;}if(b.dataset.toggleEpisode)await setPublished(id);if(b.dataset.deleteEpisode)await deleteContent(id);openSeriesManager(state.selectedSeries.id);});
  $("#recentMovies").addEventListener("click",e=>{const b=e.target.closest("[data-recent-edit]");if(!b)return;showView("movies");editContent(b.dataset.recentEdit);});
  $("#categoryForm").addEventListener("submit",async e=>{e.preventDefault();const name=$("#categoryName").value.trim(),slug=slugify(name);try{const {error}=await db().from("site_categories").insert({name,slug,description:$("#categoryDescription").value.trim()});if(error)throw error;$("#categoryForm").reset();await loadCategories();msg($("#categoryMessage"),"Category added.");}catch(err){msg($("#categoryMessage"),err.message,true);}});
  $("#categoryList").addEventListener("click",async e=>{const b=e.target.closest("button");if(!b)return;try{if(b.dataset.categoryToggle){const item=state.categories.find(x=>x.id===b.dataset.categoryToggle);const {error}=await db().from("site_categories").update({is_active:!item.is_active}).eq("id",item.id);if(error)throw error;}if(b.dataset.categoryDelete){if(!confirm("Delete this category?"))return;const {error}=await db().from("site_categories").delete().eq("id",b.dataset.categoryDelete);if(error)throw error;}await loadCategories();}catch(err){msg($("#categoryMessage"),err.message,true);}});

  $("#translatorForm").addEventListener("submit",async e=>{e.preventDefault();const button=$("#translatorSave");button.disabled=true;try{const id=$("#translatorId").value;const row={name:$("#translatorName").value.trim(),languages:$("#translatorLanguages").value.trim(),bio:$("#translatorBio").value.trim(),contact_url:$("#translatorContact").value.trim()||null,sort_order:Number($("#translatorOrder").value||0),is_active:$("#translatorActive").checked};const query=id?db().from("site_translators").update(row).eq("id",id):db().from("site_translators").insert({...row,created_by:state.session.user.id});const {error}=await query;if(error)throw error;resetTranslatorForm();msg($("#translatorMessage"),"Translator saved.");await loadTranslators();}catch(error){msg($("#translatorMessage"),error.message,true);}finally{button.disabled=false;}});
  $("#translatorReset").addEventListener("click",resetTranslatorForm);
  $("#translatorList").addEventListener("click",async e=>{const b=e.target.closest("button");if(!b)return;try{const id=b.dataset.translatorEdit||b.dataset.translatorToggle||b.dataset.translatorDelete;const item=state.translators.find(x=>x.id===id);if(!item)return;if(b.dataset.translatorEdit){$("#translatorId").value=item.id;$("#translatorName").value=item.name;$("#translatorLanguages").value=item.languages||"";$("#translatorBio").value=item.bio||"";$("#translatorContact").value=item.contact_url||"";$("#translatorOrder").value=item.sort_order||0;$("#translatorActive").checked=item.is_active;$("#translatorSave").textContent="Update translator";$("#translatorForm").scrollIntoView({behavior:"smooth"});return;}if(b.dataset.translatorDelete&&!confirm("Delete "+item.name+"?"))return;if(b.dataset.translatorToggle){const {error}=await db().from("site_translators").update({is_active:!item.is_active}).eq("id",id);if(error)throw error;}if(b.dataset.translatorDelete){const {error}=await db().from("site_translators").delete().eq("id",id);if(error)throw error;}await loadTranslators();msg($("#translatorMessage"),"Translator list updated.");}catch(error){msg($("#translatorMessage"),error.message,true);}});
  $("#announcementForm").addEventListener("submit",async e=>{e.preventDefault();const button=$("#announcementSave");button.disabled=true;try{const id=$("#announcementId").value;const row={title:$("#announcementTitle").value.trim(),message:$("#announcementMessageText").value.trim(),tone:$("#announcementTone").value,is_active:$("#announcementActive").checked,starts_at:toIso($("#announcementStart").value),ends_at:toIso($("#announcementEnd").value)};const query=id?db().from("site_announcements").update(row).eq("id",id):db().from("site_announcements").insert({...row,created_by:state.session.user.id});const {error}=await query;if(error)throw error;resetAnnouncementForm();msg($("#announcementMessage"),"Announcement saved.");await loadAnnouncements();}catch(error){msg($("#announcementMessage"),error.message,true);}finally{button.disabled=false;}});
  $("#announcementReset").addEventListener("click",resetAnnouncementForm);
  $("#announcementList").addEventListener("click",async e=>{const b=e.target.closest("button");if(!b)return;try{const id=b.dataset.announcementEdit||b.dataset.announcementToggle||b.dataset.announcementDelete;const item=state.announcements.find(x=>x.id===id);if(!item)return;if(b.dataset.announcementEdit){$("#announcementId").value=item.id;$("#announcementTitle").value=item.title;$("#announcementMessageText").value=item.message;$("#announcementTone").value=item.tone;$("#announcementActive").checked=item.is_active;$("#announcementStart").value=toLocalInput(item.starts_at);$("#announcementEnd").value=toLocalInput(item.ends_at);$("#announcementSave").textContent="Update announcement";$("#announcementForm").scrollIntoView({behavior:"smooth"});return;}if(b.dataset.announcementDelete&&!confirm("Delete this announcement?"))return;if(b.dataset.announcementToggle){const {error}=await db().from("site_announcements").update({is_active:!item.is_active}).eq("id",id);if(error)throw error;}if(b.dataset.announcementDelete){const {error}=await db().from("site_announcements").delete().eq("id",id);if(error)throw error;}await loadAnnouncements();msg($("#announcementMessage"),"Announcement list updated.");}catch(error){msg($("#announcementMessage"),error.message,true);}});
  $("#loginForm").addEventListener("submit",async e=>{
    e.preventDefault();const button=e.submitter;button.disabled=true;msg($("#loginMessage"),"Signing in...");
    try{const {error}=await db().auth.signInWithPassword({email:$("#loginEmail").value.trim(),password:$("#loginPassword").value});if(error)throw error;await requireAdmin();msg($("#loginMessage"),"");}
    catch(error){msg($("#loginMessage"),error.message||"Could not sign in.",true);}
    finally{button.disabled=false;}
  });
  $("#signOutButton").addEventListener("click",async()=>{await db()?.auth.signOut();location.reload();});
  $("#publicAdminSignIn")?.addEventListener("click",()=>{document.body.classList.remove("admin-readonly");$("#studioPanel").hidden=true;$("#loginPanel").hidden=false;msg($("#loginMessage"),"Sign in with an authorized administrator account.");});
  $("#tmdbSearchForm").addEventListener("submit",searchTmdb);
  $("#tmdbSearchResults").addEventListener("click",e=>{const b=e.target.closest("[data-tmdb-select]");if(b){b.disabled=true;b.textContent="Loading…";chooseTmdbResult(b.dataset.tmdbSelect).catch(err=>msg($("#tmdbSearchMessage"),err.message||"Could not load details.",true));}});
  $("#contentForm").addEventListener("submit",saveContent);
  $("#contentType").addEventListener("change",updateTypeFields);
  $("#addMovieDownload").addEventListener("click",()=>{if(!$("#movieDownloadRows").querySelector(".movie-download-row"))$("#movieDownloadRows").innerHTML="";addMovieDownloadRow();});
  $("#addMoviePart").addEventListener("click",()=>{if(!$("#moviePartRows").querySelector(".movie-part-row"))$("#moviePartRows").innerHTML="";addMoviePartRow();});
  $("#movieDownloadRows").addEventListener("click",e=>{const b=e.target.closest("[data-remove-dynamic]");if(!b)return;b.closest(".movie-download-row").remove();if(!$("#movieDownloadRows").children.length)$("#movieDownloadRows").innerHTML='<p class="admin-empty-row">No additional download links added yet.</p>';});
  $("#moviePartRows").addEventListener("click",e=>{const b=e.target.closest("[data-remove-dynamic]");if(!b)return;b.closest(".movie-part-row").remove();if(!$("#moviePartRows").querySelector(".movie-part-row"))$("#moviePartRows").innerHTML='<p class="admin-empty-row">No movie parts added. Add at least one complete part if the main Movie Watch URL is empty.</p>';});
  $("#videoFiles").addEventListener("change",()=>{
    const files=Array.from($("#videoFiles").files||[]),status=$("#videoStatus");
    if(files.length>1){status.textContent="Choose one main movie video file. Add separate videos in Movie Parts below.";$("#videoFiles").value="";return;}
    if(files.some(file=>!file.type.startsWith("video/"))){status.textContent="Please select a video file.";$("#videoFiles").value="";return;}
    status.textContent=files.length?files[0].name+" · "+Math.max(1,Math.round(files[0].size/1024/1024))+" MB · Ready to upload.":"Optional. Upload a movie video now, or add a Watch URL later.";
  });
  $("#contentTitle").addEventListener("input",()=>{if(!$("#contentSlug").dataset.edited)$("#contentSlug").value=slugify($("#contentTitle").value);});
  $("#contentSlug").addEventListener("input",()=>$("#contentSlug").dataset.edited="true");
  $("#resetEditor").addEventListener("click",resetEditor);
  $("#closeContentEditor").addEventListener("click",closeEditor);
  $("#refreshCatalogue").addEventListener("click",()=>loadCatalogue().catch(e=>msg($("#catalogueMessage"),e.message,true)));
  $("#catalogueSearch").addEventListener("input",renderCatalogue);$("#catalogueType").addEventListener("change",renderCatalogue);
  $("#catalogueList").addEventListener("click",e=>{
    const b=e.target.closest("button[data-action]");if(!b)return;
    const id=b.dataset.id;
    if(state.publicReadOnly)return;
    if(b.dataset.action==="edit")editContent(id);
    if(b.dataset.action==="delete")deleteContent(id);
    if(b.dataset.action==="publish")setPublished(id);
    if(b.dataset.action==="lock"){const item=state.catalogue.find(x=>x.id===id);if(item)db().from("movies").update({is_locked:!item.is_locked}).eq("id",id).then(({error})=>{if(error)msg($("#catalogueMessage"),error.message,true);else loadCatalogue();});}
  });
  function imagePreview(input,preview,status,urlInput){
    input.addEventListener("change",()=>{const file=input.files?.[0];if(!file)return;if(!file.type.startsWith("image/")||file.size>15*1024*1024){msg(status,"Choose an image up to 15 MB.",true);input.value="";return;}urlInput.value="";preview.src=URL.createObjectURL(file);preview.hidden=false;status.textContent=file.name+" ready to upload.";});
    urlInput.addEventListener("input",()=>{const value=urlInput.value.trim();if(!value){if(!input.files?.length)preview.hidden=true;return;}try{const u=new URL(value);if(!["http:","https:"].includes(u.protocol))throw new Error();input.value="";preview.src=value;preview.hidden=false;status.textContent="Image URL ready. The image will be saved as a remote URL."; }catch(_){preview.hidden=true;status.textContent="Enter a valid http:// or https:// image URL.";}});
    preview.addEventListener("error",()=>{preview.hidden=true;status.textContent="Image preview could not load. Check the URL or use another image.";});
  }
  imagePreview($("#posterFile"),$("#posterPreview"),$("#posterStatus"),$("#posterUrl"));
  imagePreview($("#backdropFile"),$("#backdropPreview"),$("#backdropStatus"),$("#backdropUrl"));
  imagePreview($("#thumbnailFile"),$("#thumbnailPreview"),$("#thumbnailStatus"),$("#thumbnailUrl"));

  $("#purchaseRequestsRefresh")?.addEventListener("click",()=>loadPurchaseRequests().catch(e=>msg($("#purchaseRequestsMessage"),e.message,true)));
  $("#contentPurchaseRequests")?.addEventListener("click",async e=>{
    const b=e.target.closest("[data-purchase-approve],[data-purchase-reject]");if(!b)return;
    const approve=!!b.dataset.purchaseApprove,id=b.dataset.purchaseApprove||b.dataset.purchaseReject;
    if(!confirm((approve?"Approve payment and unlock":"Reject")+" this content purchase request?"))return;
    b.disabled=true;
    try{const {error}=await db().from("content_purchase_requests").update({status:approve?"approved":"rejected",reviewed_by:state.session.user.id,reviewed_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",id);if(error)throw error;msg($("#purchaseRequestsMessage"),approve?"Payment approved. Access is now granted.":"Request rejected.");await loadPurchaseRequests();}
    catch(error){msg($("#purchaseRequestsMessage"),error.message,true);b.disabled=false;}
  });
  $("#vipGrantForm").addEventListener("submit",async e=>{
    e.preventDefault();const button=$("#vipGrantButton");button.disabled=true;
    try{
      const email=$("#vipEmail").value.trim(),plan=$("#vipPlan").value,days=Number($("#vipDays").value);
      if(!Number.isInteger(days)||days<1||days>3650)throw new Error("Choose between 1 and 3650 days.");
      const expiry=await grantVip(email,plan,days,$("#vipPaymentMethod").value,$("#vipPaymentReference").value.trim(),$("#vipNotes").value.trim());
      $("#vipGrantForm").reset();$("#vipPlan").value="weekly";$("#vipDays").value="7";
      msg($("#vipMessage"),"VIP activated or extended for "+email+". New expiry: "+new Date(expiry).toLocaleString()+".");
      await loadVipMembers();
    }catch(error){msg($("#vipMessage"),error.message||"Could not update VIP membership.",true);}
    finally{button.disabled=false;}
  });
  $("#vipPlan").addEventListener("change",()=>{if($("#vipPlan").value==="weekly")$("#vipDays").value="7";else if($("#vipPlan").value==="monthly")$("#vipDays").value="30";});
  $("#vipSearch").addEventListener("input",renderVipMembers);
  $("#vipRefreshButton").addEventListener("click",()=>loadVipMembers().catch(error=>msg($("#vipMessage"),error.message,true)));
  $("#vipMembersList").addEventListener("click",async e=>{
    const b=e.target.closest("button");if(!b)return;
    try{
      if(b.dataset.vipExtend){
        const email=b.dataset.vipEmail,days=Number(b.dataset.vipExtend);
        if(!confirm("Add "+days+" days to "+email+"? Existing unused days will be preserved."))return;
        b.disabled=true;const expiry=await grantVip(email,"custom",days,"whatsapp_manual",null,"Admin membership extension");
        msg($("#vipMessage"),days+" days added. New expiry: "+new Date(expiry).toLocaleString()+".");await loadVipMembers();
      }else if(b.dataset.vipRevoke){
        const email=b.dataset.vipRevoke;if(!confirm("Revoke VIP access for "+email+" now?"))return;
        b.disabled=true;const {error}=await db().rpc("admin_studio_revoke_vip",{target_email:email});if(error)throw error;
        msg($("#vipMessage"),"VIP access revoked for "+email+".");await loadVipMembers();
      }
    }catch(error){msg($("#vipMessage"),error.message||"Could not update this VIP member.",true);b.disabled=false;}
  });

  $("#adminGrantForm").addEventListener("submit",async e=>{
    e.preventDefault();const button=e.submitter;button.disabled=true;
    try{
      const email=$("#newAdminEmail").value.trim();
      const {error}=await db().rpc("admin_studio_manage_admin",{target_email:email,make_admin:true});
      if(error)throw error;
      $("#adminGrantForm").reset();msg($("#adminMessage"),"Administrator access granted to "+email+".");await loadAdmins();
    }catch(error){msg($("#adminMessage"),error.message||"Could not grant administrator access.",true);}
    finally{button.disabled=false;}
  });
  $("#adminUsersList").addEventListener("click",async e=>{
    const b=e.target.closest("[data-revoke]");if(!b)return;
    const email=b.dataset.revoke;if(!confirm("Revoke administrator access for "+email+"?"))return;
    try{const {error}=await db().rpc("admin_studio_manage_admin",{target_email:email,make_admin:false});if(error)throw error;msg($("#adminMessage"),"Admin access revoked.");await loadAdmins();}
    catch(error){msg($("#adminMessage"),error.message,true);}
  });
  const yearNode=$("#year");if(yearNode)yearNode.textContent=new Date().getFullYear();updateTypeFields();setBulkUploadMode();
  // Always keep the dashboard private until an authenticated admin is verified.
  $("#loginPanel").hidden=false;
  $("#studioPanel").hidden=true;
  $("#signOutButton").hidden=true;
  document.body.classList.remove("admin-readonly");
  if (!db()) {
    msg($("#loginMessage"),"Supabase is not configured. Check the public Supabase configuration.",true);
  } else {
    db().auth.getSession().then(async ({data,error})=>{
      if(error)throw error;
      if(!data.session){
        $("#loginPanel").hidden=false;
        $("#studioPanel").hidden=true;
        msg($("#loginMessage"),"Sign in with an authorized administrator account.");
        return;
      }
      try {
        const authorized=await requireAdmin();
        if(!authorized)throw new Error("Please sign in with an administrator account.");
      } catch(authError) {
        await db().auth.signOut();
        state.session=null;
        $("#loginPanel").hidden=false;
        $("#studioPanel").hidden=true;
        $("#signOutButton").hidden=true;
        msg($("#loginMessage"),authError.message||"Administrator verification failed. Please sign in with an authorized account.",true);
      }
    }).catch(error=>{
      $("#loginPanel").hidden=false;
      $("#studioPanel").hidden=true;
      msg($("#loginMessage"),error.message||"Could not verify administrator access.",true);
    });
  }
})();