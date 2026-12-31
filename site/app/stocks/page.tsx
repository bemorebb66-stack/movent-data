import type {Metadata} from "next";
import {Header} from "../../components/Header";
import {Footer} from "../../components/UI";
import {CountryViews} from "../../components/CountryViews";
import {StockList} from "../../components/StockList";
import {getCountryDataset} from "../../lib/countries";
import {countryDefinitions,type CountryCode} from "../../lib/country-model";
import {DataRefresh} from "../../components/DataRefresh";
export const metadata:Metadata={title:"종목 탐색",description:"국가·시장·표준 업종·거래 규모·발생 상태로 조사할 종목을 좁혀보세요.",alternates:{canonical:"/stocks"}};
export default function StocksHub(){
 return <>
  <main className="page research-page explorer-page" id="main-content">
   <Header/>
   <CountryViews initial="US">{code=><CountryStocks code={code}/>}</CountryViews>
  </main>
  <Footer/>
 </>;
}
async function CountryStocks({code}:{code:CountryCode}){
 const definition=countryDefinitions.find(c=>c.countryCode===code)!,source=await getCountryDataset(code);
 return <>
  <StockList
   country={code}
   countryName={definition.countryName}
   countryChoices={countryDefinitions.map(({countryCode,countryName})=>({countryCode,countryName}))}
   currency={definition.currency}
   markets={source?.markets.map(({slug,name})=>({slug,name}))??[]}
   refreshStatus={source&&<DataRefresh asOf={source.asOf} revision={source.revision} releaseStatus={source.releaseStatus} country={code} schedule={source.schedule} lastSuccessAt={source.lastSuccessAt}/>}
   pageHeading
  />
  <p className="country-disclaimer">{source?.coverageNote} <a href={`/classification?country=${code}`}>분류 대응표와 검수 기준 →</a></p>
 </>;
}
