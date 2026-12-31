import fallbackText from "../data/global-fallback.json?raw";
import {cache} from "react";
import {getRequestExecutionContext} from "vinext/shims/request-context";
import type {CountryCode} from "./country-model";
import type {Stock,TrackedStock} from "./data";
import type {ExchangeSchedule} from "./freshness";

export type IndexQuote={slug:string;name:string;symbol:string;date:string|null;price:number|null;changePct:number|null;status:string;source?:string;sourceUrl?:string};
export type LiveCountryDataset={asOf:string;releaseStatus:string;schedule:ExchangeSchedule;currency:string;sampleKind:string;coverageNote:string;methodVersion:string;classificationVersion?:string;researchVersion?:string;lastSuccessAt?:string;
 stocks:Stock[];tracked:TrackedStock[];markets:{slug:string;name:string;sourceTotal:number;constituents:string[];scope?:string;sourceUrl?:string;membershipAsOf?:string}[];
 sectors:{slug:string;name:string}[];industries:{slug:string;name:string}[];indices:IndexQuote[]};
export type GlobalFeed={version:string;generatedAt:string;countries:Partial<Record<CountryCode,LiveCountryDataset>>};
const ENDPOINT="https://raw.githubusercontent.com/bemorebb66-stack/movent-data/main/data/global.json";
let accepted:GlobalFeed=JSON.parse(fallbackText);
let expires=0;
let refreshing=false;
let hydrated=false;
let feedHealth={source:"bundled",lastAttemptAt:null as string|null,lastSuccessAt:null as string|null,fetchFailed:false,lastError:null as string|null};
export function getFeedHealth(){return {...feedHealth,refreshing}}
const EDGE_KEY="https://movent.kr/__cache/global-feed-v1";
const edgeCache=()=>typeof caches!=="undefined"?(caches as CacheStorage&{default?:Cache}).default:undefined;
const validDate=(d:unknown):d is string=>typeof d==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(d);
export function validateFeed(value:unknown):value is GlobalFeed{
 if(!value||typeof value!=="object")return false;
 const x=value as GlobalFeed;
 if(x.version!=="movent-global/1"||!Number.isFinite(Date.parse(x.generatedAt))||Date.parse(x.generatedAt)>Date.now()+300000||!x.countries||typeof x.countries!=="object")return false;
 const currencies:Record<string,string>={US:"USD",KR:"KRW"};
 return Object.entries(x.countries).length>0&&Object.entries(x.countries).every(([code,c])=>{
  if(!c||currencies[code]!==c.currency||!validDate(c.asOf)||c.asOf>new Date().toISOString().slice(0,10)||c.releaseStatus!=="final"||!c.schedule||!validDate(c.schedule.validThrough)||!validDate(c.schedule.validFrom)||!Array.isArray(c.schedule.holidays)||!c.schedule.timezone||!Number.isFinite(c.schedule.finalHour)||!Array.isArray(c.stocks)||c.stocks.length<5||!Array.isArray(c.tracked)||!Array.isArray(c.markets)||!Array.isArray(c.sectors)||!Array.isArray(c.industries)||!Array.isArray(c.indices))return false;
  const seen=new Set<string>();
  return c.stocks.every(s=>{
   if(seen.has(s.ticker))return false;seen.add(s.ticker);
   return typeof s.ticker==="string"&&s.countryCode===code&&s.date===c.asOf&&Number.isFinite(s.movent)&&s.movent>=0&&s.movent<=100&&Number.isFinite(s.ratio20)&&s.ratio20>0&&Number.isFinite(s.dollarVolume)&&s.dollarVolume>0&&s.days5>=0&&s.days5<=s.observedDays5&&s.observedDays5<=5&&Array.isArray(s.history)&&s.history.length>0&&s.history.at(-1)?.date===c.asOf&&s.history.at(-1)?.movent===s.movent;
  })&&c.indices.every(q=>typeof q.slug==="string"&&typeof q.name==="string"&&(q.price===null||Number.isFinite(q.price)&&q.price>0));
 });
}
function acceptCandidate(candidate:unknown){
  if(!validateFeed(candidate))throw new Error("Invalid market feed");
  if(accepted.generatedAt&&candidate.generatedAt<accepted.generatedAt)throw new Error("Market revision regressed");
  // Keep the accepted snapshot intact if any country regresses or loses substantial coverage.
  for(const [code,old] of Object.entries(accepted.countries)){
   const next=candidate.countries[code as CountryCode];
   if(old&&(!next||next.asOf<old.asOf||next.stocks.length<old.stocks.length*.85))throw new Error("Market feed regressed");
   if(old&&next)next.indices=next.indices.map(quote=>{
    const prior=old.indices.find(q=>q.slug===quote.slug);
    return prior?.price!==null&&prior?.price!==undefined&&(quote.price===null||quote.date!==null&&prior.date!==null&&quote.date<prior.date)?prior:quote;
   });
  }
  accepted=candidate;
}
async function hydrate(){
 if(hydrated)return;
 hydrated=true;
 try{
  const response=await edgeCache()?.match(EDGE_KEY);
  if(!response)return;
  const fetchedAt=Number(response.headers.get("X-Movent-Fetched-At"));
  acceptCandidate(await response.json());
  expires=Number.isFinite(fetchedAt)?fetchedAt+300000:0;
  feedHealth={source:"edge-cache",lastAttemptAt:null,lastSuccessAt:Number.isFinite(fetchedAt)&&fetchedAt>0?new Date(fetchedAt).toISOString():null,fetchFailed:false,lastError:null};
 }catch{/* A cache miss or older cached snapshot must not prevent rendering. */}
}
async function refresh():Promise<GlobalFeed>{
 feedHealth.lastAttemptAt=new Date().toISOString();
 try{
  const response=await fetch(`${ENDPOINT}?v=${Math.floor(Date.now()/300000)}`,{cache:"no-store",signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw new Error("Market feed unavailable");
  acceptCandidate(await response.json());
  const fetchedAt=Date.now();
  expires=fetchedAt+300000;feedHealth={source:"github",lastAttemptAt:feedHealth.lastAttemptAt,lastSuccessAt:new Date(fetchedAt).toISOString(),fetchFailed:false,lastError:null};
  try{await edgeCache()?.put(EDGE_KEY,new Response(JSON.stringify(accepted),{headers:{"Content-Type":"application/json","Cache-Control":"public, max-age=86400","X-Movent-Fetched-At":String(fetchedAt)}}))}catch{/* The accepted in-memory snapshot remains usable if edge storage is unavailable. */}
 }catch(error){expires=Date.now()+60000;feedHealth.fetchFailed=true;feedHealth.lastError=error instanceof Error?`${error.name}: ${error.message.slice(0,120)}`:"fetch-error";}
 return accepted;
}
export const loadGlobalFeed=cache(async()=>{
 await hydrate();
 if(Date.now()<expires)return accepted;
 // External data collection is not part of the page's critical rendering path.
 // Share resolved data only; a request never awaits another invocation's I/O.
 const context=getRequestExecutionContext();
 if(!refreshing){
  refreshing=true;
  const work=refresh().finally(()=>{refreshing=false});
  if(context)context.waitUntil(work);
  else return work;
 }
 return accepted;
});
