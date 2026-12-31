import taxonomy from "../data/industry-taxonomy.json";

export const taxonomyVersion=taxonomy.version;
export const taxonomyDate=taxonomy.effectiveDate;
export type Classification={sourceSector:string;sourceIndustry:string;sectorId:string;industryId:string|null;classificationVersion:string;classificationDate:string;classificationBasis:string;classificationReview:boolean};
export type OccurrenceChange="new"|"continuing"|"ended"|"none"|"insufficient";
export type ResearchFields=Partial<Classification>&{medianTurnover20?:number|null;medianTurnover20Basis?:string;comparisonGroupId?:string|null;comparisonBefore?:{source:string;count:number};comparisonAfter?:{source:string;count:number};occurrenceChange?:OccurrenceChange;comparisonDate?:string|null;exclusionCode?:string;exclusionLabel?:string};
// These are stable internal identifiers, not official KSIC/GICS codes.
export function stableCode(text:string){let h=2166136261;for(const char of text.normalize("NFKC")){h^=char.codePointAt(0)!;h=Math.imul(h,16777619)}return (h>>>0).toString(36)}
export function classify(country:string,sector:string,industry:string):Classification&{sector:string;industry:string;sectorSlug:string;industrySlug:string}{
 const raw=industry.trim(),unknown=taxonomy.unknownNames.some(n=>n.toLowerCase()===raw.toLowerCase());
 const rules=taxonomy.industryRules as Record<string,Record<string,{industry:string;sectorId:string;basis:string;reviewRequired:boolean}>>;
 const rule=rules[country]?.[raw],sectorId=rule?.sectorId??(taxonomy.sectorAliases as Record<string,string>)[sector]??"UNKNOWN";
 const standard=unknown?"업종 미분류":rule?.industry??raw;
 const industryId=unknown?null:`${country}-I-${stableCode(standard)}`;
 return {sourceSector:sector,sourceIndustry:industry,sectorId,industryId,sector:(taxonomy.sectors as Record<string,string>)[sectorId]??"섹터 미분류",industry:standard,sectorSlug:`${country.toLowerCase()}-s-${sectorId.toLowerCase()}`,industrySlug:industryId??`${country}-I-UNKNOWN`,classificationVersion:taxonomyVersion,classificationDate:taxonomyDate,classificationBasis:rule?.basis??"source-industry",classificationReview:unknown||sectorId==="UNKNOWN"||Boolean(rule?.reviewRequired)};
}
export function exclusionReason(status:string,reason:string|null){
 if(status==="eligible")return {exclusionCode:undefined,exclusionLabel:undefined,reason:null};
 const text=reason??"공급자가 구체적인 계산 불가 사유를 제공하지 않았습니다.";
 const [code,label]=status==="low_liquidity"||/최소 조건.*미만|중앙 거래대금.*미만/i.test(text)?["liquidity","최소 거래 규모 미충족"]:status==="insufficient_history"||/60.*부족|history.*insufficient|이력.*부족/i.test(text)?["history","60거래일 관측 부족"]:/404|조회|fetch|download|연결|요청/i.test(text)?["provider","공급자 조회 실패"]:status==="data_gap"||/누락|결측|gap|확정 종가.*없|유효 거래량.*없|가격·거래량 이력을 가져오지 못/i.test(text)?["missing","가격·거래량 관측 누락"]:status==="insufficient_recent_activity"?["inactive","최근 유효 거래 관측 부족"]:["unavailable","계산 조건 확인 필요"];

 return {exclusionCode:code,exclusionLabel:label,reason:text};
}
export function compactMoney(value:number|null|undefined,currency:string){
 if(value==null||!Number.isFinite(value))return "자료 없음";
 const unit=currency==="KRW"?"원":currency;
 if(value>=1e12)return `${(value/1e12).toLocaleString("ko-KR",{maximumFractionDigits:2})}조 ${unit}`;
 if(value>=1e8)return `${(value/1e8).toLocaleString("ko-KR",{maximumFractionDigits:2})}억 ${unit}`;
 if(value>=1e4)return `${(value/1e4).toLocaleString("ko-KR",{maximumFractionDigits:1})}만 ${unit}`;
 return `${value.toLocaleString("ko-KR",{maximumFractionDigits:0})} ${unit}`;
}
