import payload from '../data/movent.json';
const source=payload as unknown as {vendorSupplement?:{from:string;to:string;membershipAsOf:string}};
export const sourceDescription=source.vendorSupplement
 ? `${source.vendorSupplement.from}~${source.vendorSupplement.to} 종가·거래량: Yahoo Finance 직접 수집 · 종목 분류·구성: BVT ${source.vendorSupplement.membershipAsOf}`
 : '종가·거래량 및 종목 구성: BVT 일별 스냅샷';
