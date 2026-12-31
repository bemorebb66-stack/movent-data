import manifestText from "../data/market-manifest.json?raw";
import {cache} from "react";
import {getRequestExecutionContext} from "vinext/shims/request-context";
import {aggregate,type CountryCode} from "./country-model";
import type {LiveCountryDataset} from "./live-country-data";
import type {SearchStock} from "./data";
import {normalizeCountry,observationState,summarizeChanges,type ObservationState,type ChangeSummary} from "./research-model";
import {previousSession} from "./freshness";
import {DATA_ROOT} from "./data-source";
import {verifiedChangeSummary} from "./market-changes";

export type CountrySnapshot=LiveCountryDataset&{revision:string};
type Overview=ReturnType<typeof aggregate>&{leadingMarket:{name:string;slug:string;href:string;movent:number|null}|null;leadingSector:{name:string;slug:string;href:string;movent:number|null}|null};
export type MarketMetadata=Pick<LiveCountryDataset,"asOf"|"releaseStatus"|"schedule"|"currency"|"sampleKind"|"coverageNote"|"indices"|"lastSuccessAt">&{path:string;revision:string;stocks:number;tracked:number;overview:Overview;changes?:ChangeSummary;retainedReason?:string};
export type MarketManifest={version:string;generatedAt:string;countries:Partial<Record<CountryCode,MarketMetadata>>;search:SearchStock[]};
type Shard={version:string;countryCode:CountryCode;revision:string;data:LiveCountryDataset};
type AssetContext={assets?:{fetch:(request:Request)=>Promise<Response>}};
const CURRENCIES:Record<CountryCode,string>={US:"USD",KR:"KRW"};
const bundled=JSON.parse(manifestText) as MarketManifest;
let accepted=bundled,expires=0,hydrated=false,manifestBusy=false;
let health={source:"bundled",lastAttemptAt:null as string|null,lastSuccessAt:null as string|null,fetchFailed:false,lastError:null as string|null};
const countries=new Map<CountryCode,CountrySnapshot>(),busy=new Set<CountryCode>(),retryAfter=new Map<CountryCode,number>();
const countryErrors=new Map<CountryCode,string>();
let manifestWork:Promise<void>|undefined;
const countryWork=new Map<CountryCode,Promise<void>>();
const observations=new Map<string,ObservationState>();
const loadedChanges=new Map<CountryCode,{revision:string;summary:ChangeSummary}>();
const edge=()=>typeof caches!=="undefined"?(caches as CacheStorage&{default?:Cache}).default:undefined;
const date=(value:unknown):value is string=>typeof value==="string"&&/^\d{4}-\d{2}-\d{2}$/.test(value);
const revision=(value:unknown):value is string=>typeof value==="string"&&Number.isFinite(Date.parse(value))&&Date.parse(value)<=Date.now()+300000;

/** The feed or an older edge cache may still list markets this site no longer covers. */
export function servedMarkets(value:unknown):unknown{
 const m=value as MarketManifest|null;
 if(!m||typeof m!=="object"||!m.countries||typeof m.countries!=="object"||!Array.isArray(m.search))return value;
 return {...m,countries:Object.fromEntries(Object.entries(m.countries).filter(([code])=>Object.hasOwn(CURRENCIES,code))),search:m.search.filter(s=>Object.hasOwn(CURRENCIES,s?.countryCode??""))};
}
export function validateManifest(value:unknown):value is MarketManifest{
 if(!value||typeof value!=="object")return false;
 const m=value as MarketManifest;
 if(m.version!=="movent-manifest/1"||!revision(m.generatedAt)||!m.countries||!Array.isArray(m.search))return false;
 const entries=Object.entries(m.countries) as [CountryCode,MarketMetadata][];
 if(!entries.length||!entries.every(([code,c])=>code in CURRENCIES&&CURRENCIES[code]===c.currency&&date(c.asOf)&&c.asOf<=new Date().toISOString().slice(0,10)&&revision(c.revision)&&c.path===`data/countries/${code}.json`&&c.releaseStatus==="final"&&c.schedule&&date(c.schedule.validThrough)&&date(c.schedule.validFrom)&&Array.isArray(c.schedule.holidays)&&Number.isFinite(c.schedule.finalHour)&&Array.isArray(c.indices)&&Number.isInteger(c.stocks)&&c.stocks>=5&&Number.isInteger(c.tracked)&&c.tracked>=c.stocks&&c.overview?.eligibleCount===c.stocks&&c.overview?.sourceCount===c.tracked&&Number.isFinite(c.overview.movent)))return false;
 const seen=new Set<string>(),counts=new Map<string,number>();
 return m.search.every(s=>{const key=`${s.countryCode}:${s.ticker}`;if(seen.has(key)||!m.countries[s.countryCode as CountryCode]||typeof s.ticker!=="string"||typeof s.company!=="string"||typeof s.companyEn!=="string"||typeof s.available!=="boolean")return false;seen.add(key);counts.set(s.countryCode!,1+(counts.get(s.countryCode!)??0));return true})&&entries.every(([code,c])=>counts.get(code)===c.tracked);
}
export function validateShard(value:unknown,code:CountryCode,expected?:MarketMetadata):value is Shard{
 if(!value||typeof value!=="object")return false;
 const x=value as Shard,c=x.data;
 if(x.version!=="movent-country/1"||x.countryCode!==code||!revision(x.revision)||expected&&x.revision!==expected.revision||!c||CURRENCIES[code]!==c.currency||!date(c.asOf)||c.asOf>new Date().toISOString().slice(0,10)||c.releaseStatus!=="final"||!c.schedule||!Array.isArray(c.schedule.holidays)||!Array.isArray(c.stocks)||c.stocks.length<5||!Array.isArray(c.tracked)||!Array.isArray(c.markets)||!Array.isArray(c.sectors)||!Array.isArray(c.industries)||!Array.isArray(c.indices))return false;
 if(expected&&(c.asOf!==expected.asOf||c.stocks.length!==expected.stocks||c.tracked.length!==expected.tracked))return false;
 const seen=new Set<string>();
 return c.stocks.every(s=>{if(typeof s.ticker!=="string"||seen.has(s.ticker))return false;seen.add(s.ticker);return s.countryCode===code&&s.date===c.asOf&&Number.isFinite(s.movent)&&s.movent>=0&&s.movent<=100&&Number.isFinite(s.ratio20)&&s.ratio20>0&&Number.isFinite(s.dollarVolume)&&s.dollarVolume>0&&s.days5>=0&&s.days5<=s.observedDays5&&s.observedDays5<=5&&Array.isArray(s.history)&&s.history.length>0&&s.history.at(-1)?.date===c.asOf&&s.history.at(-1)?.movent===s.movent})&&c.indices.every(q=>typeof q.slug==="string"&&(q.price===null||Number.isFinite(q.price)&&q.price>0));
}
export function mergeManifest(previous:MarketManifest,candidate:MarketManifest){
 const kept=new Set<string>(),countries={...candidate.countries};
 for(const [code,old] of Object.entries(previous.countries)){
  const next=countries[code as CountryCode];
  if(old&&(!next||next.asOf<old.asOf||next.stocks<old.stocks*.85)){
   countries[code as CountryCode]={...old,retainedReason:"새 수집의 범위 또는 기준일이 후퇴하여 마지막 검증 자료를 유지합니다."};kept.add(code);
  }else if(old&&next&&old.revision===next.revision)countries[code as CountryCode]={...next,changes:next.changes??old.changes};
 }
 return {...candidate,countries,search:[...candidate.search.filter(s=>!kept.has(s.countryCode!)),...previous.search.filter(s=>kept.has(s.countryCode!))]};
}
function acceptManifest(value:unknown){
 const candidate=servedMarkets(value);
 if(!validateManifest(candidate)||Date.parse(candidate.generatedAt)<Date.parse(accepted.generatedAt))throw new Error("Invalid or older market manifest");
 accepted=mergeManifest(accepted,candidate);
}
async function refreshManifest(){
 health.lastAttemptAt=new Date().toISOString();
 try{
  const response=await fetch(`${DATA_ROOT}data/manifest.json?v=${Math.floor(Date.now()/300000)}`,{cache:"no-store",signal:AbortSignal.timeout(8000)});
  if(!response.ok)throw new Error("Manifest unavailable");
  acceptManifest(await response.json());expires=Date.now()+300000;
  health={source:"github",lastAttemptAt:health.lastAttemptAt,lastSuccessAt:new Date().toISOString(),fetchFailed:false,lastError:null};
  try{await edge()?.put("https://movent.kr/__cache/manifest-v1",new Response(JSON.stringify(accepted),{headers:{"Cache-Control":"public, max-age=86400","X-Movent-Fetched-At":String(Date.now())}}))}catch{/* Validated in-memory data remains available. */}
 }catch(error){expires=Date.now()+60000;health.fetchFailed=true;health.lastError=error instanceof Error?error.message.slice(0,120):"fetch-error"}
}
export const loadMarketManifest=cache(async()=>{
 if(!hydrated){hydrated=true;try{const hit=await edge()?.match("https://movent.kr/__cache/manifest-v1");if(hit){acceptManifest(await hit.json());expires=Number(hit.headers.get("X-Movent-Fetched-At"))+300000;health.source="edge-cache"}}catch{/* Use the verified bundled manifest. */}}
 if(Date.now()>=expires&&!manifestBusy){
  manifestBusy=true;manifestWork=refreshManifest().finally(()=>{manifestBusy=false;manifestWork=undefined});
 }
 // A stateless isolate may be discarded after this response. Await the validated manifest.
 if(manifestWork)await manifestWork;
 return accepted;
});
function sameChangeSummary(expected:ChangeSummary,actual:ChangeSummary){
 return Object.entries(actual).every(([key,count])=>expected[key as keyof ChangeSummary]===count);
}
async function remember(code:CountryCode,value:Shard,metadata:MarketMetadata|undefined){
 const published=verifiedChangeSummary(metadata);
 // Published counts and stock rows must use the same comparison flags on every isolate.
 const prior=published?undefined:await priorFor(code,value.data);
 const data=normalizeCountry(value.data,code,prior,Boolean(published));
 const changes=summarizeChanges(data);
 if(published&&!sameChangeSummary(published,changes)){
  throw new Error("Country comparison counts mismatch");
 }
 const snapshot={...data,revision:value.revision};countries.delete(code);countries.set(code,snapshot);
 loadedChanges.set(code,{revision:value.revision,summary:changes});
 const state=observationState(data),key=`${code}/${state.asOf}`;observations.set(key,state);while(observations.size>18)observations.delete(observations.keys().next().value!);
 const ctx=getRequestExecutionContext();if(ctx)ctx.waitUntil((async()=>{try{
  await edge()?.put(`https://movent.kr/__cache/observations-v2/${key}`,Response.json(state,{headers:{"Cache-Control":"public, max-age=604800"}}));
  if(!published)await edge()?.put(`https://movent.kr/__cache/changes-v1/${code}/${encodeURIComponent(value.revision)}`,Response.json(changes,{headers:{"Cache-Control":"public, max-age=604800"}}));
 }catch{/* A missing prior record remains explicitly unknown. */}})());
 return snapshot;
}
async function priorFor(code:CountryCode,source:LiveCountryDataset){
 const previous=previousSession(source.asOf,source.schedule);if(!previous)return undefined;
 const key=`${code}/${previous}`,memory=observations.get(key);if(memory)return memory;
 try{const hit=await edge()?.match(`https://movent.kr/__cache/observations-v2/${key}`);if(hit){const state=await hit.json() as ObservationState;if(state.asOf===previous&&state.states)return state}}catch{/* Never infer absent prior flags. */}
 return undefined;
}
async function refreshCountry(code:CountryCode,meta:MarketMetadata){
 try{
  const response=await fetch(`${DATA_ROOT}${meta.path}?v=${encodeURIComponent(meta.revision)}`,{cache:"no-store",signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw new Error("Country data unavailable");
  const value:unknown=await response.json();if(!validateShard(value,code,meta))throw new Error("Country revision mismatch");
  const old=countries.get(code);if(old&&(value.data.asOf<old.asOf||value.data.stocks.length<old.stocks.length*.85))throw new Error("Country coverage regressed");
  await remember(code,value,meta);countryErrors.delete(code);retryAfter.set(code,Date.now()+300000);
  try{await edge()?.put(`https://movent.kr/__cache/country-v1/${code}/${encodeURIComponent(meta.revision)}`,new Response(JSON.stringify(value),{headers:{"Cache-Control":"public, max-age=86400"}}))}catch{/* The resolved snapshot remains usable. */}
 }catch(error){console.error(`Could not load ${code}:`,error);countryErrors.set(code,error instanceof Error?error.message.slice(0,120):"fetch-error");retryAfter.set(code,Date.now()+60000)}
}
export const loadCountrySnapshot=cache(async(code:CountryCode):Promise<CountrySnapshot|undefined>=>{
 const manifest=await loadMarketManifest(),meta=manifest.countries[code];if(!meta)return undefined;
 let current=countries.get(code);
 if(current?.revision===meta.revision){
  const published=verifiedChangeSummary(meta),loaded=loadedChanges.get(code);
  if(!published||(loaded?.revision===meta.revision&&sameChangeSummary(published,loaded.summary)))return current;
  // A previously legacy revision can gain a published summary on the next manifest refresh.
  countries.delete(code);
  retryAfter.delete(code);
  current=undefined;
 }
 try{const hit=await edge()?.match(`https://movent.kr/__cache/country-v1/${code}/${encodeURIComponent(meta.revision)}`);if(hit){const value:unknown=await hit.json();if(validateShard(value,code,meta))return await remember(code,value,meta)}}catch{/* Fall back to the packaged country. */}
 let fallback=current;
 if(!fallback){
  const assets=(getRequestExecutionContext() as AssetContext|null)?.assets;
  if(assets){try{const response=await assets.fetch(new Request(`https://movent.kr/data/countries/${code}.json`));if(response.ok){const value:unknown=await response.json();if(validateShard(value,code,bundled.countries[code]))fallback=await remember(code,value,bundled.countries[code])}}catch{/* Continue to the remote shard. */}}
 }
 if(fallback?.revision===meta.revision)return fallback;
 if(!busy.has(code)&&Date.now()>=(retryAfter.get(code)??0)){
  busy.add(code);const work=refreshCountry(code,meta).finally(()=>{busy.delete(code);countryWork.delete(code)});countryWork.set(code,work);
 }
 if(countryWork.has(code))await countryWork.get(code);
 const resolved=countries.get(code);
 return resolved?.revision===meta.revision?resolved:fallback;
});
export function getMarketFeedHealth(){return {...health,refreshing:manifestBusy||busy.size>0,countryErrors:Object.fromEntries(countryErrors)}}
export const getMarketMetadata=cache(async()=>{
 const manifest=await loadMarketManifest();
 const entries=await Promise.all(Object.entries(manifest.countries).map(async([code,meta])=>{
  if(!meta||verifiedChangeSummary(meta))return [code,meta] as const;
  const memory=loadedChanges.get(code as CountryCode);
  if(memory?.revision===meta.revision)return [code,{...meta,changes:memory.summary}] as const;
  try{
   const hit=await edge()?.match(`https://movent.kr/__cache/changes-v1/${code}/${encodeURIComponent(meta.revision)}`);
   if(hit){
    const fallback={...meta,changes:await hit.json() as ChangeSummary};
    if(verifiedChangeSummary(fallback))return [code,fallback] as const;
   }
  }catch{/* Counts stay unavailable until verified. */}
  return [code,meta] as const;
 }));
 return Object.fromEntries(entries) as MarketManifest["countries"];
});
export const getCountryStatus=cache(async(code:CountryCode)=>{
 const snapshot=await loadCountrySnapshot(code);
 if(!snapshot)return undefined;
 return {asOf:snapshot.asOf,revision:snapshot.revision,releaseStatus:snapshot.releaseStatus,schedule:snapshot.schedule,stocks:snapshot.stocks.length,tracked:snapshot.tracked.length,sampleKind:snapshot.sampleKind,lastSuccessAt:snapshot.lastSuccessAt};
});
