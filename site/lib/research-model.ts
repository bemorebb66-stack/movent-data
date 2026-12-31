import seeds from "../data/observation-seeds.json";
import {classify,exclusionReason,taxonomyVersion,type OccurrenceChange} from "./classification";
import {previousSession} from "./freshness";
import type {CountryCode} from "./country-model";
import type {LiveCountryDataset} from "./live-country-data";
import type {Stock} from "./data";

export type ObservationState={asOf:string;states:Record<string,{date:string;anomalous:boolean;quality:string}>};
export type ChangeSummary=Record<OccurrenceChange,number>&{asOf:string;previousDate:string|null;total:number};
export function observationState(source:LiveCountryDataset):ObservationState{return {asOf:source.asOf,states:Object.fromEntries(source.stocks.map(s=>[s.ticker,{date:s.date,anomalous:s.anomalous,quality:s.quality}]))}}
export function summarizeChanges(source:LiveCountryDataset):ChangeSummary{
 const result:ChangeSummary={new:0,continuing:0,ended:0,none:0,insufficient:0,asOf:source.asOf,previousDate:previousSession(source.asOf,source.schedule),total:source.stocks.length};
 for(const s of source.stocks)result[s.occurrenceChange??"insufficient"]++;
 return result;
}
export function normalizeCountry(source:LiveCountryDataset,code:CountryCode,prior?:ObservationState,historyOnly=false):LiveCountryDataset{
 if(!prior&&source.researchVersion==="movent-research/2026-10-28.2"&&source.classificationVersion===taxonomyVersion&&source.stocks.every(s=>s.classificationVersion===taxonomyVersion&&s.occurrenceChange&&s.comparisonAfter))return source;
 const classifications=new Map<string,ReturnType<typeof classify>>();
 const classification=(sector:string,industry:string)=>{const key=`${sector}|${industry}`;let result=classifications.get(key);if(!result){result=classify(code,sector,industry);classifications.set(key,result)}return result};
 const previous=previousSession(source.asOf,source.schedule),seed=(seeds as Record<string,ObservationState>)[code];
 const observations=historyOnly?undefined:prior?.asOf===previous?prior:seed?.asOf===previous?seed:undefined;
 const tracked=source.tracked.map(t=>({...t,...classification(t.sourceSector??t.sector,t.sourceIndustry??t.industry),...exclusionReason(t.status,t.reason)}));
 const stocks=source.stocks.map(s=>{
  const p=s.history.find(h=>h.date===previous),state=observations?.states[s.ticker];
  const known=previous&&s.quality!=="sensitive"&&!s.history.at(-1)?.estimated&&(typeof p?.anomalous==="boolean"&&!p.estimated||state?.date===previous&&typeof state.anomalous==="boolean"&&state.quality!=="sensitive");
  const was=typeof p?.anomalous==="boolean"&&!p.estimated?p.anomalous:state?.anomalous;
  const occurrenceChange:OccurrenceChange=!known?"insufficient":s.anomalous?(was?"continuing":"new"):(was?"ended":"none");
  const exact=Number.isFinite(s.medianTurnover20)&&s.medianTurnover20!>0;
  return {...s,...classification(s.sourceSector??s.sector,s.sourceIndustry??s.industry),medianTurnover20:exact?s.medianTurnover20:s.ratio20>0?s.dollarVolume/s.ratio20:null,medianTurnover20Basis:exact?s.medianTurnover20Basis??"published":"ratio-derived",occurrenceChange,comparisonDate:known?previous:null,comparisonBefore:s.comparisonBefore??{source:s.breadthSource,count:s.breadthTotal}};
 });
 type Cohort={total:number;anomalous:number};const industries=new Map<string,Cohort>(),sectors=new Map<string,Cohort>();
 const add=(map:Map<string,Cohort>,key:string,s:Stock)=>{const group=map.get(key)??{total:0,anomalous:0};group.total++;group.anomalous+=Number(s.anomalous);map.set(key,group)};
 for(const s of stocks){if(s.quality==="sensitive")continue;if(s.industryId)add(industries,s.industryId,s);if(s.sectorId!=="UNKNOWN")add(sectors,s.sectorId!,s)}
 for(const s of stocks){
  const own=s.quality!=="sensitive"?1:0,industry=s.industryId?industries.get(s.industryId):undefined,sector=s.sectorId!=="UNKNOWN"?sectors.get(s.sectorId!):undefined;
  const industryOk=Boolean(industry&&industry.total-own>=5),useIndustry=industryOk||!sector&&Boolean(industry),rows=useIndustry?industry:sector;
  const count=rows?rows.total-own:0,available=count>=5;
  const anomalous=rows?rows.anomalous-Number(own&&s.anomalous):0;
  s.breadthTotal=count;s.breadthCount=anomalous;s.breadth=available?Math.round(1000*anomalous/count)/10:0;s.breadthAvailable=available;
  s.breadthSource=useIndustry?"industry":sector?"sector_fallback":"unavailable";
  s.comparisonGroupId=rows?(useIndustry?s.industryId!:`${code}-S-${s.sectorId}`):null;
  s.comparisonAfter={source:s.breadthSource,count};s.breadthChange5d=null;s.industryAvailable=industryOk;
  s.industryRoute=s.industryId?`/stocks?country=${code}&industry=${s.industryId}`:null;s.sectorRoute=s.sectorId!=="UNKNOWN"?`/stocks?country=${code}&sector=${s.sectorId}`:null;
 }
 const definitions=(key:"sectorSlug"|"industrySlug",name:"sector"|"industry")=>[...new Map(stocks.map(s=>[s[key],{slug:s[key],name:s[name]}])).values()].sort((a,b)=>a.name.localeCompare(b.name,"ko"));
 return {...source,stocks,tracked,sectors:definitions("sectorSlug","sector"),industries:definitions("industrySlug","industry"),classificationVersion:taxonomyVersion,researchVersion:"movent-research/2026-10-28.2"};
}
export function comparisonPeers(stock:Stock,stocks:Stock[]){
 if(!stock.comparisonGroupId)return [];
 return stocks.filter(p=>p.ticker!==stock.ticker&&p.quality!=="sensitive"&&(stock.breadthSource==="industry"?p.industryId===stock.industryId:p.sectorId===stock.sectorId&&p.sectorId!=="UNKNOWN"));
}
