import Link from "./AppLink";
import {ActivityStrip} from "./ActivityStrip";
import {getCountryDataset, getCountryStocks} from "../lib/countries";
import {countryDefinitions, type CountryCode} from "../lib/country-model";
import {compactMoney} from "../lib/classification";
import {explorerEntries, exploreRows, filterQuery, parseFilters, type ExplorerStock} from "../lib/explorer-model";
import {marketFreshness} from "../lib/freshness";
import {liquidityFloor} from "../lib/home-preview";

const shownRows = 5;
const longDate = (date: string) => `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일`;

export async function MarketMovers({code}: {code: CountryCode}) {
  const market = countryDefinitions.find(country => country.countryCode === code)!;
  const floor = liquidityFloor[code];
  const filters = parseFilters(new URLSearchParams({minRatio: "1.5", minBaseline: String(floor.value)}));
  const [source, stocks] = await Promise.all([getCountryDataset(code), getCountryStocks(code)]);
  const rows = source
    ? exploreRows(explorerEntries(stocks, [], source.asOf, source.markets), filters).filter((row): row is ExplorerStock => row.available)
    : [];
  const histories = new Map(stocks.map(stock => [stock.ticker, stock.history]));
  const freshness = source && marketFreshness(source.asOf, source.releaseStatus, new Date(), source.schedule);

  return (
    <section className="movers" aria-labelledby={`movers-title-${code}`}>
      <div className="movers-head">
        <h1 id={`movers-title-${code}`}>평소보다 거래가 몰린 종목</h1>
        <p>다른 종목이 아니라 그 종목의 평소 거래대금과 비교합니다.</p>
      </div>
      <nav className="movers-tabs" aria-label="시장 선택">
        {countryDefinitions.map(({countryCode, countryName}) => (
          <a key={countryCode} href={`?country=${countryCode}`} aria-current={countryCode === code ? "page" : undefined}>{countryName}</a>
        ))}
      </nav>
      <p className="movers-date">
        {source ? <><b>{longDate(source.asOf)} 장 마감 기준</b>{freshness?.delayed && freshness.expectedSession
          ? <span className="is-late">{longDate(freshness.expectedSession)} 자료는 아직 들어오지 않았습니다.</span>
          : null}</> : "이 시장의 자료를 불러오지 못했습니다. 잠시 뒤 다시 열어 주세요."}
      </p>
      {rows.length > 0 && <>
        <div className="movers-legend" aria-hidden="true">
          <span>종목</span><span>최근 20거래일 MOVENT 점수 <small>가운데 선(50점)이 평소</small></span><span>직전 20거래일 대비 거래대금</span>
        </div>
        <ol className="movers-list">
          {rows.slice(0, shownRows).map(stock => (
            <li key={stock.ticker}>
              <Link href={`/stocks/${encodeURIComponent(stock.ticker)}`}>
                <span className="mover-name"><b>{stock.company}</b><small>{stock.ticker}, {stock.industry}</small></span>
                <ActivityStrip history={histories.get(stock.ticker) ?? []}/>
                <span className="mover-ratio">
                  <strong>{stock.ratio20.toFixed(1)}배</strong>
                  <small>{stock.medianTurnover20Basis === "ratio-derived" ? "약 " : ""}{compactMoney(stock.medianTurnover20, market.currency)}에서 {compactMoney(stock.dollarVolume, market.currency)}</small>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </>}
      {source && rows.length === 0 && <p className="movers-empty">이날은 기준을 넘은 종목이 없습니다. 다른 시장을 선택해 보세요.</p>}
      {source && <div className="movers-foot">
        <p>직전 20거래일 중앙값의 1.5배 이상이면서, 평소 하루 {floor.label} 이상 거래되는 종목입니다. 거래대금은 종가×거래량으로 구한 근사치입니다.</p>
        {rows.length > 0 && <Link className="movers-all" href={`/stocks?${filterQuery(filters, code)}`}>{rows.length.toLocaleString("ko-KR")}종목 모두 보기</Link>}
      </div>}
    </section>
  );
}
