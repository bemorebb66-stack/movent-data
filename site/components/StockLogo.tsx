"use client";
import {useEffect,useState} from "react";
import {stockLogoCandidates,stockMonogram} from "../lib/logo";

export function StockLogo({ticker,company,size="large",eager=false}:{ticker:string;company:string;size?:"small"|"medium"|"large";eager?:boolean}){
  const [attempt,setAttempt]=useState(0),candidates=stockLogoCandidates(ticker),failed=attempt>=candidates.length;
  useEffect(()=>setAttempt(0),[ticker]);
  return <span className={`stock-logo stock-logo-${size}${failed?" stock-logo-fallback":""}`} aria-hidden="true">
    {/* Native img keeps the external ticker-logo fallback lightweight and controllable. */}
    {/* eslint-disable-next-line @next/next/no-img-element */}
    {failed?<span>{stockMonogram(ticker,company)}</span>:<img key={candidates[attempt]} src={candidates[attempt]} alt="" loading={eager?"eager":"lazy"} decoding="async" referrerPolicy="no-referrer" onError={()=>setAttempt(i=>i+1)}/>}
  </span>;
}
