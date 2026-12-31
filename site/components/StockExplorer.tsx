"use client";
import Link from "./AppLink";
import {useEffect,useId,useMemo,useRef,useState,type ChangeEvent,type ReactNode} from "react";
import {qualityText} from "../lib/research";
import {compactMoney} from "../lib/classification";
import {defaultFilters,exploreRows,filterQuery,parseFilters,type ExplorerEntry,type ExplorerFilters} from "../lib/explorer-model";
import {WatchButton} from "./Watchlist";
import {StockLogo} from "./StockLogo";
export type {ExplorerStock} from "../lib/explorer-model";

const occurrenceLabels:Record<string,string>={
 today:"이례적 거래 조건 충족",
 new:"신규 발생",
 continuing:"직전 거래일에 이어 발생",
 ended:"발생 종료",
 streak3:"3일 이상 연속 발생",
 industry:"업종 동반 발생",
 insufficient:"비교 자료 부족",
 none:"미발생",
};
const availabilityLabels:Record<string,string>={eligible:"계산 가능",unavailable:"계산 불가"};

type StockExplorerProps={
 stockData:string;
 country?:string;
 countryName?:string;
 countryChoices?:{countryCode:string;countryName:string}[];
 asOf?:string;
 currency?:string;
 markets?:{slug:string;name:string}[];
 initialQuery?:string;
 syncUrl?:boolean;
 pageHeading?:boolean;
 refreshStatus?:ReactNode;
};

export function StockExplorer({
 stockData,country="US",countryName=country,countryChoices=[],asOf,currency="USD",markets=[],initialQuery="",syncUrl=true,pageHeading=false,refreshStatus,
}:StockExplorerProps){
 const stocks=useMemo(()=>JSON.parse(stockData) as ExplorerEntry[],[stockData]);
 const [filters,setFilters]=useState(()=>parseFilters(new URLSearchParams(initialQuery)));
 const [industryQuery,setIndustryQuery]=useState("");
 const [share,setShare]=useState("");
 const [filtersOpen,setFiltersOpen]=useState(false);
 const filterId=useId();
 const restored=useRef(false);
 const canonical=filterQuery(filters,country);

 useEffect(()=>{
  if(!syncUrl||!restored.current)return;
  if(window.location.search!==`?${canonical}`){
   window.history.replaceState(window.history.state,"",`${window.location.pathname}?${canonical}${window.location.hash}`);
  }
 },[canonical,syncUrl]);
 useEffect(()=>{
  if(restored.current)return;
  restored.current=true;
  const currentQuery=new URLSearchParams(window.location.search);
  if(syncUrl&&initialQuery===""&&window.location.search)setFilters(parseFilters(currentQuery));
  try{
   const value=sessionStorage.getItem(`movent:explorer:${window.location.pathname}?${filterQuery(parseFilters(currentQuery),country)}`);
   if(value)requestAnimationFrame(()=>requestAnimationFrame(()=>window.scrollTo(0,Number(value))));
  }catch{/* Storage is optional. */}
 },[initialQuery,syncUrl,country]);
 useEffect(()=>{
  if(!syncUrl)return;
  const restore=()=>setFilters(parseFilters(new URLSearchParams(window.location.search)));
  window.addEventListener("popstate",restore);
  return()=>window.removeEventListener("popstate",restore);
 },[syncUrl]);

 function change<K extends keyof ExplorerFilters>(key:K,value:ExplorerFilters[K]){
  setFilters(old=>({...old,[key]:value,page:1,...(key==="sector"?{industry:""}:{})}));
  setShare("");
 }
 function saveScroll(){
  try{sessionStorage.setItem(`movent:explorer:${window.location.pathname}?${canonical}`,String(window.scrollY));}
  catch{/* Storage is optional. */}
 }
 async function shareLink(){
  try{
   await navigator.clipboard.writeText(`${window.location.origin}/stocks?${canonical}`);
   setShare("링크를 복사했습니다");
  }catch{setShare("주소창의 링크를 복사해 공유하세요");}
 }
 function resetFilters(){
  setFilters({...defaultFilters});
  setIndustryQuery("");
  setShare("");
 }

 const rows=useMemo(()=>exploreRows(stocks,filters),[stocks,filters]);
 const sectors=useMemo(()=>[...new Map(stocks.map(s=>[s.sectorId,{id:s.sectorId,name:s.sector}])).values()]
  .filter(s=>s.id).sort((a,b)=>a.name.localeCompare(b.name,"ko")),[stocks]);
 const industries=useMemo(()=>[...new Map(stocks.filter(s=>s.industryId).map(s=>[s.industryId,{id:s.industryId!,name:s.industry}])).values()]
  .sort((a,b)=>a.name.localeCompare(b.name,"ko")),[stocks]);
 const sectorIndustries=useMemo(()=>new Set(stocks.filter(s=>!filters.sector||s.sectorId===filters.sector).map(s=>s.industryId)),[stocks,filters.sector]);
 const visibleIndustries=industries.filter(industry=>sectorIndustries.has(industry.id)&&
  (industry.name.toLowerCase().includes(industryQuery.trim().toLowerCase())||industry.id===filters.industry));
 const pages=Math.max(1,Math.ceil(rows.length/25));
 const page=Math.min(filters.page,pages);
 const setValue=(key:keyof ExplorerFilters)=>(event:ChangeEvent<HTMLInputElement|HTMLSelectElement>)=>{
  const {value}=event.target;
  if(["minRatio","minTurnover","minBaseline"].includes(key)&&(!Number.isFinite(Number(value))||Number(value)<0))return;
  change(key,value as never);
 };
 const tradingDay=asOf||stocks[0]?.date;
 const [,month,day]=tradingDay?.split("-")??[];
 const dateLabel=month&&day?`${Number(month)}/${Number(day)} 장 마감`:"기준일 확인 중";
 const minRatio=Number(filters.minRatio);
 const mainCondition=occurrenceLabels[filters.occurrence]??(minRatio>0?`거래대금 ${minRatio}배 이상`:"종목 탐색");
 const heading=<>{countryName} · {mainCondition} · {tradingDay?<time dateTime={tradingDay}>{dateLabel}</time>:dateLabel}</>;
 const conditions=[
  filters.market&&(markets.find(m=>m.slug===filters.market)?.name??filters.market),
  filters.sector&&(sectors.find(s=>s.id===filters.sector)?.name??filters.sector),
  filters.industry&&(industries.find(i=>i.id===filters.industry)?.name??filters.industry),
  filters.q.trim()&&`검색 “${filters.q.trim()}”`,
  minRatio>0&&`직전 20거래일 중앙값 대비 ${minRatio}배 이상`,
  Number(filters.minTurnover)>0&&`당일 거래대금 ${compactMoney(Number(filters.minTurnover),currency)} 이상`,
  Number(filters.minBaseline)>0&&`평소 거래대금 ${compactMoney(Number(filters.minBaseline),currency)} 이상`,
  availabilityLabels[filters.availability],
  filters.includeSensitive&&"추정값 민감 종목 포함",
 ].filter(Boolean);

 return <section className={`research-directory unified-explorer ${filters.mode==="scale"?"scale-mode":""}`} aria-label="종목 탐색 결과">
  <div className="explorer-heading">
   <div className="explorer-applied">
    {pageHeading?<h1>{heading}</h1>:<h3>{heading}</h3>}
    <p className="explorer-count" role="status">{tradingDay?`${rows.length.toLocaleString("ko-KR")}종목` : "결과 확인 중"}</p>
    {conditions.length>0&&<ul className="explorer-conditions" aria-label="적용된 상세 조건">
     {conditions.map((condition,index)=><li key={index}>{condition}</li>)}
    </ul>}
   </div>
   <button className="explorer-filter-button" type="button" aria-expanded={filtersOpen} aria-controls={filterId} onClick={()=>setFiltersOpen(open=>!open)}>
    필터 <span aria-hidden="true">{filtersOpen?"−":"+"}</span>
   </button>
  </div>
  <div id={filterId} hidden={!filtersOpen}>
   {countryChoices.length>0&&<nav className="research-tabs explorer-countries" aria-label="종목 국가 선택">
    {countryChoices.map(choice=>{
     const countryFilters={...defaultFilters,occurrence:filters.occurrence,minRatio:filters.minRatio,includeSensitive:filters.includeSensitive};
     return <a className="button" aria-current={country===choice.countryCode?"page":undefined}
      href={`/stocks?${filterQuery(countryFilters,choice.countryCode)}`} key={choice.countryCode}>{choice.countryName}</a>;
    })}
   </nav>}
   <div className="explorer-filters">
    <label>종목 검색<input value={filters.q} onChange={setValue("q")} placeholder="회사명 · 코드 · 영문명"/></label>
    <label>시장·지수<select value={filters.market} onChange={setValue("market")}>
     <option value="">전체 시장·지수</option>{markets.map(m=><option key={m.slug} value={m.slug}>{m.name}</option>)}
    </select></label>
    <label>섹터<select value={filters.sector} onChange={setValue("sector")}>
     <option value="">전체 섹터</option>{sectors.map(s=><option value={s.id} key={s.id}>{s.name}</option>)}
    </select></label>
    <fieldset className="industry-picker">
     <legend>표준 업종</legend>
     <input aria-label="업종 목록 검색" value={industryQuery} onChange={event=>setIndustryQuery(event.target.value)} placeholder="업종명으로 목록 좁히기"/>
     <select aria-label="표준 업종 선택" value={filters.industry} onChange={setValue("industry")}>
      <option value="">전체 업종 · {visibleIndustries.length}개</option>{visibleIndustries.map(i=><option key={i.id} value={i.id}>{i.name}</option>)}
     </select>
    </fieldset>
    <label>최소 거래대금 배율<input type="number" min="0" step="any" value={filters.minRatio} onChange={setValue("minRatio")} placeholder="예: 1.5"/>
     <small>직전 20거래일 중앙값 대비</small></label>
    <label>최소 당일 거래대금 · {currency}<input type="number" min="0" step="any" value={filters.minTurnover} onChange={setValue("minTurnover")} placeholder={currency==="KRW"?"예: 100000000 (1억 원)":"현지 통화 금액"}/>
     {filters.minTurnover&&<small>{compactMoney(Number(filters.minTurnover),currency)}</small>}</label>
    <label>최소 평소 거래대금 · {currency}<input type="number" min="0" step="any" value={filters.minBaseline} onChange={setValue("minBaseline")} placeholder="직전 20거래일 중앙 거래대금"/>
     {filters.minBaseline&&<small>{compactMoney(Number(filters.minBaseline),currency)}</small>}</label>
    <label>발생 상태<select value={filters.occurrence} onChange={setValue("occurrence")}>
     <option value="">전체 상태</option>{Object.entries(occurrenceLabels).filter(([key])=>key!=="none").map(([key,label])=><option value={key} key={key}>{label}</option>)}
    </select></label>
    <label>계산 가능 여부<select value={filters.availability} onChange={setValue("availability")}>
     <option value="all">전체 추적 종목</option><option value="eligible">계산 가능</option><option value="unavailable">계산 불가 · 이유 확인</option>
    </select></label>
   </div>
   <div className="research-tabs" aria-label="빠른 탐색 조건">
    {[["new","신규 발생"],["streak3","3일 이상 연속"],["industry","업종 동반 발생"]].map(([key,title])=><button key={key} aria-pressed={filters.occurrence===key} onClick={()=>change("occurrence",filters.occurrence===key?"":key)}>{title}</button>)}
    <button onClick={resetFilters}>조건 초기화</button>
    <button onClick={shareLink}>조건 링크 복사</button>
   </div>
   {share&&<p role="status">{share}</p>}
   <div className="explorer-toolbar">
    <label>정렬<select value={filters.sort} onChange={setValue("sort")}>
     <option value="ratio">거래대금 배율 높은 순</option><option value="turnover">당일 거래대금 큰 순</option>
     <option value="baseline">평소 거래대금 큰 순</option><option value="score">MOVENT 높은 순</option>
     <option value="streak">현재 연속 발생 순</option><option value="breadth">동종군 참여율 순</option><option value="company">회사명 순</option>
    </select></label>
    <label className="quality-toggle"><input type="checkbox" checked={filters.mode==="scale"} onChange={event=>change("mode",event.target.checked?"scale":"compare")}/>거래 규모 함께 보기</label>
    <label className="quality-toggle"><input type="checkbox" checked={filters.includeSensitive} onChange={event=>change("includeSensitive",event.target.checked)}/>추정값 민감 종목 포함</label>
   </div>
  </div>
  {refreshStatus&&<details className="explorer-disclosure"><summary>수집 일정과 갱신 상태</summary>{refreshStatus}</details>}
  {rows.length>0&&<div className="responsive-table explorer-table-wrap" tabIndex={0} role="region" aria-label="종목 결과 표">
   <table className="table explorer-table">
    <thead><tr><th>종목 · 표준 업종</th><th>20일 배율</th><th className="scale-column">당일 거래대금<br/><small>{currency} · 근사</small></th><th className="scale-column">20일 중앙 거래대금<br/><small>{currency}</small></th><th>MOVENT</th><th>최근 5일 발생</th><th>현재 연속 발생</th><th>동종군 참여율</th><th>변화·계산 상태</th><th>관심목록</th></tr></thead>
    <tbody>{rows.slice((page-1)*25,page*25).map(stock=><tr key={stock.ticker}>
     <td>
      <Link onClick={saveScroll} href={`/stocks/${stock.ticker}`} className="stock-list-identity">
       <StockLogo ticker={stock.ticker} company={stock.company} size="small"/>
       <span><b>{stock.company}</b><small>{stock.ticker}</small></span>
      </Link><small>{stock.sector} · {stock.industry}</small>
     </td>
     {stock.available?<>
      <td><b>{stock.ratio20.toFixed(2)}배</b>{stock.ratio20>=20&&<small className="review-tag" title="큰 배율은 낮은 평소 거래대금 때문일 수 있습니다. 배율만으로 오류나 제외 대상으로 판단하지 않습니다.">규모 함께 확인</small>}</td>
      <td className="scale-column">{compactMoney(stock.dollarVolume,currency)}</td>
      <td className="scale-column" title={stock.medianTurnover20Basis==="ratio-derived"?"반올림된 공개 배율에서 역산한 근사치":"수집한 직전 20일 거래대금의 중앙값"}>
       {stock.medianTurnover20Basis==="ratio-derived"?"≈ ":""}{compactMoney(stock.medianTurnover20,currency)}
      </td>
      <td>{stock.movent.toFixed(1)}</td><td>{stock.days5} / 관측 {stock.observedDays5}일</td><td>{stock.streak}일</td>
      <td>{stock.breadthAvailable?<>{stock.breadth.toFixed(1)}%<small>{stock.breadthCount}/{stock.breadthTotal} · {stock.breadthSource==="industry"?"업종":"섹터 대체"}</small></>:<small>비교군 부족<br/>{stock.breadthTotal}개 확인</small>}</td>
      <td><span className={`event-label ${stock.occurrenceChange??"insufficient"}`}>{occurrenceLabels[stock.occurrenceChange??"insufficient"]}</span>
       <small>기준 거래일 {stock.anomalous?"발생":"미발생"}</small>{stock.quality==="sensitive"&&<small>{qualityText(stock)}</small>}</td>
      <td><WatchButton ticker={stock.ticker} movent={stock.movent} asOf={stock.date} stock={stock}/></td>
     </>:<>
      <td colSpan={8}><span className="event-label insufficient">계산 불가 · {stock.exclusionLabel??"자료 미확보"}</span><p className="missing-reason">{stock.reason??"공급자의 구체적인 사유가 아직 없습니다."}</p></td>
      <td><Link onClick={saveScroll} href={`/stocks/${stock.ticker}`}>사유 자세히 →</Link></td>
     </>}
    </tr>)}</tbody>
   </table>
  </div>}
  {rows.length===0&&<div className="quiet-state"><b>{tradingDay?"현재 조건에 맞는 종목이 없습니다.":"종목 자료를 확인하고 있습니다."}</b></div>}
  {pages>1&&<div className="pagination">
   <button disabled={page<=1} onClick={()=>setFilters(old=>({...old,page:page-1}))}>이전</button>
   <label>페이지<input aria-label="이동할 페이지" type="number" min="1" max={pages} value={page} onChange={event=>setFilters(old=>({...old,page:Math.max(1,Math.min(pages,Number(event.target.value)||1))}))}/></label>
   <span>/ {pages}</span><button disabled={page>=pages} onClick={()=>setFilters(old=>({...old,page:page+1}))}>다음</button>
  </div>}
  <p className="directory-note">당일 거래대금은 종가×거래량의 근사치입니다. 20일 중앙값의 ‘≈’는 공개 배율을 역산한 값입니다. 업종 동반 발생은 본인 발생과 동종군 참여율 20% 이상이 동시에 확인된 경우입니다. 비교에는 본인 외 유효 종목이 5개 이상 필요합니다.</p>
 </section>;
}
