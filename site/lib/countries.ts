import type {Stock,TrackedStock} from "./data";
import {aggregate,aggregateHistory,countryDefinitions,countryForTicker,instrumentMetadata,type CountryCode,type InstrumentMetadata} from "./country-model";
import {marketFreshness,type ExchangeSchedule} from "./freshness";
import type {IndexQuote} from "./live-country-data";
import {loadMarketManifest,loadCountrySnapshot,type CountrySnapshot} from "./market-store";
import {koreanCompanyName,koreanSectorName} from "./localize";
import {cache} from "react";

type GroupDefinition={slug:string;name:string;sourceTotal:number;constituents:string[];scope?:string;sourceUrl?:string;membershipAsOf?:string};
export type CountryDataset={asOf:string;releaseStatus:string;schedule:ExchangeSchedule;stocks:Stock[];tracked:(TrackedStock&Partial<InstrumentMetadata>)[];
 markets:GroupDefinition[];sectors:{slug:string;name:string}[];industries:{slug:string;name:string}[];indices:IndexQuote[];sampleKind:string;coverageNote:string;revision:string;lastSuccessAt?:string;currency:string;methodVersion:string};

// Derived data is reusable across requests, but never across feed revisions.
// Weak keys let the previous snapshot and its histories be collected together.
type SnapshotFeed={generatedAt:string;countries:Partial<Record<CountryCode,CountrySnapshot>>};
const derived=new WeakMap<object,Map<string,unknown>>();
function memo<T>(feed:object,key:string,build:()=>T):T{
 let values=derived.get(feed);
 if(!values){values=new Map();derived.set(feed,values)}
 if(!values.has(key))values.set(key,build());
 return values.get(key) as T;
}
const singleCountryFeed=cache(async(code:CountryCode):Promise<SnapshotFeed>=>{
 const snapshot=await loadCountrySnapshot(code);
 return snapshot?memo(snapshot,"feed",()=>({generatedAt:snapshot.revision,countries:{[code]:snapshot}})):{generatedAt:"",countries:{}};
});
function datasetFor(feed:SnapshotFeed,code:CountryCode):CountryDataset|undefined{
 return memo(feed,`dataset:${code}`,()=>{
  const live=feed.countries[code];
  if(live)return {...live,revision:feed.generatedAt,stocks:code==="US"?live.stocks.map(s=>({...s,companyEn:s.companyEn??s.company,company:koreanCompanyName(s.ticker,s.company),sector:koreanSectorName(s.sector)})):live.stocks};
 });
}
function stocksFor(feed:SnapshotFeed,code:CountryCode){
 return memo(feed,`stocks:${code}`,()=>{
  const source=datasetFor(feed,code),definition=countryDefinitions.find(c=>c.countryCode===code)!;
  const memberships=new Map<string,string[]>();
  for(const m of source?.markets??[])for(const ticker of m.constituents)memberships.set(ticker,[...(memberships.get(ticker)??[]),m.slug]);
  return (source?.stocks??[]).map(stock=>({...stock,...instrumentMetadata(stock.ticker,code,definition.currency,{...stock,indexMemberships:[...new Set([...(stock.indexMemberships??[]),...(memberships.get(stock.ticker)??[])])]})}));
 });
}
function groupsFor(feed:SnapshotFeed,code:CountryCode){
 return memo(feed,`groups:${code}`,()=>{
  const source=datasetFor(feed,code),stocks=stocksFor(feed,code),tracked=source?.tracked??[];
  const groups=(items:{slug:string;name:string}[],key:"sector"|"industry",slugKey:"sectorSlug"|"industrySlug",path:string)=>{
   const members=new Map<string,typeof stocks>(),totals=new Map<string,number>();
   for(const s of stocks){const rows=members.get(s[slugKey])??[];rows.push(s);members.set(s[slugKey],rows)}
   for(const s of tracked)totals.set(s[key],(totals.get(s[key])??0)+1);
   return items.map(g=>({...aggregate(members.get(g.slug)??[],totals.get(g.name)??0),name:code==="US"&&key==="sector"?koreanSectorName(g.name):g.name,slug:g.slug,href:`/stocks?country=${code}&${key}=${key==="sector"?(members.get(g.slug)?.[0]?.sectorId??""):(members.get(g.slug)?.[0]?.industryId??"")}`}));
  };
  return {
   markets:(source?.markets??[]).map(g=>({...aggregate(stocks.filter(s=>s.indexMemberships.includes(g.slug)),g.sourceTotal),name:g.name,slug:g.slug,href:`/markets/${g.slug}`,scope:g.scope,sourceUrl:g.sourceUrl,membershipAsOf:g.membershipAsOf})),
   sectors:groups(source?.sectors??[],"sector","sectorSlug","sectors"),
   industries:groups(source?.industries??[],"industry","industrySlug","industries"),
  };
 });
}
function overviewFor(feed:SnapshotFeed,def:typeof countryDefinitions[number]){
 const source=datasetFor(feed,def.countryCode);
 const values=memo(feed,`overview:${def.countryCode}`,()=>{
  const groups=groupsFor(feed,def.countryCode);
  const leading=<T extends {movent:number|null}>(rows:T[])=>rows.reduce<T|null>((best,g)=>g.movent!==null&&(!best||(g.movent>(best.movent??-1)))?g:best,null);
  return {...aggregate(stocksFor(feed,def.countryCode),source?.tracked.length??0),leadingMarket:leading(groups.markets),leadingSector:leading(groups.sectors.filter(g=>g.name!=="섹터 미분류"&&g.name!=="업종 미분류"))};
 });
 return {...def,asOf:source?.asOf??null,sampleKind:source?.sampleKind??"",revision:source?.revision??"",dataStatus:source?(marketFreshness(source.asOf,source.releaseStatus,new Date(),source.schedule).delayed?"stale":"ready"):"preparing",...values};
}
export const getCountryDataset=cache(async(code:CountryCode="US")=>datasetFor(await singleCountryFeed(code),code));
export const getCountryStocks=cache(async(code:CountryCode="US")=>stocksFor(await singleCountryFeed(code),code));
export const getCountryDetail=cache(async(code:CountryCode="US")=>{
 const feed=await singleCountryFeed(code);
 return memo(feed,`detail:${code}`,()=>{
  const source=datasetFor(feed,code),stocks=stocksFor(feed,code),tracked=source?.tracked??[],included=new Set(stocks.map(s=>s.ticker));
  const marketCapGroups=(["large","mid","small"] as const).map((bucket,index)=>{
   const members=stocks.filter(s=>s.marketCapBucket===bucket),sourceMembers=tracked.filter(s=>s.marketCapBucket===bucket);
   return {...aggregate(members,sourceMembers.length),name:["대형주","중형주","소형주"][index],bucket,sourceKnown:sourceMembers.length>0};
  });
  return {stocks,excluded:tracked.filter(t=>!included.has(t.ticker)),history:aggregateHistory(stocks),marketCapGroups,indices:source?.indices??[],sampleKind:source?.sampleKind??"",coverageNote:source?.coverageNote??"",revision:source?.revision??"",schedule:source?.schedule,...groupsFor(feed,code)};
 });
});
export const getCountries=cache(async()=>{
 const manifest=await loadMarketManifest();
 // The public search feed publishes one phase per eligible stock. Both active
 // phases encode the collector's anomalous flag, preserving the exact count.
 const counts=new Map<string,{eligible:number;active:number}>();
 for(const stock of manifest.search){
  if(!stock.available||!stock.countryCode)continue;
  const count=counts.get(stock.countryCode)??{eligible:0,active:0};
  count.eligible++;
  if(stock.phase==="이례적 활동"||stock.phase==="반복 발생")count.active++;
  counts.set(stock.countryCode,count);
 }
 return countryDefinitions.map(def=>{
  const meta=manifest.countries[def.countryCode],values=meta?.overview??{...aggregate([],0),leadingMarket:null,leadingSector:null};
  const count=counts.get(def.countryCode);
  const anomalousCount=count&&count.eligible===values.eligibleCount&&Math.round(1000*count.active/count.eligible)/10===values.breadth?count.active:null;
  return {...def,anomalousCount,asOf:meta?.asOf??null,sampleKind:meta?.sampleKind??"",revision:meta?.revision??"",dataStatus:meta?(marketFreshness(meta.asOf,meta.releaseStatus,new Date(),meta.schedule).delayed?"stale":"ready"):"preparing",...values,leadingSector:values.leadingSector?{...values.leadingSector,name:def.countryCode==="US"?koreanSectorName(values.leadingSector.name):values.leadingSector.name}:null};
 });
});
export const getCountry=cache(async(slug:string)=>{
 const definition=countryDefinitions.find(c=>c.slug===slug);
 // An index/unknown route must not compute every country's full history.
 return definition?overviewFor(await singleCountryFeed(definition.countryCode),definition):undefined;
});
export const getGlobalSearchIndex=cache(async()=>{
 const manifest=await loadMarketManifest();
 return memo(manifest,"search",()=>manifest.search.map(s=>s.countryCode==="US"?{...s,company:koreanCompanyName(s.ticker,s.company)}:s));
});
export const getLiveTracked=cache(async(ticker:string)=>{
 const code=countryForTicker(ticker),key=ticker.toUpperCase().split(":").at(-1)!,definition=countryDefinitions.find(d=>d.countryCode===code)!,source=await getCountryDataset(code),tracked=source?.tracked.find(t=>t.ticker.toUpperCase()===key);
 if(tracked&&source)return {tracked,source,definition};
});
export const getLiveStock=cache(async(ticker:string)=>{
 const code=countryForTicker(ticker),key=ticker.toUpperCase(),definition=countryDefinitions.find(d=>d.countryCode===code)!,source=await getCountryDataset(code),stock=(await getCountryStocks(code)).find(s=>s.ticker.toUpperCase()===key.split(":").at(-1)||s.instrumentId.toUpperCase()===key);
 if(stock&&source)return {stock,source,definition};
});
