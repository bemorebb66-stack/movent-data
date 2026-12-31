"use client";
import {useMemo,useState} from "react";
import Link from "./AppLink";
import {StockLogo} from "./StockLogo";
export function ComparisonPeers({data}:{data:string}){
 const rows=useMemo(()=>JSON.parse(data) as {ticker:string;company:string;industry:string;anomalous:boolean;ratio20:number}[],[data]),[query,setQuery]=useState(""),[page,setPage]=useState(0);
 const filtered=rows.filter(s=>`${s.ticker} ${s.company}`.toLowerCase().includes(query.toLowerCase())),pages=Math.max(1,Math.ceil(filtered.length/20)),current=Math.min(page,pages-1);
 return <div><label className="peer-search">실제 비교 기업 검색<input value={query} onChange={e=>{setQuery(e.target.value);setPage(0)}} placeholder="회사명·종목 코드"/></label><p role="status">전체 비교 기업 {rows.length}개 · 검색 결과 {filtered.length}개</p><div className="responsive-table data-table-scroll"><table className="table"><thead><tr><th>기업</th><th>표준 업종</th><th>오늘 발생</th><th>20일 배율</th></tr></thead><tbody>{filtered.slice(current*20,(current+1)*20).map(p=><tr key={p.ticker}><td><Link href={`/stocks/${p.ticker}`} className="stock-list-identity"><StockLogo ticker={p.ticker} company={p.company} size="small"/><span><b>{p.company}</b><small>{p.ticker}</small></span></Link></td><td>{p.industry}</td><td>{p.anomalous?"발생":"미발생"}</td><td>{p.ratio20.toFixed(2)}배</td></tr>)}</tbody></table></div><div className="pagination"><button disabled={!current} onClick={()=>setPage(current-1)}>이전</button><span>{current+1} / {pages}</span><button disabled={current+1>=pages} onClick={()=>setPage(current+1)}>다음</button></div></div>;
}
