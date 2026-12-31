import {useSyncExternalStore} from "react";
import {validBaseline} from "./research";
import type {SavedWatch} from "./watchlist";
const KEY="movent.watchlist.v1";
const EVENT="movent-watchlist";
export function parseWatches(raw:string|null):SavedWatch[] {
  try {
    const items:unknown=JSON.parse(raw||"[]");
    if(!Array.isArray(items))return [];
    const unique=new Map<string,SavedWatch>();
    for(const item of items){
      if(!item||typeof item!=="object"||typeof item.ticker!=="string"||!Number.isFinite(item.lastSeen))continue;
      const ticker=item.ticker.toUpperCase();
      if(!/^[A-Z0-9.^-]{1,20}$/.test(ticker))continue;
      unique.set(ticker,{ticker,lastSeen:item.lastSeen,lastSeenAt:typeof item.lastSeenAt==="string"?item.lastSeenAt:undefined,methodVersion:item.methodVersion,baseline:validBaseline(item.baseline)?item.baseline:undefined,previousBaseline:validBaseline(item.previousBaseline)?item.previousBaseline:undefined});
    }
    return [...unique.values()];
  }catch{return []}
}
function getSnapshot(){try{return localStorage.getItem(KEY)||"[]"}catch{return "[]"}}
function subscribe(callback:()=>void){
  const storage=(event:StorageEvent)=>{if(event.key===KEY||event.key===null)callback()};
  window.addEventListener(EVENT,callback);window.addEventListener("storage",storage);
  return ()=>{window.removeEventListener(EVENT,callback);window.removeEventListener("storage",storage)};
}
export function useWatches(){const raw=useSyncExternalStore(subscribe,getSnapshot,()=>null);return {ready:raw!==null,items:parseWatches(raw)}}
export function loadWatches(){return parseWatches(getSnapshot())}
export function saveWatches(items:SavedWatch[]){
  try{localStorage.setItem(KEY,JSON.stringify(items));window.dispatchEvent(new Event(EVENT));return true}catch{return false}
}
