import payloadJson from "../data/movent.json";
import universeJson from "../data/universe.json";
import { koreanCompanyName, koreanSectorName } from "./localize";
import { dataFreshness } from "./freshness";
import {instrumentMetadata,type InstrumentMetadata} from "./country-model";
import type {ResearchFields} from "./classification";

export type HistoryPoint = { date: string; movent: number; price: number | null; estimated?:boolean;anomalous?:boolean };
export type Stock = Partial<InstrumentMetadata> & ResearchFields & {
  date: string; ticker: string; company: string; companyEn: string; sector: string; sectorSlug: string;
  industry: string; industrySlug: string; price: number | null; priceChange: number | null;
  dollarVolume: number; relativeActivity: number; activity: number; persistence: number;
  breadth: number; breadthCount: number; breadthTotal: number; breadthSource: string;
  industryAvailable: boolean; industryRoute: string | null; sectorRoute: string | null;
  movent: number; change1d: number | null; change5d: number | null; change20d: number | null;
  days5: number; days20: number; history: HistoryPoint[];
  ratio20:number;robustZ:number;baseline:number;anomalous:boolean;observedDays5:number;streak:number;
  breadthAvailable:boolean;breadthChange5d:number|null;baselineEstimated:number;quality:string;sensitivity:number;
};
export type Group = {
  date: string; slug: string; name: string; movent: number; change1d: number | null;
  change5d: number | null; change20d: number | null; activity: number; persistence: number;
  breadth: number; count: number; total: number; dollarVolume: number; sector?: string;
};
export type MarketSector = Omit<Group,"date"|"change1d"|"change20d"|"dollarVolume">;
export type Market = Omit<Group,"dollarVolume"> & { sourceTotal:number; sectorSlugs:string[]; constituents:string[]; history:{date:string;movent:number}[];sectors:MarketSector[] };
export type DataStatus="eligible"|"low_liquidity"|"insufficient_recent_activity"|"insufficient_history"|"data_unavailable"|"data_gap"|"partial_group_data"|"unsupported"|"stale";
export type TrackedStock=ResearchFields&{ticker:string;company:string;companyEn:string;sector:string;industry:string;status:DataStatus;reason:string|null};
export type HomeData = { asOf: string; markets:Market[]; biggestChanges: Stock[]; highestMovent: Stock[];
  industriesHeatingUp: Group[]; highestIndustries: Group[]; persistentStocks:Stock[]; coolingStocks:Stock[];
  newStocks:Stock[];broadeningStocks:Stock[]; totals:{newStocks:number;broadeningStocks:number;industriesHeatingUp:number;persistentStocks:number;coolingStocks:number} };
type Payload = { version: string; asOf: string; generatedAt?:string; methodVersion?:string;universeSnapshotId?:string;releaseStatus?:string;sessionValidation?:string;counts: {stocks:number;industries:number;sectors:number};
  stocks: Stock[]; industries: Group[]; sectors: Group[]; markets:Market[] };

const rawPayload = payloadJson as unknown as Payload;
const payload:Payload={
  ...rawPayload,
  stocks:rawPayload.stocks.map(stock=>{
    return {...stock,companyEn:stock.company,company:koreanCompanyName(stock.ticker,stock.company),sector:koreanSectorName(stock.sector)};
  }),
  industries:rawPayload.industries.map(group=>({...group,sector:group.sector?koreanSectorName(group.sector):group.sector})),
  sectors:rawPayload.sectors.map(group=>({...group,name:koreanSectorName(group.name)})),
  markets:rawPayload.markets.map(market=>({...market,sectors:market.sectors.map(group=>({...group,name:koreanSectorName(group.name)}))})),
};
const rawUniverse=universeJson as unknown as {asOf:string;tracked:number;stocks:Array<Omit<TrackedStock,"companyEn">>};
const universe={...rawUniverse,stocks:rawUniverse.stocks.map(stock=>({...stock,companyEn:stock.company,company:koreanCompanyName(stock.ticker,stock.company),sector:koreanSectorName(stock.sector)}))};
const stocksByTicker = new Map(payload.stocks.map(stock => [stock.ticker, stock]));
const industriesBySlug = new Map(payload.industries.map(group => [group.slug, group]));
const sectorsBySlug = new Map(payload.sectors.map(group => [group.slug, group]));
const marketsBySlug = new Map(payload.markets.map(group => [group.slug, group]));
const trackedByTicker=new Map(universe.stocks.map(stock=>[stock.ticker,stock]));
const sortedScores=payload.stocks.map(stock=>stock.movent).sort((a,b)=>a-b);
export const asOf = payload.asOf;
export const dataCounts = payload.counts;
export const trackedCount=universe.tracked;
export const methodVersion=payload.methodVersion??"v1.0";
export const universeSnapshotId=payload.universeSnapshotId??`us-equities-${payload.asOf}`;
export const excludedCount=Math.max(0,trackedCount-dataCounts.stocks);
export const coverageRate=trackedCount?100*dataCounts.stocks/trackedCount:0;
export const releaseStatus=payload.releaseStatus??"update_delayed";
export const dataRevision=payload.generatedAt??`${asOf}:${methodVersion}`;
export function getDataFreshness(now=new Date()){return dataFreshness(asOf,releaseStatus,now)}
export const sessionStatus=payload.sessionValidation??"unknown";

function descNullable<T>(value:(item:T)=>number|null){return (a:T,b:T)=>(value(b)??-Infinity)-(value(a)??-Infinity)}
export function getHomeData(): HomeData {
  const reliable=payload.stocks.filter(s=>s.quality!=="sensitive");
  const rising=reliable.filter(s=>s.ratio20>=1.5).sort((a,b)=>b.ratio20-a.ratio20);
  const persisting=reliable.filter(s=>s.days5>=3&&s.observedDays5===5).sort((a,b)=>b.streak-a.streak||b.ratio20-a.ratio20);
  const broadening=reliable.filter(s=>s.anomalous&&s.breadthAvailable&&s.breadth>=20).sort((a,b)=>b.breadth-a.breadth||b.movent-a.movent);
  const fading=reliable.filter(s=>!s.anomalous&&s.days5>=2).sort((a,b)=>(a.change5d??0)-(b.change5d??0));
  const industries=payload.industries.filter(i=>i.count>=2&&i.breadth>=20).sort((a,b)=>b.breadth-a.breadth);
  return {
  asOf,
  totals:{newStocks:rising.length,broadeningStocks:broadening.length,industriesHeatingUp:industries.length,persistentStocks:persisting.length,coolingStocks:fading.length},
  markets:payload.markets,
  biggestChanges:[...payload.stocks].filter(s=>s.change5d!==null).sort(descNullable(s=>s.change5d)).slice(0,10),
  highestMovent:[...payload.stocks].sort((a,b)=>b.movent-a.movent).slice(0,10),
  industriesHeatingUp:industries.slice(0,10),
  highestIndustries:[...payload.industries].sort((a,b)=>b.movent-a.movent).slice(0,10),
  persistentStocks:persisting.slice(0,10),coolingStocks:fading.slice(0,10),newStocks:rising.slice(0,10),broadeningStocks:broadening.slice(0,10),
}; }
export type SearchStock = { instrumentId?:string;countryCode?:string;exchangeCode?:string|null;ticker: string; company: string; companyEn:string; movent: number|null; change5d:number|null; percentile:number|null; phase:string|null; available:boolean; status:DataStatus; reason:string|null };
let searchIndex:SearchStock[]|undefined;
export function getSearchIndex(): SearchStock[] { return searchIndex??=universe.stocks.map(({ticker,company,companyEn,status,reason})=>{const stock=stocksByTicker.get(ticker);return {...instrumentMetadata(ticker,"US","USD",stock),ticker,company,companyEn,movent:stock?.movent??null,change5d:stock?.change5d??null,percentile:stock?getPercentile(stock.movent):null,phase:stock?getChangePhase(stock):null,available:Boolean(stock),status,reason}}); }
export function searchStocks(query:string): SearchStock[] { const needle=query.trim().toLowerCase(); if(!needle)return []; return getSearchIndex().filter(s=>s.ticker.toLowerCase().includes(needle)||s.company.toLowerCase().includes(needle)||s.companyEn.toLowerCase().includes(needle)).slice(0,10); }
export function getStock(ticker:string): Stock|undefined { const key=ticker.toUpperCase(); if(!key.includes(":"))return stocksByTicker.get(key);return payload.stocks.find(s=>instrumentMetadata(s.ticker,"US","USD",s).instrumentId===key); }
export function getTrackedStock(ticker:string):TrackedStock|undefined{return trackedByTicker.get(ticker.toUpperCase())}
export function getPercentile(score:number){let low=0,high=sortedScores.length;while(low<high){const mid=(low+high)>>>1;if(sortedScores[mid]<=score)low=mid+1;else high=mid}return Math.min(99,Math.max(1,Math.round(100*low/sortedScores.length)))}
export function getActivityLevel(score:number){if(score<40)return "평소보다 낮음";if(score<79.1)return "평소 범위·완만한 증가";return "높은 이례성"}
export function getChangePhase(stock:Pick<Stock,"anomalous"|"days5"|"observedDays5">){if(stock.anomalous)return stock.days5>=3&&stock.observedDays5===5?"반복 발생":"이례적 활동";return stock.days5>=2?"활동 진정":"일반 활동"}
export function getBreadthState(value:number){return value>=20?"동종군 동반":"참여 제한"}
/** @deprecated Use the three explicit signal dimensions instead. */
export function getState(stock:Pick<Stock,"anomalous"|"days5"|"observedDays5">){return getChangePhase(stock)}
export function getMoventHistory(ticker:string,range=60):HistoryPoint[]{return getStock(ticker)?.history.slice(-range)??[]}
export function getIndustry(slug:string){const industry=industriesBySlug.get(slug);if(!industry)return undefined;return {...industry,constituents:payload.stocks.filter(s=>s.industrySlug===slug).sort((a,b)=>b.movent-a.movent)}}
export function getSector(slug:string){const sector=sectorsBySlug.get(slug);if(!sector)return undefined;return {...sector,industries:payload.industries.filter(i=>i.sector===sector.name).sort((a,b)=>b.movent-a.movent)}}
export function getMarket(slug:string){const market=marketsBySlug.get(slug);if(!market)return undefined;const memberSet=new Set(market.constituents);return {...market,sectors:[...market.sectors].sort((a,b)=>b.movent-a.movent),stocks:payload.stocks.filter(s=>memberSet.has(s.ticker)).sort((a,b)=>b.movent-a.movent)}}
export function getStockComparison(stock:Stock){return {stock,industry:getIndustry(stock.industrySlug),sector:getSector(stock.sectorSlug)}}
export function getWatchStocks(){return payload.stocks.map(({ticker,company,date,movent,change5d,ratio20,anomalous,days5,observedDays5,streak,breadth,breadthCount,breadthTotal,breadthAvailable,breadthSource,industry,industrySlug,sector,sectorSlug,quality,baselineEstimated,sensitivity})=>({ticker,company,date,movent,change5d,ratio20,anomalous,days5,observedDays5,streak,breadth,breadthCount,breadthTotal,breadthAvailable,breadthSource,industry,industrySlug,sector,sectorSlug,quality,baselineEstimated,sensitivity}))}
export function getStatus(score:number){return getActivityLevel(score)}
export function getAllStocks(){return [...payload.stocks]}
export function getAllIndustries(){return [...payload.industries]}
export function getAllSectors(){return [...payload.sectors]}
export function getAllMarkets(){return [...payload.markets]}
export function getTrackedRows(){return [...universe.stocks]}
