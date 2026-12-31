import type {ResearchBaseline} from "./research";
export type SavedWatch = {ticker:string;lastSeen:number;lastSeenAt?:string;methodVersion?:string;baseline?:ResearchBaseline;previousBaseline?:ResearchBaseline};
export function migrateWatchlist(items:SavedWatch[],stocks:{ticker:string;movent:number}[],asOf:string):SavedWatch[]{
 const current=new Map(stocks.map(s=>[s.ticker,s]));
 return items.map(item=>{const stock=current.get(item.ticker);return item.methodVersion!=="v1.0"&&stock?{...item,lastSeen:stock.movent,lastSeenAt:asOf,methodVersion:"v1.0"}:item});
}
