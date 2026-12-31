const DAY=86400000;
/** Dates travel as day offsets from the first one. */
export function packHistory(points:{date:string;value:number|null}[]){
 const from=points[0]?.date??"1970-01-01",start=Date.parse(from);
 return {from,dates:points.map(p=>(Date.parse(p.date)-start)/DAY),values:points.map(p=>p.value)};
}
export function unpackHistory(from:string,dates:number[],values:(number|null)[]){
 const start=Date.parse(from);
 return dates.map((offset,i)=>({date:new Date(start+offset*DAY).toISOString().slice(0,10),value:values[i]}));
}
