import {PriceChart} from "./PriceChart";
export function LineChart({data,label="MOVENT 지수",price=false,currency="USD"}:{data:(number|{date:string;value:number|null})[];label?:string;price?:boolean;currency?:string}){
  const points=data.map((item,index)=>typeof item==="number"?{date:`거래일 ${index+1}`,value:item}:item);
  const values=points.flatMap(point=>point.value===null?[]:[point.value]);
  const min=price&&values.length?Math.min(...values):0,max=price&&values.length?Math.max(...values):100;
  if(price)return <PriceChart data={points} label={label} currency={currency}/>;
  return <div className="chart" aria-label={`${label} 추이`}><div className="chart-labels"><span>{Math.round(max)}</span><span>{Math.round((max+min)/2)}</span><span>{Math.round(min)}</span></div><div className="plot">{points.map((point,index)=>point.value===null?<i className="gap" key={index}/>:<i key={index} style={{height:`${Math.max(2,((point.value-min)/(max-min||1))*100)}%`}} title={`${point.date} · ${label}: ${point.value}`}/>)}</div><div className="chart-axis"><span>{points[0]?.date??""}</span><span>{points.at(-1)?.date??""}</span></div></div>;
}
