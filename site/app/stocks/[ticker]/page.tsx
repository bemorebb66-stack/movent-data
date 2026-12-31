import type {Metadata} from "next";
import {getLiveStock,getLiveTracked} from "../../../lib/countries";
import {DataRefresh} from "../../../components/DataRefresh";
import {LiveStockPage} from "../../../components/LiveStockPage";
import {notFound} from "next/navigation";
import {Header} from "../../../components/Header";
import {Footer} from "../../../components/UI";
import {StockLogo} from "../../../components/StockLogo";
export async function generateMetadata({params}:{params:Promise<{ticker:string}>}):Promise<Metadata>{
 const {ticker}=await params,live=await getLiveStock(ticker);
 if(!live){const unavailable=await getLiveTracked(ticker);if(unavailable)return {title:`${unavailable.tracked.company} · 계산 정보`,description:unavailable.tracked.reason??"계산에 필요한 관측을 확인합니다.",alternates:{canonical:`/stocks/${ticker.toUpperCase()}`}};}
 const s=live?.stock;
 return {title:s?`${s.ticker} · 거래 활동의 조사 근거`:`${ticker} · 계산 정보`,description:s?`${s.company}: 20일 중앙 거래대금 대비 ${s.ratio20}배. 반복 관측과 동종군 활동을 함께 확인하세요.`:"원본 데이터 및 계산 가능 여부를 확인합니다.",alternates:{canonical:`/stocks/${ticker.toUpperCase()}`}};
}
export default async function StockPage({params}:{params:Promise<{ticker:string}>}){
 const {ticker}=await params,live=await getLiveStock(ticker);
 if(live)return <LiveStockPage live={live}/>;
 const unavailable=await getLiveTracked(ticker);
 if(unavailable){const {tracked:t,source,definition:d}=unavailable;return <><main className="page research-page" id="main-content"><Header/><p className="breadcrumb"><a href={`/markets/${d.slug}`}>{d.countryName} 시장</a> / {t.ticker}</p><div className="detail-head"><div className="stock-identity"><StockLogo ticker={t.ticker} company={t.company}/><div><p className="eyebrow">{d.countryName} · {t.ticker}</p><h1>{t.company}</h1></div></div></div><DataRefresh asOf={source.asOf} revision={source.revision} releaseStatus={source.releaseStatus} country={d.countryCode} schedule={source.schedule} lastSuccessAt={source.lastSuccessAt}/><section className="panel"><h2>계산 불가 · {t.exclusionLabel??"자료 미확보"}</h2><p>{t.reason??"연속된 장 마감 이력 또는 유동성 기준을 확인할 수 없습니다."}</p><p>관측이 없는 종목은 MOVENT 평균과 참여율 계산에서 제외합니다. 관측 부족을 거래 활동 0으로 처리하지 않습니다.</p><p>위 내용은 실제 수집 과정에서 기록된 사유입니다. 조회 실패만으로 거래정지나 코드 연결 오류를 확정하지 않습니다. 다음 자동 수집에서 다시 확인합니다.</p><a className="button" href={`/stocks?country=${d.countryCode}`}>계산 가능한 {d.countryName} 종목 보기 →</a></section></main><Footer/></>;}
 notFound();
}
