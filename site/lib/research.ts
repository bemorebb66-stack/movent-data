import type {ResearchFields} from "./classification";
export type ResearchStock = ResearchFields & {
  ticker:string; company:string; date:string; movent:number; change5d:number|null; ratio20:number;
  anomalous:boolean; days5:number; observedDays5:number; streak:number;
  breadth:number; breadthCount:number; breadthTotal:number; breadthAvailable:boolean;
  breadthSource:string; industry:string; industrySlug:string; sector:string; sectorSlug:string;
  quality:string; baselineEstimated:number; sensitivity:number;
};
export type ResearchBaseline = {date:string; method:string; ratio20:number; anomalous:boolean;classificationVersion?:string;comparisonGroupId?:string|null};
export type ResearchEvent = {kind:"entered"|"left"|"anomaly"|"calmed"; title:string; description:string};
export function baselineFor(stock:ResearchStock):ResearchBaseline {
  return {date:stock.date,method:"v1.0",ratio20:stock.ratio20,anomalous:stock.anomalous,...(stock.classificationVersion?{classificationVersion:stock.classificationVersion,comparisonGroupId:stock.comparisonGroupId}:{})};
}
export function validBaseline(value:unknown):value is ResearchBaseline {
  if(!value||typeof value!=="object")return false;
  const x=value as ResearchBaseline;
  return /^\d{4}-\d{2}-\d{2}$/.test(x.date)&&x.method==="v1.0"&&Number.isFinite(x.ratio20)&&x.ratio20>=0&&typeof x.anomalous==="boolean";
}
// These are endpoint comparisons. They never claim the first occurrence or a date inside a missing interval.
export function researchEvent(stock:ResearchStock,baseline?:ResearchBaseline):ResearchEvent|null {
  if(!validBaseline(baseline)||stock.date<=baseline.date||stock.quality==="sensitive")return null;
  const description=`${baseline.date} 확인 대비 · ${baseline.ratio20.toFixed(2)}배 → ${stock.ratio20.toFixed(2)}배`;
  if(baseline.ratio20<1.5&&stock.ratio20>=1.5)return {kind:"entered",title:"거래 증가 기준 진입",description};
  if(baseline.ratio20>=1.5&&stock.ratio20<1.5)return {kind:"left",title:"거래 증가 기준 미만으로",description};
  if(!baseline.anomalous&&stock.anomalous)return {kind:"anomaly",title:"이례적 활동 기준 충족",description};
  if(baseline.anomalous&&!stock.anomalous)return {kind:"calmed",title:"이례적 활동 기준 미만으로",description};
  return null;
}
export function activityTitle(stock:ResearchStock) {
  if(stock.anomalous&&stock.days5>=3&&stock.observedDays5===5)return "이례적 활동이 반복되고 있어요";
  if(stock.ratio20>=1.5)return "평소보다 거래대금이 늘었어요";
  if(!stock.anomalous&&stock.days5>=2)return "최근 이례적 활동 후 기준 미만이에요";
  return "현재 거래 활동을 확인하세요";
}
export function qualityText(stock:Pick<ResearchStock,"quality"|"baselineEstimated">) {
  return stock.quality==="sensitive"?"추정값에 민감 · 비교 제한":stock.baselineEstimated>0?`과거 기준 60일 중 ${stock.baselineEstimated}일 추정 포함`:"과거 기준 원본 관측";
}
