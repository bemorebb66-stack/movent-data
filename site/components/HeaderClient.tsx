"use client";
import Link from "./AppLink";
import { useEffect, useId, useMemo, useState, type KeyboardEvent } from "react";
import { usePathname } from "next/navigation";
import type { SearchStock } from "../lib/data";
type SearchEntry=Pick<SearchStock,"ticker"|"company"|"companyEn"|"phase"|"available">;
let savedSearch:SearchEntry[]|null=null,searchExpires=0,pendingSearch:Promise<SearchEntry[]>|null=null;
async function loadSearchIndex(){
 if(savedSearch&&Date.now()<searchExpires)return savedSearch;
 return pendingSearch??=(fetch("/api/search.json",{signal:AbortSignal.timeout(8000)}).then(async response=>{
  if(!response.ok)throw new Error("Search unavailable");
  const data=await response.json();
  if(!Array.isArray(data.stocks)||!data.stocks.every((s:SearchEntry)=>typeof s.ticker==="string"&&typeof s.company==="string"&&typeof s.companyEn==="string"))throw new Error("Invalid search index");
  savedSearch=data.stocks;searchExpires=Date.now()+300000;return data.stocks as SearchEntry[];
 }).finally(()=>{pendingSearch=null}));
}
export function HeaderClient({hero=false}:{hero?:boolean}) {
  const [searchIndex,setSearchIndex]=useState<SearchEntry[]>(savedSearch??[]),[searchState,setSearchState]=useState<"idle"|"loading"|"ready"|"error">(savedSearch?"ready":"idle");
  async function warmSearch(){
    if(searchState==="loading"||searchState==="ready"&&Date.now()<searchExpires)return;
    setSearchState("loading");
    try{setSearchIndex(await loadSearchIndex());setSearchState("ready")}catch{setSearchState("error")}
  }
  const [query,setQuery]=useState(""); const [menu,setMenu]=useState(false); const pathname=usePathname();
  const results=useMemo(()=>rankResults(searchIndex,query),[query,searchIndex]);
  useEffect(()=>{if(query)void warmSearch()},[query]);
  function go(ticker?:string){ const result=results.find(x=>x.ticker===(ticker||results[0]?.ticker)); if(result){setQuery(""); window.location.assign(`/stocks/${result.ticker}`);} }
  return <>{!hero && <><Link className="skip-link" href="#main-content">본문으로 건너뛰기</Link><header className="topbar"><Link className="brand" href="/">MOVENT<span className="brand-dot">.</span></Link><nav aria-label="주요 메뉴"><Link href="/markets" aria-current={pathname==="/"||pathname.startsWith("/markets")?"page":undefined}>시장</Link><Link href="/watchlist" aria-current={pathname==="/watchlist"?"page":undefined}>내 관심종목</Link><Link href="/stocks" aria-current={pathname.startsWith("/stocks")?"page":undefined}>종목 탐색</Link><Link href="/crypto" aria-current={pathname==="/crypto"?"page":undefined}>가상자산</Link><Link href="/news">뉴스·반응</Link><Link href="/methodology" aria-current={pathname==="/methodology"?"page":undefined}>방법론</Link></nav><div className="nav-search"><SearchBox onFocus={()=>void warmSearch()} loading={searchState==="loading"} failed={searchState==="error"} query={query} setQuery={setQuery} results={results} go={go}/></div><button className="menu-button" aria-label={menu?"메뉴 닫기":"메뉴 열기"} aria-expanded={menu} aria-controls="mobile-menu" onClick={()=>setMenu(!menu)}>{menu?"×":"☰"}</button></header>{menu&&<nav className="mobile-menu" id="mobile-menu" aria-label="모바일 메뉴"><Link href="/markets" aria-current={pathname==="/"||pathname.startsWith("/markets")?"page":undefined}>시장</Link><Link href="/watchlist" aria-current={pathname==="/watchlist"?"page":undefined}>내 관심종목</Link><Link href="/stocks" aria-current={pathname.startsWith("/stocks")?"page":undefined}>종목 탐색</Link><Link href="/crypto" aria-current={pathname==="/crypto"?"page":undefined}>가상자산</Link><Link href="/news">뉴스·반응</Link><Link href="/methodology" aria-current={pathname==="/methodology"?"page":undefined}>방법론</Link></nav>}</>}{hero && <div className="hero-search"><SearchBox onFocus={()=>void warmSearch()} loading={searchState==="loading"} failed={searchState==="error"} query={query} setQuery={setQuery} results={results} go={go}/></div>}</>;
}
function SearchBox({query,setQuery,results,go,onFocus,loading,failed}:{query:string;setQuery:(v:string)=>void;results:SearchEntry[];go:(v?:string)=>void;onFocus:()=>void;loading:boolean;failed:boolean}){
  const [active,setActive]=useState(0); const resultId=useId();
  useEffect(()=>setActive(0),[query]);
  function keyDown(event:KeyboardEvent<HTMLInputElement>){
    if(event.key==="ArrowDown"&&results.length){event.preventDefault();setActive(index=>(index+1)%results.length)}
    else if(event.key==="ArrowUp"&&results.length){event.preventDefault();setActive(index=>(index-1+results.length)%results.length)}
    else if(event.key==="Enter"){event.preventDefault();go(results[active]?.ticker)}
    else if(event.key==="Escape")setQuery("");
  }
  return <div className="search-wrap"><span className="search-icon" aria-hidden="true">⌕</span><input role="combobox" aria-label="티커 또는 회사명 검색" aria-autocomplete="list" aria-controls={resultId} aria-activedescendant={query&&results[active]?`${resultId}-${active}`:undefined} aria-expanded={Boolean(query)} value={query} onFocus={onFocus} onChange={e=>setQuery(e.target.value)} onKeyDown={keyDown} placeholder="티커 또는 회사명 검색"/>{query&&<div className="search-results" id={resultId} role="listbox" aria-live="polite">{loading?<p role="status">검색 목록을 불러오고 있습니다…</p>:failed?<p role="status">검색 연결을 확인해 주세요. 다시 입력하면 재시도합니다.</p>:results.length?results.map((s,index)=><button className={index===active?"active":undefined} id={`${resultId}-${index}`} role="option" aria-selected={index===active} key={s.ticker} onMouseEnter={()=>setActive(index)} onClick={()=>go(s.ticker)}><b>{s.ticker}</b><span><strong>{s.company}</strong><small>{s.available?`${s.phase}`:"현재 MOVENT 계산 불가"}</small></span><em>{s.available?"보기 ↗":"N/A"}</em></button>):<p>일치하는 추적 종목이 없습니다. 티커 철자나 영문 회사명을 확인해 주세요.</p>}</div>}</div>;
}



function rankResults(searchIndex:SearchEntry[],query:string){
  const needle=query.trim().toLowerCase();
  if(!needle)return [];
  return searchIndex
    .filter(stock=>stock.ticker.toLowerCase().includes(needle)||stock.company.toLowerCase().includes(needle)||stock.companyEn.toLowerCase().includes(needle))
    .sort((a,b)=>searchRank(a,needle)-searchRank(b,needle)||a.ticker.localeCompare(b.ticker))
    .slice(0,6);
}

function searchRank(stock:SearchEntry,needle:string){
  const ticker=stock.ticker.toLowerCase(),company=stock.company.toLowerCase(),companyEn=stock.companyEn.toLowerCase();
  if(ticker===needle||company===needle||companyEn===needle)return 0;
  if(ticker.startsWith(needle))return 1;
  if(company.startsWith(needle)||companyEn.startsWith(needle))return 2;
  if(ticker.includes(needle))return 3;
  return 4;
}
