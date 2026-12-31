import {getCountry} from "../../../lib/countries";
import {CountryPage} from "../../../components/CountryPage";
import {getLiveIndex,IndexDetailPage} from "../../../components/IndexDetailPage";
import type {Metadata} from "next";
import {notFound} from "next/navigation";
import {countryDefinitions} from "../../../lib/country-model";

export async function generateMetadata({params}:{params:Promise<{slug:string}>}):Promise<Metadata>{
  const {slug}=await params,c=countryDefinitions.find(c=>c.slug===slug); if(c)return {title:`${c.countryName} MOVENT`,description:`${c.countryName}의 거래 활동 점수·참여율·커버리지`,alternates:{canonical:`/markets/${c.slug}`}};
  const live=await getLiveIndex(slug);if(live)return {title:`${live.quote.name} · ${live.definition.countryName} 시장`,description:`${live.quote.name} 지수 종가와 ${live.definition.countryName} 종목 활동`,alternates:{canonical:`/markets/${slug}`}};
  return {title:"시장 데이터 없음"};
}

export default async function MarketPage({params}:{params:Promise<{slug:string}>}){
  const {slug}=await params;
  const country=await getCountry(slug);if(country)return <CountryPage country={country}/>;
  const live=await getLiveIndex(slug);if(live)return <IndexDetailPage index={live}/>;
  notFound();
}
