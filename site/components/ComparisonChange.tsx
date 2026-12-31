import type {MatchedChange} from "../lib/country-model";
export function ComparisonChange({comparison,period}:{comparison:MatchedChange;period:string}){
 const c=comparison;
 const title=`${period}: 같은 종목 ${c.count.toLocaleString()} / ${c.total.toLocaleString()}개 비교${c.excludedForQuality?` · 추정값에 민감한 ${c.excludedForQuality}종목 제외`:""}. 일부 종목 비교값은 전체 점수의 단순 차이가 아닙니다.`;
 return <span className="comparison-change" title={title}><span>{period} <b className={c.value===null?"":c.value>0?"delta-positive":c.value<0?"delta-negative":""}>{c.value===null?"비교 데이터 수집 중":`${c.value>0?"+":""}${c.value.toFixed(1)}p`}</b></span>{c.status!=="complete"&&<small>{c.count.toLocaleString()} / {c.total.toLocaleString()}종목 비교{c.coverage!==null?` · ${c.coverage}%`:""}</small>}</span>;
}
