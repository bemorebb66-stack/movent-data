export type PriceObservation={date:string;value:number|null};
export function formatChartPrice(value:number,currency="USD",maximumFractionDigits=2){return new Intl.NumberFormat("ko-KR",{style:"currency",currency,minimumFractionDigits:0,maximumFractionDigits}).format(value)}
export function priceChartModel(input:PriceObservation[]){
  const points=input.map(p=>({...p,value:p.value!==null&&Number.isFinite(p.value)?p.value:null}));
  const values=points.flatMap(p=>p.value===null?[]:[p.value]);
  const low=values.length?Math.min(...values):0,high=values.length?Math.max(...values):0;
  const padding=Math.max((high-low)*.08,Math.abs(high)*.005,.01);
  const min=low-padding,max=high+padding;
  const x=(index:number)=>points.length>1?22+index*956/(points.length-1):500;
  const plotted=points.map((p,index)=>p.value===null?null:{...p,value:p.value,index,x:x(index),y:190-180*(p.value-min)/(max-min)});
  const segments:NonNullable<(typeof plotted)[number]>[][]=[];
  for(const p of plotted){if(!p)continue;if(!segments.length||plotted[p.index-1]===null)segments.push([]);segments.at(-1)!.push(p)}
  const gaps:{from:string;to:string;count:number;x:number;width:number}[]=[];
  for(let i=0;i<points.length;i++){
    if(points[i].value!==null)continue;
    const first=i;while(i+1<points.length&&points[i+1].value===null)i++;
    const half=points.length>1?478/(points.length-1):478;
    const left=Math.max(12,x(first)-half),right=Math.min(988,x(i)+half);
    gaps.push({from:points[first].date,to:points[i].date,count:i-first+1,x:left,width:right-left});
  }
  return {points,plotted,segments,gaps,min,max,available:values.length,missing:points.length-values.length,last:plotted.findLast(p=>p!==null)};
}
