import Link from "./AppLink";
import {Header} from "./Header";
import {Footer} from "./UI";
import {DataRefresh} from "./DataRefresh";
import {CountryHistory} from "./CountryExplorer";
import {ComparisonChange} from "./ComparisonChange";
import {IndexConstituentTable} from "./IndexConstituentTable";
import {aggregate,aggregateHistory,countryDefinitions} from "../lib/country-model";
import {getCountryDataset,getCountryStocks} from "../lib/countries";
import {cache} from "react";
import {getMarketMetadata} from "../lib/market-store";
const aliases:Record<string,string>={sp500:"sp-500",nasdaq100:"nasdaq-100",dow:"dow-30",russell2000:"russell-2000"};
export const getLiveIndex=cache(async(slug:string)=>{
 const metadata=await getMarketMetadata();
 for(const definition of countryDefinitions){
  const quote=metadata[definition.countryCode]?.indices.find(q=>q.slug===slug||aliases[q.slug]===slug);
  if(quote){
   const source=await getCountryDataset(definition.countryCode);if(!source)return undefined;
   const membership=source.markets.find(m=>m.slug===slug||m.slug===(aliases[quote.slug]??quote.slug));
   const all=await getCountryStocks(definition.countryCode),members=membership?new Set(membership.constituents):null,stocks=members?all.filter(s=>members.has(s.ticker)):all;
   return {quote,source,definition,membership,stocks};
  }
 }
});
export async function IndexDetailPage({index}:{index:NonNullable<Awaited<ReturnType<typeof getLiveIndex>>>}){
 const {quote:q,source,definition,membership,stocks}=index,score=aggregate(stocks,membership?.sourceTotal??source.tracked.length);
 const boardSample=membership?.scope==="board-sample",proxy=membership?.scope==="etf-proxy",sampleLabel=membership?boardSample?"시장 추적 상장종목":proxy?"지수 추종 ETF 보유종목":"추적 구성종목":"국가 대표 종목 표본";
 return <><main className="page country-dashboard" id="main-content"><Header/><p className="breadcrumb"><Link href="/markets">시장</Link> / <Link href={`/markets/${definition.slug}`}>{definition.countryName}</Link> / {q.name}</p><div className="country-heading"><p className="eyebrow">{definition.countryName} · {q.symbol}</p><h1>{q.name}</h1><p>지수 {q.date??"종가 확인 중"} · 종목 활동 {source.asOf}</p></div><nav className="index-tabs" aria-label="같은 국가 지수">{source.indices.map(i=><Link key={i.slug} href={`/markets/${i.slug}`} aria-current={i.slug===q.slug?"page":undefined}>{i.name}</Link>)}</nav><DataRefresh asOf={source.asOf} revision={source.revision} releaseStatus={source.releaseStatus} country={definition.countryCode} schedule={source.schedule} lastSuccessAt={source.lastSuccessAt}/><section className="country-metrics"><div><span>공식 지수 종가</span><strong>{q.price===null?"공급 데이터 확인 중":q.price.toLocaleString("ko-KR",{maximumFractionDigits:2})}</strong><small className={q.changePct!==null&&q.changePct>0?"delta-positive":""}>{q.price===null?"종가 수집 대기":q.changePct===null?"확인된 종가 · 등락률 비교값 수집 중":`${q.changePct>0?"+":""}${q.changePct.toFixed(2)}%`} · {q.date??"수집 대기"}</small></div><div><span>{sampleLabel} MOVENT</span><strong>{score.movent?.toFixed(1)??"계산 대상 연결 중"}</strong><small>{stocks.length.toLocaleString()}종목 반영{membership&&!boardSample?` / 대상 ${membership.sourceTotal.toLocaleString()}종목`:" · 전체 구성종목 아님"}</small></div><div><span>이례적 활동 참여율</span><strong>{score.breadth?.toFixed(1)??"—"}%</strong><small>{stocks.filter(s=>s.anomalous).length} / {stocks.length}종목</small></div></section><div className="index-comparison-strip"><ComparisonChange comparison={score.comparisons.change1d} period="전일 활동 변화"/><ComparisonChange comparison={score.comparisons.change5d} period="5거래일 활동 변화"/></div><p className="country-disclaimer">{membership?boardSample?"거래소 상장기업 중 계산 가능한 종목을 추적합니다. 지수의 확정 구성종목 목록과는 차이가 있을 수 있습니다.":proxy?`지수 추종 ETF가 공시한 보유 주식 중 계산 가능한 종목입니다. 현금·선물은 제외하며 지수의 공식 구성목록과 구분합니다. 반영 범위 ${score.coverage}%.`:`공개 구성목록 중 계산 가능한 종목만 반영합니다. 구성 기준일 ${membership.membershipAsOf??"확인 중"} · 반영 범위 ${score.coverage}%.`:"지수 구성종목 연결 범위는 확인 중입니다. 아래는 해당 국가의 대표 종목 표본이며 이 지수의 전체 구성종목이 아닙니다."} 공식 지수와 종목 활동의 동일가중 평균은 별도로 해석하세요.</p><Link className="text-link" href="#index-constituents">종목 목록 바로보기 ↓</Link><section className="panel" id="index-constituents"><div className="panel-head"><h2>{sampleLabel}</h2><span className="period">전체 {stocks.length.toLocaleString()}종목 탐색</span></div><p className="directory-note">회사명·티커로 검색하고 섹터와 활동 변화를 비교해 보세요. 현재 추적하는 모든 종목을 페이지별로 확인할 수 있습니다.</p><IndexConstituentTable currency={definition.currency} stockData={JSON.stringify(stocks.map(s=>({ticker:s.ticker,company:s.company,companyEn:s.companyEn,sector:s.sector,price:s.price,priceChange:s.priceChange,movent:s.movent,ratio20:s.ratio20,change5d:s.change5d,days5:s.days5,observedDays5:s.observedDays5,quality:s.quality,dollarVolume:s.dollarVolume,medianTurnover20:s.medianTurnover20,medianTurnover20Basis:s.medianTurnover20Basis,streak:s.streak})))}/></section><section className="panel"><h2>{sampleLabel}의 활동 추이</h2><CountryHistory history={aggregateHistory(stocks)}/></section><section className="panel"><h2>이 데이터는 어떻게 비교하나요?</h2><p>전일 {score.comparisons.change1d.count.toLocaleString()}종목 · 5거래일 {score.comparisons.change5d.count.toLocaleString()}종목을 동일한 종목끼리 비교했습니다. 부분 비교값은 전체 MOVENT의 단순 차이가 아닙니다.</p><p>종가 출처: {q.source??"Yahoo Finance"}{membership?.membershipAsOf?` · 구성 확인 ${membership.membershipAsOf}`:""}. 종가와 거래량은 장 마감 자료이며 실시간 시세가 아닙니다.</p>{membership?.sourceUrl&&<Link href={membership.sourceUrl} target="_blank" rel="noopener noreferrer">구성 범위 출처 ↗</Link>}</section><Link href={`/stocks?country=${definition.countryCode}`}>{definition.countryName} 전체 추적 종목 보기 →</Link></main><Footer/></>;
}
