"use client";
import {useMemo,useState} from "react";

export type Constituent={ticker:string;company:string;movent:number;change5d:number|null;ratio20:number;days5:number;observedDays5:number};
const PAGE_SIZE=20;

export function ConstituentTable({stocks}:{stocks:Constituent[]}){
  const [query,setQuery]=useState(""),[sort,setSort]=useState("ratio"),[page,setPage]=useState(0);
  const filtered=useMemo(()=>stocks.filter(stock=>`${stock.ticker} ${stock.company}`.toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>sort==="ratio"?b.ratio20-a.ratio20:sort==="change"?(b.change5d??-Infinity)-(a.change5d??-Infinity):sort==="alpha"?a.ticker.localeCompare(b.ticker):b.movent-a.movent),[query,sort,stocks]);
  const maxPage=Math.max(0,Math.ceil(filtered.length/PAGE_SIZE)-1),visible=filtered.slice(page*PAGE_SIZE,(page+1)*PAGE_SIZE);
  function updateQuery(value:string){setQuery(value);setPage(0)}
  function updateSort(value:string){setSort(value);setPage(0)}
  return <><div className="table-tools"><label>구성종목 검색<input value={query} onChange={event=>updateQuery(event.target.value)} placeholder="티커 또는 회사명"/></label><label>정렬<select value={sort} onChange={event=>updateSort(event.target.value)}><option value="ratio">거래대금 배율 순</option><option value="movent">MOVENT 높은 순</option><option value="change">5일 변화 큰 순</option><option value="alpha">티커 순</option></select></label><span>{filtered.length}개 결과</span></div><div className="responsive-table"><table className="table constituent-table"><thead><tr><th>티커</th><th>MOVENT</th><th>5일 변화</th><th>20일 거래 배율</th><th>이례적 활동 일수</th></tr></thead><tbody>{visible.map(stock=><tr key={stock.ticker}><td><a href={`/stocks/${stock.ticker}`}>{stock.ticker}</a> <small>{stock.company}</small></td><td data-label="MOVENT">{Math.round(stock.movent)}</td><td data-label="5일 변화" className="mchange">{stock.change5d===null?"N/A":`${stock.change5d>0?"+":""}${stock.change5d}`}</td><td data-label="거래 배율">{stock.ratio20.toFixed(2)}배</td><td data-label="반복 일수">{stock.days5}/{stock.observedDays5}일</td></tr>)}</tbody></table></div>{maxPage>0&&<div className="pagination"><button disabled={page===0} onClick={()=>setPage(value=>value-1)}>이전</button><span>{page+1} / {maxPage+1}</span><button disabled={page===maxPage} onClick={()=>setPage(value=>value+1)}>다음</button></div>}</>
}
