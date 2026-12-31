"use client";
import {useEffect,useState} from "react";
import {LineChart} from "./LineChart";
import {unpackHistory} from "../lib/history-pack";
/**
 * Draws in the browser. A finished chart is hundreds of SVG nodes, and with
 * thousands of stock pages that markup alone would pass the 1 GB hosting limit.
 */
export function HistoryChart({from,dates,values,...props}:{from:string;dates:number[];values:(number|null)[];label?:string;price?:boolean;currency?:string}){
 const [ready,setReady]=useState(false);
 useEffect(()=>setReady(true),[]);
 if(!ready)return <div className="chart history-pending" aria-busy="true"/>;
 return <LineChart data={unpackHistory(from,dates,values)} {...props}/>;
}
