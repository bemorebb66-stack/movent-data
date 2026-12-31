"use client";
import {useMemo,useState} from "react";
import {activityTitle,baselineFor,qualityText,researchEvent,validBaseline,type ResearchStock} from "../lib/research";
import {loadWatches,saveWatches,useWatches} from "../lib/watch-storage";
import type {SavedWatch} from "../lib/watchlist";
export type WatchStock=ResearchStock;

export function WatchButton({ticker,movent,asOf,stock}:{ticker:string;movent:number|null;asOf:string;stock?:ResearchStock}){
  const {ready,items}=useWatches();const [error,setError]=useState("");
  const watching=items.some(x=>x.ticker===ticker);
  function toggle(){
    const current=loadWatches(),exists=current.some(x=>x.ticker===ticker);
    const next=exists?current.filter(x=>x.ticker!==ticker):[...current,{ticker,lastSeen:movent??0,lastSeenAt:asOf,methodVersion:"v1.0",baseline:stock&&stock.quality!=="sensitive"?baselineFor(stock):undefined}];
    if(saveWatches(next)){setError("");}else setError("저장하지 못했습니다. 브라우저 저장 공간 설정을 확인해 주세요.");
  }
  return <div className="save-control"><button className={`watch-button ${watching?"watching":""}`} aria-pressed={watching} onClick={toggle} disabled={!ready||(!watching&&movent===null)}>{!ready?"불러오는 중…":watching?"✓ 저장됨 · 해제":"＋ 관심종목 저장"}</button>{error&&<p className="storage-error" role="alert">{error}</p>}</div>;
}
function updateBaseline(item:SavedWatch,stock:ResearchStock):SavedWatch{
  return {...item,lastSeen:stock.movent,lastSeenAt:stock.date,methodVersion:"v1.0",previousBaseline:item.baseline,baseline:baselineFor(stock)};
}
export function MyChanges({stocks,asOf}:{stocks:WatchStock[];asOf:string}){
  return <WatchlistTable stocks={stocks} asOf={asOf} compact/>;
}
export function WatchlistTable({stocks,asOf,compact=false,unavailable={},dataError=false}:{stocks:WatchStock[];asOf:string;compact?:boolean;unavailable?:Record<string,string>;dataError?:boolean}){
  const {ready,items}=useWatches();const [error,setError]=useState("");const [tab,setTab]=useState("changes");
  const current=useMemo(()=>new Map(stocks.map(s=>[s.ticker,s])),[stocks]);
  const rows=items.map(saved=>({saved,stock:current.get(saved.ticker)})).map(row=>({...row,event:row.stock?researchEvent(row.stock,row.saved.baseline):null}));
  const changed=rows.filter(row=>row.event),needs=rows.filter(row=>!row.stock||!validBaseline(row.saved.baseline)||row.stock.quality==="sensitive"||row.saved.baseline.date>row.stock.date);
  function persist(next:SavedWatch[]){if(saveWatches(next)){setError("");return true}setError("변경 사항을 저장하지 못했습니다. 기존 확인 기준을 유지합니다.");return false}
  function acknowledge(ticker?:string){
    const next=loadWatches().map(item=>{
      const stock=current.get(item.ticker);
      if((ticker&&ticker!==item.ticker)||!stock||stock.quality==="sensitive"||(validBaseline(item.baseline)&&stock.date<=item.baseline.date))return item;
      return updateBaseline(item,stock);
    });
    persist(next);
  }
  function remove(ticker:string){persist(loadWatches().filter(x=>x.ticker!==ticker))}
  if(!ready)return <section className="research-inbox loading-inbox" aria-busy="true"><p>저장한 관심종목을 불러오는 중…</p></section>;
  if(!items.length)return <section className="research-inbox onboarding"><div className="inbox-symbol" aria-hidden="true">☆</div><div><p className="eyebrow">나만의 확인 목록</p><h2>저장한 종목 없음</h2><p>아래 후보에서 관심종목을 저장하세요. 다음 데이터가 반영되면 저장 기준과 달라진 거래 활동을 모아 보여드립니다.</p><span className="local-note">가입 없이 시작 · 이 브라우저에만 저장</span></div><a className="button" href={compact?"#candidates":"/stocks"}>조사 후보 찾기 ↗</a></section>;
  const visible=compact?[...changed,...needs.filter(row=>!row.event)].slice(0,4):tab==="changes"?[...changed,...needs.filter(row=>!row.event)]:rows;
  return <section className="research-inbox" aria-label="관심종목 변화"><div className="inbox-top"><div><p className="eyebrow">마지막 확인 이후</p><h2>다시 살펴볼 변화 <span>{changed.length}</span></h2><p>관심종목 {items.length}개 · 각 종목의 기준 거래일로 비교{needs.length>0?` · 비교 확인 필요 ${needs.length}개`:""}</p></div>{changed.length>0&&<button className="secondary-action" onClick={()=>acknowledge()}>현재 상태로 모두 확인</button>}</div>
    <p className="comparison-note">확인했던 날짜와 현재의 기준 충족 여부를 비교합니다. 사이 기간의 모든 사건이나 최초 발생일을 뜻하지 않습니다.</p>
    {!compact&&<div className="research-tabs" aria-label="관심종목 보기"><button aria-pressed={tab==="changes"} onClick={()=>setTab("changes")}>새 변화·확인 필요 {changed.length+needs.length}</button><button aria-pressed={tab==="all"} onClick={()=>setTab("all")}>전체 목록 {items.length}</button></div>}
    {error&&<p className="storage-error" role="alert">{error}</p>}
    {!visible.length&&<div className="quiet-state"><b>현재 확인된 새 변화가 없습니다.</b><p>거래 증가 기준과 이례적 활동 상태가 바뀌면 여기에 표시됩니다. 새로운 데이터가 없는 날도 별도로 확인해 주세요.</p></div>}
    <div className="inbox-rows">{visible.map(({saved,stock,event})=>{
      const hasBaseline=validBaseline(saved.baseline),future=hasBaseline&&saved.baseline!.date>(stock?.date??asOf);
      const restricted=stock?.quality==="sensitive";
      const label=!stock?(dataError?"자료 연결 확인 필요":"현재 계산 불가"):restricted?"추정값에 민감 · 비교 제한":future?"표시 데이터가 확인 기준보다 이전입니다":!hasBaseline?"변화 비교를 시작할 기준이 필요해요":event?.title??(saved.baseline!.date===stock?.date?"현재 데이터까지 확인했어요":"확인한 두 기준의 상태가 같아요");
      return <article className="inbox-item" key={saved.ticker}><div className="inbox-item-main"><span className={`event-dot ${event?"has-event":""}`} aria-hidden="true"/><div><a href={`/stocks/${saved.ticker}`}><strong>{saved.ticker}</strong> <span>{stock?.company??"저장한 종목"}</span></a><h3>{label}</h3><p>{event?.description??(!stock?(dataError?"목록은 유지했습니다. 연결 복구 후 현재 상태를 확인할 수 있습니다.":unavailable[saved.ticker]??"관측이 없거나 계산 조건을 충족하지 않습니다."):!hasBaseline?"기존 관심종목은 유지했습니다. 현재 상태를 기준으로 저장하면 다음 거래일부터 비교합니다.":`마지막 확인 ${saved.baseline!.date}`)}</p>
      {stock&&<small>기준 거래일 {stock.date} · {qualityText(stock)}</small>}
      {saved.previousBaseline&&<details className="previous-review"><summary>이전 확인 기준</summary><p>{saved.previousBaseline.date} · {saved.previousBaseline.ratio20.toFixed(2)}배 · {saved.previousBaseline.anomalous?"이례적 활동 기준 충족":"이례적 활동 기준 미만"}</p></details>}</div></div>
      <div className="inbox-item-actions">{stock&&<b>{stock.ratio20.toFixed(2)}<small>배</small></b>}{stock&&!restricted&&!future&&(!hasBaseline||stock.date>saved.baseline!.date)&&<button onClick={()=>acknowledge(saved.ticker)}>{hasBaseline?"확인 완료":"비교 기준 저장"}</button>}<button className="remove-watch" aria-label={`${saved.ticker} 관심종목 삭제`} onClick={()=>remove(saved.ticker)}>삭제</button></div></article>;
    })}</div>{compact&&<a className="inbox-more" href="/watchlist">내 관심종목 전체 보기 →</a>}<p className="local-note">이 브라우저에 저장됩니다. 저장 공간을 지우거나 다른 기기를 사용하면 목록이 이어지지 않습니다.</p></section>;
}
export {activityTitle};

