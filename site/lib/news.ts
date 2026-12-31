import fallback from '../data/news-events.json';
import {DATA_ROOT} from './data-source';
export type WindowRow={label:string;status:string;date?:string;movent?:number|null;ratio20?:number|null;returnPct?:number|null;peerCount?:number;marketCount?:number;peerExcessPct?:number|null;marketExcessPct?:number|null};
export type NewsEvent={id:string;title:string;url:string;publisher:string;country:string;publishedAt:string|null;modifiedAt:string|null;officialAt:string|null;officialSourceUrl:string|null;firstSeenAt:string;tickers:string[];entityStatus:string;categories:string[];linkageNote:string;sources:{id:string;title:string;url:string;publisher:string;publishedAt:string|null;modifiedAt:string|null;firstSeenAt:string}[];analysis:{status:string;session?:string|null;phase?:string;timeBasis?:string;followUp?:string;preEventActivity?:boolean|null;peerBasis?:string;windows:WindowRow[]}};
export type NewsFeed={version:string;generatedAt:string;marketRevision:string;errors:Record<string,string>;events:NewsEvent[];validation:{status:string;pointInTimeSince:string;cohortStatus:string;holdoutStatus:string}};
let accepted=fallback as unknown as NewsFeed,expires=0;
export async function getNews():Promise<NewsFeed>{
 if(Date.now()<expires)return accepted;
 try{const r=await fetch(DATA_ROOT+'data/news/events.json',{signal:AbortSignal.timeout(5000)});if(!r.ok)throw Error('feed');const d=await r.json() as NewsFeed;if(d.version!=='news-research/1'||!Array.isArray(d.events)||!d.events.every(e=>Array.isArray(e.tickers)&&Array.isArray(e.sources)&&Array.isArray(e.analysis?.windows))||d.generatedAt<accepted.generatedAt)throw Error('invalid');accepted=d;expires=Date.now()+300000;}catch{expires=Date.now()+60000;}return accepted;
}
