import Link from "./AppLink";
import {getCountries} from "../lib/countries";
import {getMarketMetadata} from "../lib/market-store";
import {comparableChanges} from "../lib/market-changes";

const changes = [
  {key: "new", label: "새로 나타남"},
  {key: "continuing", label: "이어짐"},
  {key: "ended", label: "끝남"},
] as const;
const shortDate = (date: string) => `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일`;

export async function MarketOverview() {
  const [countries, metadata] = await Promise.all([getCountries(), getMarketMetadata()]);
  const widest = Math.max(1, ...countries.map(country => country.breadth ?? 0));

  return (
    <section className="overview" aria-labelledby="overview-title">
      <h2 id="overview-title">어느 시장에 넓게 퍼졌나</h2>
      <p>거래가 이례적으로 늘어난 종목의 비율과, 직전 거래일에서 달라진 종목 수입니다. 시장마다 기준일이 다를 수 있습니다.</p>
      <table>
        <thead><tr>
          <th scope="col">시장</th><th scope="col">이례적으로 거래된 종목</th>
          {changes.map(({key, label}) => <th key={key} scope="col">{label}</th>)}
          <th scope="col">평균 점수</th>
        </tr></thead>
        <tbody>{countries.map(country => {
          const summary = comparableChanges(metadata[country.countryCode]);
          return (
            <tr key={country.countryCode}>
              <th scope="row">
                <Link href={`/markets/${country.slug}`}>{country.countryName}</Link>
                <small>{country.asOf ? shortDate(country.asOf) : "자료 확인 중"}{country.dataStatus === "stale" && <span className="is-late"> 수집 지연</span>}</small>
              </th>
              <td className="overview-breadth"><div>
                {country.breadth === null ? "자료 없음" : <>
                  <b>{country.breadth.toFixed(1)}%</b>
                  <span className="overview-bar" aria-hidden="true"><i style={{width: `${100 * country.breadth / widest}%`}}/></span>
                  <small>{country.anomalousCount === null ? "" : `${country.anomalousCount.toLocaleString("ko-KR")} / `}{country.eligibleCount.toLocaleString("ko-KR")}종목</small>
                </>}
              </div></td>
              {changes.map(({key, label}) => (
                <td key={key} data-label={label}>{summary
                  ? <Link href={`/stocks?country=${country.countryCode}&occurrence=${key}`} aria-label={`${country.countryName} ${label} ${summary[key]}종목`}>{summary[key].toLocaleString("ko-KR")}</Link>
                  : <span title="직전 거래일과 비교할 자료가 부족합니다">비교 불가</span>}</td>
              ))}
              <td data-label="평균 점수">{country.movent?.toFixed(1) ?? "자료 없음"}</td>
            </tr>
          );
        })}</tbody>
      </table>
    </section>
  );
}
