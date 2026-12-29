// Public, read-only TMDB details for titles already published on AGASOBANUYE257.
// The TMDB token stays server-side; callers cannot query arbitrary TMDB records.
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
const origin="https://agasobanuye257.hawk01rw-f2b.workers.dev";
const cors={"Access-Control-Allow-Origin":origin,"Vary":"Origin","Access-Control-Allow-Headers":"authorization, x-client-info, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
function json(body:unknown,status=200){return new Response(JSON.stringify(body),{status,headers:{...cors,"Content-Type":"application/json","Cache-Control":"public, max-age=300"}})}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return json({error:"Method not allowed."},405);
 if(req.headers.get("Origin")!==origin)return json({error:"Origin not allowed."},403);
 try{
  const body=await req.json(),tmdbId=Number(body?.tmdb_id),contentType=body?.content_type==="series"?"series":body?.content_type==="movie"?"movie":"";
  if(!Number.isSafeInteger(tmdbId)||tmdbId<1||!contentType)return json({error:"A valid published title is required."},400);
  const supabaseUrl=Deno.env.get("SUPABASE_URL"),anonKey=Deno.env.get("SUPABASE_ANON_KEY"),token=Deno.env.get("TMDB_API_READ_ACCESS_TOKEN")||Deno.env.get("TMDB_READ_ACCESS_TOKEN");
  if(!supabaseUrl||!anonKey||!token)throw new Error("TMDB details service is not configured.");
  const supabase=createClient(supabaseUrl,anonKey);
  const {data:published,error}=await supabase.from("movies").select("id").eq("published",true).eq("tmdb_id",tmdbId).eq("content_type",contentType).maybeSingle();
  if(error||!published)return json({error:"TMDB details are available only for published site titles."},404);
  const mediaType=contentType==="series"?"tv":"movie";
  const url=new URL("https://api.themoviedb.org/3/"+mediaType+"/"+tmdbId);
  url.searchParams.set("append_to_response","credits");url.searchParams.set("language","en-US");
  const response=await fetch(url,{headers:{Authorization:"Bearer "+token,Accept:"application/json"}});
  const payload=await response.json();
  if(!response.ok)return json({error:"TMDB details are temporarily unavailable."},502);
  const crew=payload.credits?.crew||[];
  const metadata={
   overview:payload.overview||"",tagline:payload.tagline||"",
   genres:(payload.genres||[]).map((x:any)=>x.name),
   runtime:payload.runtime||payload.episode_run_time?.[0]||null,
   release_date:payload.release_date||payload.first_air_date||"",
   vote_average:Number(payload.vote_average)||0,vote_count:Number(payload.vote_count)||0,
   status:payload.status||"",original_language:payload.original_language||"",
   production_companies:(payload.production_companies||[]).map((x:any)=>x.name).filter(Boolean).slice(0,8),
   networks:(payload.networks||[]).map((x:any)=>x.name).filter(Boolean).slice(0,6),
   countries:(payload.production_countries||[]).map((x:any)=>x.name).filter(Boolean).slice(0,6),
   cast:(payload.credits?.cast||[]).slice(0,12).map((x:any)=>({name:x.name,character:x.character||""})),
   crew:crew.filter((x:any)=>["Director","Writer","Screenplay","Story","Teleplay"].includes(x.job)).slice(0,16).map((x:any)=>({name:x.name,job:x.job}))
  };
  return json({metadata});
 }catch(error){console.error("Public TMDB details:",error);return json({error:"Could not load TMDB details."},500)}
});
