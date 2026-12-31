import {getMarketMetadata} from "../lib/market-store";
import {countryDefinitions} from "../lib/country-model";
import {collectionScheduleDetail,collectionScheduleSummary,formatCollectionTime,marketFreshness,type MarketFreshness} from "../lib/freshness";

export async function GlobalMarketStatus(){
 const metadata = await getMarketMetadata();
 const now = new Date();
 const rows = countryDefinitions.flatMap(definition => {
  const market = metadata[definition.countryCode];
  if (!market) return [];
  return [{definition,market,freshness:marketFreshness(market.asOf,market.releaseStatus,now,market.schedule)}];
 });
 const count = (state: MarketFreshness["state"]) => rows.filter(row => row.freshness.state === state).length;
 return <section className="global-market-status" aria-label="전체 시장 갱신 상태">
  <div>
   <b>{rows.length}개 시장 중 {count("fresh")}개 최신 · {count("waiting")}개 대기 · {count("delayed")}개 지연{count("unknown")?` · ${count("unknown")}개 확인 필요`:""}</b>
   <span>{collectionScheduleSummary}</span>
  </div>
  <details>
   <summary>국가별 기준일과 수집 일정</summary>
   <div className="responsive-table data-table-scroll"><table className="table">
    <thead><tr><th>시장</th><th>기준 거래일</th><th>갱신 상태</th><th>마지막 수집 성공</th><th>다음 수집 예정</th></tr></thead>
    <tbody>{rows.map(({definition,market,freshness})=><tr key={definition.countryCode}>
     <td data-label="시장"><a href={`/markets/${definition.slug}`}>{definition.countryName}</a></td>
     <td data-label="기준 거래일">{market.asOf}</td>
     <td data-label="갱신 상태">{freshness.label}{market.retainedReason&&<small>{market.retainedReason}</small>}</td>
     <td data-label="마지막 수집 성공">{formatCollectionTime(market.lastSuccessAt)}{!market.lastSuccessAt&&<small>자료 발행 {formatCollectionTime(market.revision)}</small>}</td>
     <td data-label="다음 수집 예정">{formatCollectionTime(freshness.nextCollectionAt)}</td>
    </tr>)}</tbody>
   </table></div>
   <p>{collectionScheduleDetail}</p>
  </details>
 </section>;
}
