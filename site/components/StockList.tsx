"use client";
import {useEffect,useRef,useState,type ComponentProps} from "react";
import {StockExplorer} from "./StockExplorer";
import {loadStockFile,type StockFile} from "../lib/stock-file";
type Props=Omit<ComponentProps<typeof StockExplorer>,"stockData"|"country"|"initialQuery"|"asOf">&{country:string};
/** Loads one market's list, then hands it to the explorer, which reads filters from the address. */
export function StockList({country,...props}:Props){
 const [file,setFile]=useState<StockFile|null>(null),[failed,setFailed]=useState(false),[retry,setRetry]=useState(0),box=useRef<HTMLDivElement>(null);
 useEffect(()=>{
  let active=true;setFailed(false);
  // A page that holds both markets only loads the one on screen.
  if(!box.current?.offsetParent)return;
  loadStockFile(country).then(value=>{if(active)setFile(value)},()=>{if(active)setFailed(true)});
  return()=>{active=false};
 },[country,retry]);
 if(file)return <StockExplorer {...props} country={country} asOf={file.asOf} stockData={file.text}/>;
 return <div ref={box} className="stock-list-pending" aria-busy={!failed}>{props.pageHeading&&<h1>{props.countryName} · 종목 탐색</h1>}{failed
  ?<p className="warning" role="alert">종목 목록을 불러오지 못했습니다. <button onClick={()=>setRetry(n=>n+1)}>다시 시도</button></p>
  :<p role="status">{props.countryName} 종목 목록을 불러오고 있습니다…</p>}</div>;
}
