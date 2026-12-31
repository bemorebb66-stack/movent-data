import {Header} from "./Header";
import {Footer} from "./UI";
import {DataRefresh} from "./DataRefresh";
import {getCountryDataset} from "../lib/countries";
import {countryDefinitions,aggregate,type CountryCode} from "../lib/country-model";
import {CountryViews} from "./CountryViews";
import type {Stock} from "../lib/data";
type Kind="sector"|"industry";
export function ClassificationGroups({kind}:{kind:Kind}){
 return <><main className="page research-page" id="main-content"><Header/><section className="research-page-heading"><p className="eyebrow">국가별 산업 맥락</p><h1>{kind==="sector"?"섹터":"표준 업종"}에서 함께 나타나는 활동</h1><p>동일한 분류 코드로 묶은 기업의 현재 활동을 확인하고, 필터가 적용된 종목 탐색으로 이어가세요.</p></section><CountryViews initial={countryDefinitions[0].countryCode}>{code=><CountryGroups kind={kind} country={code}/>}</CountryViews></main><Footer/></>;
}
async function CountryGroups({kind,country}:{kind:Kind;country:CountryCode}){
 const d=countryDefinitions.find(d=>d.countryCode===country)!,source=await getCountryDataset(d.countryCode),idKey=kind==="sector"?"sectorId":"industryId",title=kind==="sector"?"섹터":"표준 업종",groups=new Map<string,{id:string;name:string;stocks:Stock[];tracked:number}>();
 for(const t of source?.tracked??[]){const id=t[idKey]??"UNKNOWN",row=groups.get(id)??{id,name:t[kind],stocks:[],tracked:0};row.tracked++;groups.set(id,row)}
 for(const s of source?.stocks??[]){const row=groups.get(s[idKey]??"UNKNOWN");if(row)row.stocks.push(s)}
 const rows=[...groups.values()].map(g=>({...g,...aggregate(g.stocks,g.tracked)})).sort((a,b)=>(b.breadth??-Infinity)-(a.breadth??-Infinity));
 return <><nav className="research-tabs" aria-label="분류 탐색 국가">{countryDefinitions.map(c=><a key={c.countryCode} href={`/${kind==="sector"?"sectors":"industries"}?country=${c.countryCode}`} aria-current={c.countryCode===d.countryCode?"page":undefined}>{c.countryName}</a>)}</nav>{source&&<DataRefresh asOf={source.asOf} revision={source.revision} releaseStatus={source.releaseStatus} schedule={source.schedule} country={d.countryCode} lastSuccessAt={source.lastSuccessAt}/>}<p className="directory-note">{d.countryName} · 집단 전체의 현재 발생 비율입니다. 종목 상세의 동종군 참여율은 본인 제외 기준입니다. 미분류 집단의 점수·참여율은 비교 지표로 공개하지 않습니다.</p><div className="responsive-table data-table-scroll"><table className="table"><thead><tr><th>{title}</th><th>현재 참여율</th><th>발생 / 반영</th><th>평균 MOVENT</th><th>반영 / 추적</th><th>종목 탐색</th></tr></thead><tbody>{rows.map(g=><tr key={g.id}><td>{g.name}<small>{g.id}</small></td><td>{g.id==="UNKNOWN"?"분류 확인 필요":g.breadth===null?"자료 없음":`${g.breadth.toFixed(1)}%`}</td><td>{g.id==="UNKNOWN"?"집계 제한":`${g.stocks.filter(s=>s.anomalous).length} / ${g.stocks.length}`}</td><td>{g.id==="UNKNOWN"?"—":g.movent?.toFixed(1)??"—"}</td><td>{g.stocks.length} / {g.tracked}</td><td>{g.id!=="UNKNOWN"?<a href={`/stocks?country=${d.countryCode}&${kind}=${g.id}`}>구성 기업 보기 →</a>:<a href={`/classification?country=${d.countryCode}`}>분류 검수 보기 →</a>}</td></tr>)}</tbody></table></div><p><a href={`/classification?country=${d.countryCode}`}>원본 업종·표준 분류 대응표 →</a></p></>;
}
