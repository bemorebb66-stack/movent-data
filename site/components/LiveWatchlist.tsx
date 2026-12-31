"use client";
import {useEffect,useState} from "react";
import {countryForTicker} from "../lib/country-model";
import {loadStockFile} from "../lib/stock-file";
import {useWatches} from "../lib/watch-storage";
import {WatchlistTable,type WatchStock} from "./Watchlist";
const notTracked="현재 추적 목록에 없거나 자료 연결을 확인할 수 없습니다.";
export function LiveWatchlist(){
 const {ready,items}=useWatches(),[stocks,setStocks]=useState<WatchStock[]>([]),[unavailable,setUnavailable]=useState<Record<string,string>>({}),[state,setState]=useState("loading"),[retry,setRetry]=useState(0),tickers=items.map(i=>i.ticker).sort().join(",");
 useEffect(()=>{if(!ready)return;if(!tickers){setState("ready");setStocks([]);return}let active=true;setState("loading");
  async function load(){try{const names=new Set(tickers.split(",")),all:WatchStock[]=[],missing:Record<string,string>={};
   for(const country of new Set([...names].map(countryForTicker)))for(const row of (await loadStockFile(country)).rows){if(!names.delete(row.ticker))continue;if(row.available)all.push(row as WatchStock);else missing[row.ticker]=row.reason??notTracked}
   for(const name of names)missing[name]=notTracked;
   if(active){setStocks(all);setUnavailable(missing);setState("ready")}}catch{if(active)setState("error")}}
  void load();return()=>{active=false};
 },[ready,tickers,retry]);
 if(!ready||items.length>0&&state==="loading")return <section className="research-inbox" aria-busy="true">저장한 {items.length||""}개 종목의 국가별 최신 자료를 확인하고 있습니다…</section>;
 return <>{state==="error"&&<p className="warning" role="alert">자료 연결을 확인하지 못했습니다. 저장한 목록과 확인 기준은 유지됩니다. <button onClick={()=>setRetry(n=>n+1)}>다시 확인</button></p>}<WatchlistTable stocks={stocks} asOf="" unavailable={unavailable} dataError={state==="error"}/></>;
}
