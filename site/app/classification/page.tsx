import {Header} from "../../components/Header";
import {Footer} from "../../components/UI";
import {ClassificationTable} from "../../components/ClassificationTable";
import {getCountryDataset} from "../../lib/countries";
import {countryDefinitions,type CountryCode} from "../../lib/country-model";
import {CountryViews} from "../../components/CountryViews";
import {classificationRows} from "../../lib/classification-report";
import taxonomy from "../../data/industry-taxonomy.json";
export const metadata={title:"표준 분류 대응표"};
export default function Classification(){
 return <><main className="page research-page" id="main-content"><Header/><section className="research-page-heading"><p className="eyebrow">비교 기준 공개</p><h1>원본 업종을 보존하고,<br/>같은 기준으로 비교합니다.</h1><p>{taxonomy.notice}</p></section><CountryViews initial={countryDefinitions[0].countryCode}>{code=><CountryClassification code={code}/>}</CountryViews></main><Footer/></>;
}
async function CountryClassification({code}:{code:CountryCode}){
 const d=countryDefinitions.find(d=>d.countryCode===code)!,source=await getCountryDataset(code);
 return <><nav className="research-tabs">{countryDefinitions.map(c=><a key={c.countryCode} href={`/classification?country=${c.countryCode}`} aria-current={d.countryCode===c.countryCode?"page":undefined}>{c.countryName}</a>)}</nav><section className="panel"><h2>{d.countryName} · 섹터 → 표준 업종 → 원본 업종</h2><p>분류 적용일 {taxonomy.effectiveDate} · 자료 기준 {source?.asOf}</p><p>동종군은 국가와 표준 업종 코드로 구성합니다. 본인 외 유효 기업이 5개 미만이면 분류된 섹터로 대체합니다. 업종·섹터 미분류 전체를 하나의 동종군으로 합치지 않습니다. 민감한 추정값이 포함된 기업은 비교 대상에서 제외합니다.</p><p>분류 변경 전후 비교 대상 수는 각 종목 상세에서 같은 수집 자료를 기준으로 확인할 수 있습니다. 업종 참여율의 과거 변화는 분류 기준이 같은 이력이 쌓이기 전까지 제공하지 않습니다.</p>{source&&<ClassificationTable data={JSON.stringify(classificationRows(source))} country={d.countryCode}/>}</section></>;
}
