"use client";
import {useEffect,useState} from "react";
import {collectionScheduleDetail,formatCollectionTime,marketFreshness,type ExchangeSchedule,type MarketFreshness} from "../lib/freshness";

type CountryRefreshProps = {
 asOf: string;
 revision: string;
 releaseStatus: string;
 country?: string;
 schedule?: ExchangeSchedule;
 lastSuccessAt?: string;
 initial: MarketFreshness;
};

export function CountryRefresh({asOf,revision,releaseStatus,country,schedule,lastSuccessAt,initial}:CountryRefreshProps){
 const [freshness,setFreshness]=useState(initial);
 const [state,setState]=useState("idle");
 useEffect(()=>{
  let active=true,running=false,controller:AbortController|undefined;
  async function check(){
   if(running||document.visibilityState==="hidden")return;
   running=true;
   controller=new AbortController();
   const timeout=setTimeout(()=>controller?.abort(),20000);
   setState("checking");
   setFreshness(marketFreshness(asOf,releaseStatus,new Date(),schedule));
   try{
    const response=await fetch("/api/status.json",{cache:"no-store",signal:controller.signal});
    if(!response.ok)throw new Error("status");
    const latest=country?(await response.json()).countries?.[country]:undefined;
    if(!active)return;
    if(typeof latest?.revision==="string"&&Date.parse(latest.revision)>Date.parse(revision)){
     setState("new");
     return;
    }
    setState("ok");
   }catch{
    if(active)setState("error");
   }finally{
    clearTimeout(timeout);
    running=false;
   }
  }
  void check();
  const timer=setInterval(check,300000);
  window.addEventListener("movent:check",check);
  window.addEventListener("online",check);
  return()=>{
   active=false;
   controller?.abort();
   clearInterval(timer);
   window.removeEventListener("movent:check",check);
   window.removeEventListener("online",check);
  };
 },[asOf,revision,releaseStatus,country,schedule]);
 return <aside className={`data-refresh ${freshness.state}`} aria-label="데이터 갱신 상태">
  <div><b>기준 거래일 {asOf}</b><span role="status">{state==="new"?"새 데이터 준비 완료":state==="error"?`${freshness.label} · 연결 확인 필요`:freshness.label}</span></div>
  <small><span>마지막 수집 성공 {formatCollectionTime(lastSuccessAt)}</span>{" · "}<span>다음 수집 예정 {formatCollectionTime(freshness.nextCollectionAt)}</span></small>
  <button disabled={state==="checking"} onClick={()=>state==="new"?window.location.reload():window.dispatchEvent(new Event("movent:check"))}>{state==="new"?"새 데이터 보기":state==="checking"?"확인 중…":"지금 확인"}</button>
  <details>
   <summary>갱신 기준</summary>
   <p>{collectionScheduleDetail}</p>
   <p>필요 거래일 {freshness.expectedSession??"달력 확인 필요"}{freshness.dueAt?` · 해당 거래일 수집 예정 ${formatCollectionTime(freshness.dueAt)}`:""}.</p>
   {!lastSuccessAt&&<p>확인된 자료 발행 {formatCollectionTime(revision)}</p>}
  </details>
 </aside>;
}
