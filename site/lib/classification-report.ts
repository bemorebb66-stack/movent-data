import type {CountryDataset} from "./countries";
export function classificationRows(source:CountryDataset){
 const groups=new Map<string,{sectorId:string;sector:string;industryId:string;industry:string;sourceIndustry:string;sourceSector:string;basis:string;review:boolean;tracked:number;included:number}>(),included=new Set(source.stocks.map(s=>s.ticker));
 for(const s of source.tracked){const key=`${s.industryId}:${s.sourceIndustry}:${s.sourceSector}`;const row=groups.get(key)??{sectorId:s.sectorId??"UNKNOWN",sector:s.sector,industryId:s.industryId??"",industry:s.industry,sourceIndustry:s.sourceIndustry??s.industry,sourceSector:s.sourceSector??s.sector,basis:s.classificationBasis??"source-industry",review:Boolean(s.classificationReview),tracked:0,included:0};row.tracked++;row.included+=Number(included.has(s.ticker));groups.set(key,row)}
 return [...groups.values()].sort((a,b)=>a.sector.localeCompare(b.sector,"ko")||a.industry.localeCompare(b.industry,"ko")||a.sourceIndustry.localeCompare(b.sourceIndustry,"ko"));
}
