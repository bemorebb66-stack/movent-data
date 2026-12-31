export type CountryCode = "US" | "KR";
export type InstrumentMetadata = {instrumentId:string;countryCode:CountryCode;exchangeCode:string|null;ticker:string;localCode:string|null;currency:string;marketCap:number|null;marketCapBucket:"large"|"mid"|"small"|"unknown";indexMemberships:string[]};
/** UNKNOWN is an explicit missing exchange, never an inferred listing venue. */
export function instrumentMetadata(ticker:string,countryCode:CountryCode,currency:string,fields:Partial<InstrumentMetadata>={}):InstrumentMetadata{
 const exchangeCode=fields.exchangeCode??null;
 return {instrumentId:fields.instrumentId??`${countryCode}:${exchangeCode??"UNKNOWN"}:${ticker}`,countryCode,exchangeCode,ticker,localCode:fields.localCode??null,currency,marketCap:fields.marketCap??null,marketCapBucket:fields.marketCapBucket??"unknown",indexMemberships:fields.indexMemberships??[]};
}
export type Observation = {movent:number;anomalous:boolean;change1d:number|null;change5d:number|null;quality?:string;history:{date:string;movent:number;estimated?:boolean}[]};
export type MatchedChange={value:number|null;count:number;total:number;coverage:number|null;status:"complete"|"partial"|"insufficient";excludedForQuality:number};
export const round = (n:number)=>Math.round(n*10)/10;
export function matchedChange(rows:Observation[],key:"change1d"|"change5d"):MatchedChange{
 const eligible=rows.filter(s=>Number.isFinite(s.movent));
 const paired=eligible.filter(s=>s.quality!=="sensitive"&&s[key]!==null&&Number.isFinite(s[key]));
 const coverage=eligible.length?round(100*paired.length/eligible.length):null;
 const complete=paired.length>0&&paired.length===eligible.length;
 const usable=complete||paired.length>=5&&paired.length/eligible.length>=.8;
 return {value:usable?round(paired.reduce((sum,s)=>sum+(s[key] as number),0)/paired.length):null,count:paired.length,total:eligible.length,coverage,status:complete?"complete":usable?"partial":"insufficient",excludedForQuality:eligible.filter(s=>s.quality==="sensitive").length};
}
export function aggregate(rows:Observation[],sourceCount:number){
 const eligible=rows.filter(s=>Number.isFinite(s.movent));
 const mean=(values:number[])=>values.length?round(values.reduce((a,b)=>a+b,0)/values.length):null;
 const change=(key:"change1d"|"change5d")=>eligible.length&&eligible.every(s=>s[key]!==null&&Number.isFinite(s[key]))?mean(eligible.map(s=>s[key] as number)):null;
 return {movent:mean(eligible.map(s=>s.movent)),change1d:change("change1d"),change5d:change("change5d"),comparisons:{change1d:matchedChange(eligible,"change1d"),change5d:matchedChange(eligible,"change5d")},breadth:eligible.length?round(100*eligible.filter(s=>s.anomalous).length/eligible.length):null,eligibleCount:eligible.length,sourceCount,coverage:sourceCount?round(100*eligible.length/sourceCount):null};
}
export function aggregateHistory(rows:Observation[]){
 const days=new Map<string,{sum:number;count:number;estimatedCount:number}>();
 for(const row of rows)for(const p of row.history){if(!Number.isFinite(p.movent))continue;const day=days.get(p.date)??{sum:0,count:0,estimatedCount:0};day.sum+=p.movent;day.count++;day.estimatedCount+=Number(Boolean(p.estimated));days.set(p.date,day)}
 return [...days].sort(([a],[b])=>a.localeCompare(b)).map(([date,p])=>({date,movent:round(p.sum/p.count),eligibleCount:p.count,estimatedCount:p.estimatedCount}));
}
export function activityDescription(score:number|null,breadth:number|null){
 if(score===null)return "계산 가능한 데이터가 아직 없습니다.";
 const level=score>=79.1?"평소보다 거래 활동이 크게 높아졌습니다.":score<40?"평소보다 거래 활동이 낮은 수준입니다.":"현재는 평소 범위 또는 완만한 증가 수준입니다.";
 return `${level} ${breadth!==null&&breadth>=50?"절반 이상의 종목에서 이례적 활동이 나타났습니다.":breadth!==null&&breadth<20?"이례적 활동의 참여 범위는 제한적입니다.":"이례적 활동 참여율을 함께 확인하세요."}`;
}
export const countryDefinitions = [
 {countryCode:"KR",slug:"kr",countryName:"한국",currency:"KRW",timezone:"Asia/Seoul",exchangeCalendar:"XKRX",markets:["코스피","코스닥"]},
 {countryCode:"US",slug:"us",countryName:"미국",currency:"USD",timezone:"America/New_York",exchangeCalendar:"XNYS",markets:["S&P 500","Nasdaq 100","Dow","Russell 2000"]},
] as const;

export function countryForTicker(ticker:string):CountryCode{
 const key=ticker.toUpperCase(),qualified=key.split(":")[0];
 if(key.includes(":")&&countryDefinitions.some(d=>d.countryCode===qualified))return qualified as CountryCode;
 return /\.(KS|KQ)$/.test(key)?"KR":"US";
}
