import Link from "../components/AppLink";
import {Header} from "../components/Header";
import {Footer} from "../components/UI";
import {CountryViews} from "../components/CountryViews";
import {MarketMovers} from "../components/MarketMovers";
import {MarketOverview} from "../components/MarketOverview";
import {getCountries} from "../lib/countries";
import {previewCountry} from "../lib/home-preview";

export default async function Home() {
  const countries = await getCountries();

  return <><div className="shell"><Header/><main id="main-content" className="market-home">
    <CountryViews initial={previewCountry(countries).countryCode}>{code => <MarketMovers code={code}/>}</CountryViews>
    <MarketOverview/>
    <section className="score-guide" aria-labelledby="score-guide-title">
      <h2 id="score-guide-title">MOVENT 점수 읽는 법</h2>
      <p>종목마다 직전 60거래일의 중간 수준을 50점으로 두고, 그날 거래대금이 얼마나 벗어났는지 0~100점으로 나타냅니다. 점수가 높으면 거래가 평소보다 늘었다는 뜻이며, 가격이 오른다는 뜻은 아닙니다.</p>
      <nav aria-label="더 알아보기">
        <Link href="/methodology">계산 방법과 한계</Link>
        <Link href="/validation">검증 결과</Link>
        <Link href="/crypto">비트코인·이더리움 활동</Link>
      </nav>
    </section>
  </main></div><Footer/></>;
}
