import type {Stock,TrackedStock} from "./data";
export type ExplorerStock=Pick<Stock,"ticker"|"company"|"companyEn"|"date"|"movent"|"change5d"|"ratio20"|"anomalous"|"days5"|"observedDays5"|"streak"|"breadth"|"breadthCount"|"breadthTotal"|"breadthAvailable"|"breadthSource"|"industry"|"industrySlug"|"sector"|"sectorSlug"|"quality"|"baselineEstimated"|"sensitivity"|"sectorId"|"industryId"|"classificationVersion"|"comparisonGroupId"|"dollarVolume"|"medianTurnover20"|"medianTurnover20Basis"|"indexMemberships"|"occurrenceChange">&{available:true;status:"eligible"};
export type ExplorerMissing=Pick<TrackedStock,"ticker"|"company"|"companyEn"|"sector"|"industry"|"sectorId"|"industryId"|"status"|"reason"|"exclusionCode"|"exclusionLabel">&{available:false;date:string;indexMemberships:string[]};
export type ExplorerEntry=ExplorerStock|ExplorerMissing;
export type ExplorerFilters={q:string;market:string;sector:string;industry:string;minRatio:string;minTurnover:string;minBaseline:string;occurrence:string;sort:string;availability:string;mode:string;page:number;includeSensitive:boolean};
export const defaultFilters:ExplorerFilters={q:"",market:"",sector:"",industry:"",minRatio:"",minTurnover:"",minBaseline:"",occurrence:"",sort:"ratio",availability:"all",mode:"compare",page:1,includeSensitive:false};
export function parseFilters(params:URLSearchParams):ExplorerFilters{
 const f={...defaultFilters};
 for(const k of ["q","market","sector","industry","minRatio","minTurnover","minBaseline"] as const)f[k]=(params.get(k)??"").slice(0,200);
 for(const k of ["minRatio","minTurnover","minBaseline"] as const)if(!Number.isFinite(Number(f[k]))||Number(f[k])<0)f[k]="";
 const allowed={occurrence:["","new","continuing","ended","insufficient","today","streak3","industry"],sort:["ratio","turnover","baseline","score","streak","breadth","company"],availability:["all","eligible","unavailable"],mode:["compare","scale"]};
 for(const k of Object.keys(allowed) as (keyof typeof allowed)[])if(allowed[k].includes(params.get(k)??""))f[k]=params.get(k)??f[k];
 f.page=Math.max(1,Math.min(100000,Math.floor(Number(params.get("page"))||1)));f.includeSensitive=params.get("sensitive")==="1";return f;
}
export function filterQuery(f:ExplorerFilters,country:string){
 const p=new URLSearchParams({country});
 for(const k of ["q","market","sector","industry","minRatio","minTurnover","minBaseline","occurrence","sort","availability","mode"] as const)if(f[k]&&f[k]!==defaultFilters[k])p.set(k,f[k]);
 if(f.page>1)p.set("page",String(f.page));if(f.includeSensitive)p.set("sensitive","1");return p.toString();
}
export function exploreRows(rows:ExplorerEntry[],f:ExplorerFilters){
 const q=f.q.trim().toLowerCase();
 const result=rows.filter(s=>{
  if(q&&!`${s.ticker} ${s.company} ${s.companyEn}`.toLowerCase().includes(q))return false;
  if(f.market&&!s.indexMemberships?.includes(f.market)||f.sector&&s.sectorId!==f.sector||f.industry&&s.industryId!==f.industry)return false;
  if(f.availability==="eligible"&&!s.available||f.availability==="unavailable"&&s.available)return false;
  if(!s.available)return !f.occurrence&&!Number(f.minRatio)&&!Number(f.minTurnover)&&!Number(f.minBaseline);
  if(!f.includeSensitive&&s.quality==="sensitive")return false;
  if(Number(f.minRatio)&&(!Number.isFinite(s.ratio20)||s.ratio20<Number(f.minRatio)))return false;
  if(Number(f.minTurnover)&&s.dollarVolume<Number(f.minTurnover)||Number(f.minBaseline)&&(s.medianTurnover20==null||s.medianTurnover20<Number(f.minBaseline)))return false;
  if(f.occurrence==="today"&&!s.anomalous||f.occurrence==="streak3"&&(!s.anomalous||s.streak<3))return false;
  if(f.occurrence==="industry"&&(!s.anomalous||s.breadthSource!=="industry"||!s.breadthAvailable||s.breadth<20))return false;
  if(["new","continuing","ended","insufficient"].includes(f.occurrence)&&s.occurrenceChange!==f.occurrence)return false;
  return true;
 });
 const value=(s:ExplorerStock)=>f.sort==="turnover"?s.dollarVolume:f.sort==="baseline"?s.medianTurnover20??-Infinity:f.sort==="score"?s.movent:f.sort==="streak"?s.streak:f.sort==="breadth"?(s.breadthAvailable?s.breadth:-Infinity):s.ratio20;
 return result.sort((a,b)=>f.sort==="company"?a.company.localeCompare(b.company,"ko"):Number(b.available)-Number(a.available)||(a.available&&b.available?value(b)-value(a):0)||a.company.localeCompare(b.company,"ko"));
}
export function explorerEntries(stocks:Omit<Stock,"history">[],tracked:TrackedStock[],asOf:string,markets:{slug:string;constituents?:string[]}[]=[]):ExplorerEntry[]{
 const included=new Set(stocks.map(s=>s.ticker)),members=new Map<string,string[]>();
 for(const m of markets)for(const ticker of m.constituents??[])members.set(ticker,[...(members.get(ticker)??[]),m.slug]);
 const project=(s:Omit<Stock,"history">):ExplorerStock=>({ticker:s.ticker,company:s.company,companyEn:s.companyEn,date:s.date,movent:s.movent,change5d:s.change5d,ratio20:s.ratio20,anomalous:s.anomalous,days5:s.days5,observedDays5:s.observedDays5,streak:s.streak,breadth:s.breadth,breadthCount:s.breadthCount,breadthTotal:s.breadthTotal,breadthAvailable:s.breadthAvailable,breadthSource:s.breadthSource,industry:s.industry,industrySlug:s.industrySlug,sector:s.sector,sectorSlug:s.sectorSlug,quality:s.quality,baselineEstimated:s.baselineEstimated,sensitivity:s.sensitivity,sectorId:s.sectorId,industryId:s.industryId,classificationVersion:s.classificationVersion,comparisonGroupId:s.comparisonGroupId,dollarVolume:s.dollarVolume,medianTurnover20:s.medianTurnover20,medianTurnover20Basis:s.medianTurnover20Basis,occurrenceChange:s.occurrenceChange,indexMemberships:s.indexMemberships??members.get(s.ticker)??[],available:true,status:"eligible"});
 return [...stocks.map(project),...tracked.filter(t=>!included.has(t.ticker)).map(t=>({ticker:t.ticker,company:t.company,companyEn:t.companyEn,sector:t.sector,industry:t.industry,sectorId:t.sectorId,industryId:t.industryId,status:t.status,reason:t.reason,exclusionCode:t.exclusionCode,exclusionLabel:t.exclusionLabel,available:false as const,date:asOf,indexMemberships:members.get(t.ticker)??[]}))];
}
