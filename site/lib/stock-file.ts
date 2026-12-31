import type {ExplorerEntry} from "./explorer-model";
export type StockFile={asOf:string;revision:string;rows:ExplorerEntry[];text:string};
const files=new Map<string,Promise<StockFile>>();
/** One download per market and page view; a failed one can be tried again. */
export function loadStockFile(country:string):Promise<StockFile>{
 const saved=files.get(country);if(saved)return saved;
 const work=fetch(`/api/stocks/${country}.json`,{signal:AbortSignal.timeout(20000)}).then(async response=>{
  if(!response.ok)throw new Error("Stock list unavailable");
  const data=await response.json() as Omit<StockFile,"text">;
  if(!Array.isArray(data.rows)||typeof data.asOf!=="string")throw new Error("Invalid stock list");
  return {...data,text:JSON.stringify(data.rows)};
 });
 files.set(country,work);work.catch(()=>files.delete(country));
 return work;
}
