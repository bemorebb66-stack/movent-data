import {priceChartModel,formatChartPrice,type PriceObservation} from "../lib/price-chart";
export function PriceChart({data,label,currency="USD"}:{data:PriceObservation[];label:string;currency?:string}){
  const money=(v:number)=>formatChartPrice(v,currency);
  const axis=(v:number)=>formatChartPrice(v,currency,Math.abs(v)>=100?0:2);
  const model=priceChartModel(data);
  if(!model.available)return <div className="quiet-state" role="status"><b>표시할 {label} 관측이 없습니다.</b><p>가격을 추정해 연결하지 않습니다.</p></div>;
  const range=(gap:{from:string;to:string})=>gap.from===gap.to?gap.from:`${gap.from}–${gap.to}`;
  return <div className="price-chart-frame"><div className="chart price-chart" aria-label={`${label} 추이 · 관측 ${model.available}일 · 누락 ${model.missing}일`}><div className="chart-labels"><span>{axis(model.max)}</span><span>{axis((model.max+model.min)/2)}</span><span>{axis(model.min)}</span></div><div className="line-plot"><svg viewBox="0 0 1000 200" preserveAspectRatio="none" role="img" aria-label={`${label} · 음영은 가격 누락, 점은 단독 또는 마지막 관측`}>
  <title>{`${label} 흐름. ${model.missing?`가격 데이터 없는 ${model.missing}일은 선을 연결하지 않았습니다.`:"표시 구간에 누락된 가격이 없습니다."}`}</title>
  {[10,100,190].map(y=><line key={y} className="line-grid" x1="12" x2="988" y1={y} y2={y}/>)}
  {model.gaps.map(gap=><rect key={gap.from} className="price-gap-band" x={gap.x} y="5" width={gap.width} height="190"><title>{`${range(gap)} · 가격 데이터 없음`}</title></rect>)}
  {model.segments.filter(segment=>segment.length>1).map(segment=><polyline className="price-line" key={segment[0].index} points={segment.map(p=>`${p.x},${p.y}`).join(" ")}/>)}
  {model.segments.flatMap(segment=>segment.filter(p=>segment.length===1||p.index===model.last?.index)).map(p=><circle key={p.index} className="price-observation-dot" cx={p.x} cy={p.y} r="5"><title>{`${p.date} · ${money(p.value)}`}</title></circle>)}
  {model.plotted.map(p=>p&&<circle className="price-hit" key={p.index} cx={p.x} cy={p.y} r="8" tabIndex={0} aria-label={`${p.date} · ${label} ${money(p.value)}`}><title>{`${p.date} · ${money(p.value)}`}</title></circle>)}
  </svg></div><div className="chart-axis"><span>{model.points[0]?.date}</span><span>{model.points.at(-1)?.date}</span></div></div>
  <div className="price-data-legend"><span><i className="gap-swatch"/>음영: 가격 데이터 없음</span><span><i className="dot-swatch"/>점: 단독·마지막 관측</span></div>
  {model.missing>0&&<details className="price-gap-notice"><summary>가격 {model.missing}일 누락 · 선을 연결하지 않았습니다</summary><p>{model.gaps.map(range).join(", ")}</p><p>음영 사이에 하루만 관측된 가격도 점으로 표시합니다. 선의 단절은 가격 급락을 뜻하지 않습니다.</p></details>}
  </div>;
}
