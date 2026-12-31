"use client";
import {MoventScore} from "./MoventScore";
import {useEffect,useState} from "react";
import {themeSummary,type ThemeView} from "../lib/themes";
import {qualityText,researchEvent,validBaseline} from "../lib/research";
import {useWatches} from "../lib/watch-storage";
import {WatchButton} from "./Watchlist";
const KEY="movent.theme.v1";
export function ThemeExplorer({themes}:{themes:ThemeView[]}){
 const [selected,setSelected]=useState(themes[0].id),[notice,setNotice]=useState("");
 const {ready,items}=useWatches();
 useEffect(()=>{try{const saved=localStorage.getItem(KEY);if(themes.some(t=>t.id===saved))setSelected(saved!)}catch{/* The default group is still available. */}},[themes]);
 const theme=themes.find(t=>t.id===selected)??themes[0],summary=themeSummary(theme.members);
 const changes=theme.members.flatMap(member=>{if(!member.stock)return [];const saved=items.find(x=>x.ticker===member.ticker),event=researchEvent(member.stock,saved?.baseline);return event?[{...member,event}]:[]});
 const comparisons=theme.members.filter(m=>m.stock&&m.stock.quality!=="sensitive"&&items.some(x=>x.ticker===m.ticker&&validBaseline(x.baseline)&&x.baseline.date<=m.stock!.date));
 function select(id:string){setSelected(id);try{localStorage.setItem(KEY,id);setNotice("")}catch{setNotice("이 브라우저에서 분야 선택을 저장할 수 없습니다. 이번 방문에는 선택이 유지됩니다.")}}
 return <section className="theme-workspace" id="my-field" aria-labelledby="theme-heading"><div className="theme-heading"><div><p className="eyebrow">내가 보는 분야</p><h2 id="theme-heading">관심 기업의 MOVENT를 비교하세요.</h2></div><a href="/stocks">전체 종목 탐색 →</a></div>
 <div className="theme-selector" aria-label="관심 분야 선택">{themes.map(t=><button key={t.id} aria-pressed={t.id===theme.id} onClick={()=>select(t.id)}>{t.label}<span>{t.members.length}</span></button>)}</div>
 {notice&&<p className="theme-preference-notice" role="status">{notice}</p>}
 <div className="theme-context"><div><h3>{theme.title}</h3><p>{theme.description}</p></div><div className="theme-summary" aria-label="선정 종목의 현재 활동"><div><span>이례적 활동</span><b>{summary.anomalous}<small> / {summary.comparable}개</small></b></div><div><span>거래 증가</span><b>{summary.increased}<small> / {summary.comparable}개</small></b></div></div></div>
 <div className="movent-reading-note"><b>MOVENT는 평소 변동 폭을 고려한 거래 활동 이례성입니다.</b><span>0–100점 · 5거래일 변화는 점수 차이이며 수익률이 아닙니다. 반복과 동종군 참여는 점수에 합산하지 않습니다.</span><a href="/methodology">점수 읽는 법 →</a></div><p className="theme-coverage">선정 {summary.total}개 전체 표시 · 계산 가능 {summary.available}개 · 상태 비교 {summary.comparable}개{summary.restricted>0?` · 추정 민감 ${summary.restricted}개 제외`:""}. 참여 수는 이 편집 목록 안에서만 계산합니다.</p>
 {summary.comparable>0&&summary.anomalous===0&&<p className="theme-calm">현재 이 목록에서 이례적 활동 기준을 충족한 종목은 없습니다. 조용한 종목도 그대로 표시합니다.</p>}
 <div className="theme-table"><div className="theme-table-head" aria-hidden="true"><span>기업 · 역할</span><span>MOVENT · 5거래일 변화</span><span>해석 근거 · 반복·동반·배율</span><span>관심종목</span></div>{theme.members.map(member=>{
  const s=member.stock;
  return <article className={`theme-row${s?"":" unavailable-theme-row"}`} key={member.ticker}><div className="theme-company">{s||member.hasRoute?<a href={`/stocks/${member.ticker}`}><b>{member.ticker}</b><span>{s?.company??member.name} ↗</span></a>:<><b>{member.ticker}</b><span>{member.name}</span></>}<small>{member.role}</small></div>
   <MoventScore score={s?.movent??null} change={s?.change5d??null}/>
   <div className="theme-state">{s?<><b className={s.quality==="sensitive"?"limited":s.anomalous?"active":""}>{s.quality==="sensitive"?"추정 민감 · 비교 제한":s.anomalous?"이례적 활동 기준 충족":"이례적 활동 기준 미만"}</b><span>반복 {s.days5}/{s.observedDays5}일 · {s.streak}일 연속</span><span>{s.breadthSource==="industry"?"산업 동반":"섹터 대체"} {s.breadthAvailable?`${s.breadthCount}/${s.breadthTotal}개`:"표본 부족"} · 20일 대비 {s.ratio20.toFixed(2)}배</span><small>{qualityText(s)}</small></>:<><b>{member.hasRoute?"현재 계산 불가":"현재 제공 범위 밖"}</b><span>{member.reason}</span></>}</div>
   {s?<WatchButton ticker={s.ticker} movent={s.movent} asOf={s.date} stock={s}/>:<span className="theme-unavailable">저장·비교 불가</span>}
  </article>;
 })}</div>
 <div className="theme-changes"><div><h3>이 분야에서 마지막 확인 이후</h3><p>현재 활동 수준과 별도로, 저장했던 날짜와 기준 충족 여부가 달라졌는지 확인합니다.</p></div>
 {!ready?<p>저장한 비교 기준을 불러오는 중…</p>:changes.length?<div className="theme-change-links">{changes.map(m=><a key={m.ticker} href={`/stocks/${m.ticker}`}><b>{m.ticker} · {m.event.title}</b><span>{m.event.description}</span></a>)}<a className="text-link" href="/watchlist">관심종목에서 확인 완료하기 →</a></div>:<p className="theme-change-empty">{comparisons.length?`비교 가능한 ${comparisons.length}개 종목에 현재 확인된 새 변화가 없습니다.`:"아직 비교할 저장 기준이 없습니다. 관심종목을 저장하면 다음 데이터부터 변화를 확인할 수 있습니다. 기존 저장 종목은 관심종목 화면에서 비교 기준을 설정하세요."}</p>}</div>
 <details className="theme-method"><summary>종목 선정 기준·제공 범위</summary><p>{theme.scope}</p><p>표시 순서는 편집 순서입니다. 종목은 분야 간 중복될 수 있으며 가격 상승·매수세·이벤트 원인을 판단하지 않습니다. 거래 증가는 20일 중앙 거래대금의 1.5배 이상, 이례적 활동은 별도 v1 기준입니다.</p><p>분류 확인: 2026-09-08 · {theme.members.map(m=>m.ticker).join(", ")}</p>{theme.sources.length>0&&<p>{theme.sources.map(source=><a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer">{source.label} ↗ </a>)}</p>}<a href="/methodology">계산 기준 자세히 보기 →</a></details>
 </section>;
}
