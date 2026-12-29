(function(){
  const config=window.AGASOBANUYE257_CONFIG||{};
  const ready=!!(window.supabase&&config.supabaseUrl&&config.supabaseAnonKey&&!config.supabaseUrl.includes("YOUR_PROJECT_ID")&&!config.supabaseAnonKey.includes("YOUR_SUPABASE"));
  const client=ready?window.supabase.createClient(config.supabaseUrl,config.supabaseAnonKey):null;
  const MOVIE_FIELDS="id,title,slug,synopsis,genre,release_year,release_date,production_country,translator,quality,poster_url,backdrop_url,thumbnail_url,tmdb_id,tmdb_vote_average,tmdb_vote_count,tmdb_metadata,trailer_url,duration_minutes,language,featured,content_type,series_id,season_number,episode_number,episode_title,is_locked,price_amount,price_currency,created_at";
  let moviesCache=null,moviesCacheAt=0,moviesRequest=null;
  const mapMovie=m=>({id:m.id,title:m.title||m.episode_title||"Untitled",genre:m.genre||"",year:m.release_year||"—",rating:m.tmdb_vote_average!=null?Number(m.tmdb_vote_average).toFixed(1):"—",tag:m.featured?"FEATURED":(m.content_type==="series"?"SERIES":m.content_type==="episode"?"EPISODE":"MOVIE"),type:m.content_type||"movie",poster:m.poster_url||m.thumbnail_url||"",backdrop:m.backdrop_url||m.poster_url||"",thumbnail:m.thumbnail_url||"",country:m.production_country||"",translator:m.translator||"",quality:m.quality||"",releaseDate:m.release_date||"",tmdbId:m.tmdb_id,voteAverage:m.tmdb_vote_average,voteCount:m.tmdb_vote_count,tmdbMetadata:m.tmdb_metadata||{},description:m.synopsis||"",videoPath:m.video_path,watchUrl:m.watch_url||"",downloadUrl:m.download_url||"",trailerUrl:m.trailer_url||"",isLocked:!!m.is_locked,priceAmount:Number(m.price_amount||0),priceCurrency:m.price_currency||"BIF",duration:m.duration_minutes,language:m.language,slug:m.slug,seriesId:m.series_id,season_number:m.season_number||null,episode_number:m.episode_number||null,episode_title:m.episode_title||m.title,createdAt:m.created_at||""});
  const api={
    configured:ready,client,
    async getMovies(force=false){
      if(!client)return null;
      const now=Date.now();
      if(!force&&moviesCache&&now-moviesCacheAt<30000)return moviesCache;
      if(moviesRequest)return moviesRequest;
      moviesRequest=(async()=>{
        const {data,error}=await client.rpc("get_public_catalogue");
        if(error)throw error;
        const catalogueRows=data||[];
        moviesCache=catalogueRows.filter(row=>row.content_type!=="episode").map(mapMovie).sort((a,b)=>Number(b.featured)-Number(a.featured)||String(b.createdAt).localeCompare(String(a.createdAt)));
        const seriesIds=moviesCache.filter(item=>item.type==="series").map(item=>item.id);
        if(seriesIds.length){
          const episodeRows=catalogueRows.filter(row=>row.content_type==="episode"&&seriesIds.includes(row.series_id)).sort((a,b)=>String(b.created_at||"").localeCompare(String(a.created_at||"")));
          const latestBySeries=new Map(),countBySeries=new Map(),cutoff=Date.now()-21*24*60*60*1000;
          episodeRows.forEach(row=>{const key=String(row.series_id),stamp=row.created_at||"";if(!latestBySeries.has(key))latestBySeries.set(key,stamp);if(stamp&&new Date(stamp).getTime()>=cutoff)countBySeries.set(key,(countBySeries.get(key)||0)+1);});
          moviesCache.forEach(item=>{if(item.type==="series"){item.latestEpisodeAt=latestBySeries.get(String(item.id))||"";item.newEpisodeCount=countBySeries.get(String(item.id))||0;item.hasNewEpisode=item.newEpisodeCount>0;}});
        }
        moviesCacheAt=Date.now();
        return moviesCache;
      })();
      try{return await moviesRequest;}finally{moviesRequest=null;}
    },
    async getTitleById(id){
      if(!client||!id)return null;
      const value=String(id).trim();
      const isUUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);
      const isSlug=/^[a-z0-9]+(?:-[a-z0-9]+)*$/i.test(value);
      if(!isUUID&&!isSlug)return null;
      const {data,error}=await client.rpc("get_public_catalogue");
      if(error)throw error;
      const rows=data||[];
      const dataRow=rows.find(row=>isUUID?row.id===value:row.slug===value);
      if(!dataRow)return null;
      const item=mapMovie(dataRow);
      const playback=await client.rpc("get_content_playback",{target_content_id:dataRow.id});
      if(playback.error)throw playback.error;
      if(playback.data){item.watchUrl=playback.data.watch_url||"";item.downloadUrl=playback.data.download_url||"";item.videoPath=playback.data.video_path||"";item.movieParts=Array.isArray(playback.data.movie_parts)?playback.data.movie_parts:[];item.downloadLinks=Array.isArray(playback.data.download_links)?playback.data.download_links:[];}else{item.movieParts=[];item.downloadLinks=[];}
      return item;
    },
    async signUp(email,password,displayName){if(!client)throw new Error("Supabase is not configured yet.");const {data,error}=await client.auth.signUp({email,password,options:{data:{display_name:displayName}}});if(error)throw error;return data;},
    async signIn(email,password){if(!client)throw new Error("Supabase is not configured yet.");const {data,error}=await client.auth.signInWithPassword({email,password});if(error)throw error;return data;},
    async signOut(){if(!client)throw new Error("Supabase is not configured yet.");const {error}=await client.auth.signOut();if(error)throw error;},
    async getSession(){if(!client)return null;const {data,error}=await client.auth.getSession();if(error)throw error;return data.session;},
    async getWatchlist(){if(!client)throw new Error("Supabase is not configured yet.");const session=await api.getSession();if(!session)throw new Error("Please sign in to view your watchlist.");const {data,error}=await client.from("watchlist").select("movie_id").eq("user_id",session.user.id);if(error)throw error;return (data||[]).map(x=>x.movie_id);},
    async toggleWatchlist(movieId,currentlySaved){if(!client)throw new Error("Supabase is not configured yet.");const session=await api.getSession();if(!session)throw new Error("Please sign in to use your watchlist.");const result=currentlySaved?await client.from("watchlist").delete().eq("movie_id",movieId).eq("user_id",session.user.id):await client.from("watchlist").insert({movie_id:movieId,user_id:session.user.id});if(result.error)throw result.error;return !currentlySaved;},
    async getWatchHistory(limit=50){if(!client)throw new Error("Supabase is not configured.");const session=await api.getSession();if(!session)return [];const {data,error}=await client.from("watch_history").select("id,movie_id,episode_id,progress_seconds,completed,last_watched_at").eq("user_id",session.user.id).order("last_watched_at",{ascending:false}).limit(Math.max(1,Math.min(100,Number(limit)||50)));if(error)throw error;return data||[];},
    async getCatalogueItems(){if(!client)throw new Error("Supabase is not configured.");const {data,error}=await client.rpc("get_public_catalogue");if(error)throw error;return (data||[]).map(mapMovie);},
    async getProfile(){if(!client)throw new Error("Supabase is not configured.");const session=await api.getSession();if(!session)return null;const {data,error}=await client.from("profiles").select("display_name").eq("id",session.user.id).maybeSingle();if(error)throw error;return data||null;},
    async updateProfile(displayName){if(!client)throw new Error("Supabase is not configured.");const session=await api.getSession();if(!session)throw new Error("Please sign in again.");const name=String(displayName||"").trim();if(!name||name.length>80)throw new Error("Display name must be between 1 and 80 characters.");const authResult=await client.auth.updateUser({data:{display_name:name}});if(authResult.error)throw authResult.error;const profileResult=await client.from("profiles").update({display_name:name,updated_at:new Date().toISOString()}).eq("id",session.user.id).select("id").maybeSingle();if(profileResult.error)throw profileResult.error;if(!profileResult.data)throw new Error("Your sign-in name was updated, but the member profile record could not be found. Please contact support.");return true;},
    async sendPasswordReset(email){if(!client)throw new Error("Supabase is not configured.");const value=String(email||"").trim();if(!value)throw new Error("Enter your email address first.");const {error}=await client.auth.resetPasswordForEmail(value,{redirectTo:location.origin+"/account.html"});if(error)throw error;return true;},
    async updateAccountPassword(password){if(!client)throw new Error("Supabase is not configured.");const value=String(password||"");if(value.length<12)throw new Error("Use a password of at least 12 characters.");const {error}=await client.auth.updateUser({password:value});if(error)throw error;return true;},
    async removeWatchHistory(historyId){if(!client)throw new Error("Supabase is not configured.");const session=await api.getSession();if(!session)throw new Error("Please sign in.");const {error}=await client.from("watch_history").delete().eq("id",historyId).eq("user_id",session.user.id);if(error)throw error;return true;},
    async clearWatchHistory(){if(!client)throw new Error("Supabase is not configured.");const session=await api.getSession();if(!session)throw new Error("Please sign in.");const {error}=await client.from("watch_history").delete().eq("user_id",session.user.id);if(error)throw error;return true;},
    async saveWatchProgress(movieId,progressSeconds,completed=false){if(!client||!movieId)return false;const session=await api.getSession();if(!session)return false;const userId=session.user.id,seconds=Math.max(0,Math.floor(Number(progressSeconds)||0));const lookup=await client.from("watch_history").select("id").eq("user_id",userId).eq("movie_id",movieId).is("episode_id",null).maybeSingle();if(lookup.error)throw lookup.error;const row={user_id:userId,movie_id:movieId,episode_id:null,progress_seconds:seconds,completed:!!completed,last_watched_at:new Date().toISOString()};const result=lookup.data?await client.from("watch_history").update(row).eq("id",lookup.data.id).eq("user_id",userId):await client.from("watch_history").insert(row);if(result.error)throw result.error;return true;},
    async getContentPurchaseStatus(contentId,parentContentId=null){
      if(!client)throw new Error("Supabase is not configured.");
      const {data:{session},error:sessionError}=await client.auth.getSession();if(sessionError)throw sessionError;
      if(!session?.user?.id)return {signedIn:false,approved:false,purchased:false,vip:false,pending:false};
      const ids=parentContentId?[contentId,parentContentId]:[contentId];
      const [purchaseResult,vipResult,profileResult]=await Promise.all([
        client.from("content_purchase_requests").select("id,content_id,status,code_redeemed_at").eq("user_id",session.user.id).in("content_id",ids).order("created_at",{ascending:false}),
        client.from("vip_memberships").select("id").eq("user_id",session.user.id).eq("status","active").lte("starts_at",new Date().toISOString()).gt("expires_at",new Date().toISOString()).limit(1),
        client.from("profiles").select("is_admin").eq("id",session.user.id).maybeSingle()
      ]);
      if(purchaseResult.error)throw purchaseResult.error;if(vipResult.error)throw vipResult.error;if(profileResult.error)throw profileResult.error;
      const requests=purchaseResult.data||[],purchased=requests.some(x=>x.status==="approved"&&!!x.code_redeemed_at),needsCode=requests.some(x=>x.status==="approved"&&!x.code_redeemed_at),vip=!!vipResult.data?.length,isAdmin=profileResult.data?.is_admin===true;
      return {signedIn:true,approved:purchased||vip||isAdmin,purchased,vip,isAdmin,needsCode,pending:requests.some(x=>x.status==="pending"),requests};
    },
    async redeemContentUnlockCode(contentId,code){
      if(!client)throw new Error("Supabase is not configured.");
      const {data:{session},error:sessionError}=await client.auth.getSession();if(sessionError)throw sessionError;
      if(!session?.user?.id)throw new Error("Sign in before entering your unlock code.");
      const {data,error}=await client.rpc("redeem_content_unlock_code",{target_content_id:contentId,submitted_code:String(code||"").trim()});
      if(error)throw error;if(data!==true)throw new Error("The code is incorrect, not yet approved, or temporarily locked after too many attempts.");return true;
    },
    async getContentPurchases(){
      if(!client)throw new Error("Supabase is not configured.");
      const session=await api.getSession();if(!session)throw new Error("Sign in to view your purchases.");
      const {data,error}=await client.from("content_purchase_requests").select("id,content_id,content_title,price_amount,price_currency,payment_method,payment_reference,status,unlock_code,code_redeemed_at,admin_note,created_at,reviewed_at").eq("user_id",session.user.id).order("created_at",{ascending:false}).limit(100);
      if(error)throw error;return data||[];
    },
    async requestContentPurchase(content){
      if(!client)throw new Error("Supabase is not configured.");
      const {data:{session},error:sessionError}=await client.auth.getSession();if(sessionError)throw sessionError;
      if(!session?.user?.id)throw new Error("Sign in or create an account before requesting paid access.");
      const current=await api.getContentPurchaseStatus(content.id);
      if(current.approved)return {alreadyOwned:true};
      if(current.needsCode)throw new Error("Your payment is approved. Enter the unique unlock code sent by INDUNDIFILMS.");
      if(current.pending)throw new Error("You already have a payment request for this title. Contact the administrator to confirm payment.");
      const row={user_id:session.user.id,content_id:content.id,content_title:content.title,price_amount:Number(content.priceAmount||0),price_currency:content.priceCurrency||"BIF",payment_method:"whatsapp_manual",payment_reference:String(content.paymentReference||"").trim()||null,status:"pending"};
      const {data,error}=await client.from("content_purchase_requests").insert(row).select("id").single();if(error)throw error;return data;
    },
    async getMovieDownloadLinks(movieId){
      if(!client||!movieId)return [];
      const {data,error}=await client.rpc("get_content_playback",{target_content_id:movieId});
      if(error)throw error;return data?.download_links||[];
    },
    async getMovieParts(movieId){
      if(!client||!movieId)return [];
      const {data,error}=await client.rpc("get_content_playback",{target_content_id:movieId});
      if(error)throw error;return data?.movie_parts||[];
    },
    async getEpisodes(seriesId){
      if(!client||!seriesId)return [];
      const result=await client.rpc("get_public_catalogue");
      if(result.error)throw result.error;
      let rows=(result.data||[]).filter(row=>row.series_id===seriesId).sort((a,b)=>(Number(a.season_number||0)-Number(b.season_number||0))||(Number(a.episode_number||0)-Number(b.episode_number||0)));
      // Accept legacy episode rows that may not have content_type populated consistently.
      rows=rows.filter(row=>row.content_type==="episode"||row.series_id===seriesId);
      return Promise.all(rows.map(async row=>{
        const item=mapMovie(row);
        const playback=await client.rpc("get_content_playback",{target_content_id:row.id});
        if(!playback.error&&playback.data){item.watchUrl=playback.data.watch_url||"";item.downloadUrl=playback.data.download_url||"";item.videoPath=playback.data.video_path||"";item.movieParts=Array.isArray(playback.data.movie_parts)?playback.data.movie_parts:[];item.downloadLinks=Array.isArray(playback.data.download_links)?playback.data.download_links:[];}else{item.movieParts=[];item.downloadLinks=[];}
        return item;
      }));
    },
    async getVideoUrl(path,download=false){if(!client||!path)throw new Error("No video file has been configured for this title.");const {data,error}=await client.storage.from("movie-videos").createSignedUrl(path,21600,download?{download:true}:{});if(error)throw error;return data.signedUrl;},
    async getComments(target){
      if(!client)throw new Error("Supabase is not configured yet.");
      const column=target.episodeId?"episode_id":"movie_id",value=target.episodeId||target.movieId;
      const {data,error}=await client.from("comments").select("id,movie_id,episode_id,user_id,author_name,body,created_at").eq(column,value).eq("is_hidden",false).order("created_at",{ascending:false}).limit(100);
      if(error)throw error;return data||[];
    },
    async addComment(target,authorName,body){
      if(!client)throw new Error("Supabase is not configured yet.");
      const name=String(authorName||"").trim(),text=String(body||"").trim();
      if(name.length<1||name.length>80)throw new Error("Enter a name between 1 and 80 characters.");
      if(text.length<1||text.length>2000)throw new Error("Comment must be between 1 and 2000 characters.");
      const {data:sessionData,error:sessionError}=await client.auth.getSession();
      if(sessionError)throw sessionError;
      const row={user_id:sessionData.session?.user?.id||null,author_name:name,body:text};
      if(target.episodeId)row.episode_id=target.episodeId;else row.movie_id=target.movieId;
      const {data,error}=await client.from("comments").insert(row).select("id,movie_id,episode_id,user_id,author_name,body,created_at").single();
      if(error)throw error;return data;
    },
    async removeComment(commentId){if(!client)throw new Error("Supabase is not configured yet.");const {error}=await client.from("comments").delete().eq("id",commentId);if(error)throw error;}
  };
  api.subscribeToCatalogueChanges=function(onChange){
    if(!client||typeof onChange!=="function")return()=>{};
    const channel=client.channel("agasobanuye-public-catalogue")
      .on("postgres_changes",{event:"*",schema:"public",table:"movies"},payload=>{
        moviesCache=null;
        moviesCacheAt=0;
        onChange(payload);
      })
      .subscribe(status=>{
        if(status==="CHANNEL_ERROR"||status==="TIMED_OUT")console.warn("Live catalogue updates are temporarily unavailable; periodic refresh remains active.");
      });
    return()=>{client.removeChannel(channel).catch(error=>console.warn("Realtime cleanup:",error));};
  };
  window.AgasobanuyeDB=api;
})();