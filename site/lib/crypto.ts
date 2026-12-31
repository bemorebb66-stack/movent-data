import {DATA_ROOT} from './data-source';
import fallback from '../data/crypto.json';
export type CryptoBar={startAt:string;endAt:string;open:number;high:number;low:number;close:number;turnover:number;volume:number;movent:number;ratio20:number;changePct:number;anomaly:boolean};
export type CryptoAsset={symbol:'BTC'|'ETH';name:string;market:string;currency:'KRW';collectedAt:string;price:number;priceAt:string;history:CryptoBar[]};
export type CryptoFeed={version:string;generatedAt:string;source:string;intervalHours:number;assets:CryptoAsset[]};
const HOUR=3600000;
const time=(v:unknown)=>typeof v==='string'&&Number.isFinite(Date.parse(v))?Date.parse(v):NaN;
const positive=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>0;
export function validateCrypto(value:unknown):value is CryptoFeed{
 const d=value as CryptoFeed;
 if(!d||d.version!=='crypto/1'||d.source!=='Upbit KRW'||d.intervalHours!==8||!Number.isFinite(time(d.generatedAt))||time(d.generatedAt)>Date.now()+60000||!Array.isArray(d.assets)||d.assets.length!==2)return false;
 if(new Set(d.assets.map(a=>a.symbol)).size!==2)return false;
 return d.assets.every(a=>['BTC','ETH'].includes(a.symbol)&&a.market===`KRW-${a.symbol}`&&a.currency==='KRW'&&typeof a.name==='string'&&positive(a.price)&&time(a.collectedAt)===time(d.generatedAt)&&time(a.priceAt)<=time(a.collectedAt)+60000&&time(a.collectedAt)-time(a.priceAt)<=900000&&Array.isArray(a.history)&&a.history.length>0&&a.history.length<=1000&&a.history.every((b,i)=>{
  const start=time(b.startAt),end=time(b.endAt);
  return Number.isFinite(start)&&start%(8*HOUR)===0&&end-start===8*HOUR&&end<=time(a.collectedAt)&&(!i||time(a.history[i-1].endAt)===start)&&[b.open,b.high,b.low,b.close,b.turnover,b.volume,b.ratio20].every(positive)&&b.high>=Math.max(b.open,b.close)&&b.low<=Math.min(b.open,b.close)&&Number.isFinite(b.movent)&&b.movent>=0&&b.movent<=100&&Number.isFinite(b.changePct)&&Math.abs(b.changePct-(b.close/b.open-1)*100)<.002&&typeof b.anomaly==='boolean';
 }));
}
export function nextCryptoCollection(collectedAt:string){
 const t=time(collectedAt),base=Math.floor(t/(8*HOUR))*(8*HOUR);
 return new Date(base>t?base:base+8*HOUR).toISOString();
}
export function cryptoIsDelayed(feed:CryptoFeed,now=Date.now()){
 const expectedEnd=Math.floor((now-30*60000)/(8*HOUR))*(8*HOUR);
 return feed.assets.some(a=>time(a.history.at(-1)!.endAt)<expectedEnd)||now>time(nextCryptoCollection(feed.generatedAt))+30*60000;
}
let accepted=fallback as CryptoFeed,expires=0,pending:Promise<void>|undefined,fetchFailed=false,lastAttemptFailed=false;
const url=DATA_ROOT+'data/crypto/';
export async function getCrypto(){
 if(Date.now()>=expires){
  pending??=(async()=>{
   try{
    const [response,status]=await Promise.all([fetch(url+'latest.json?v='+Math.floor(Date.now()/300000),{signal:AbortSignal.timeout(8000),cache:'no-store'}),fetch(url+'status.json?v='+Math.floor(Date.now()/300000),{signal:AbortSignal.timeout(8000),cache:'no-store'}).then(r=>r.ok?r.json():null).catch(()=>null)]);
    if(!response.ok)throw Error('feed');
    const data:unknown=await response.json();
    if(!validateCrypto(data)||time(data.generatedAt)<time(accepted.generatedAt)||data.assets.some(a=>time(a.history.at(-1)!.endAt)<time(accepted.assets.find(p=>p.symbol===a.symbol)!.history.at(-1)!.endAt)))throw Error('invalid or regressing feed');
    accepted=data;fetchFailed=false;lastAttemptFailed=Boolean(status&&time(status.checkedAt)>=time(data.generatedAt)&&status.ok===false);expires=Date.now()+300000;
   }catch{fetchFailed=true;expires=Date.now()+60000;}
  })().finally(()=>{pending=undefined});
  await pending;
 }
 return {feed:accepted,fetchFailed,lastAttemptFailed,delayed:cryptoIsDelayed(accepted)};
}
