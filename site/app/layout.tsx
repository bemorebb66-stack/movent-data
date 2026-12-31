import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";
import {countryDefinitions} from "../lib/country-model";
import "./globals.css";
import "./research.css";
import "./countries.css";
import "./explorer.css";
import "./crypto.css";
import "./market-home.css";
// Runs before the first paint so ?country= shows the right market without a flash.
const pickCountry=`(()=>{const c=new URLSearchParams(location.search).get("country");if(${JSON.stringify(countryDefinitions.map(d=>d.countryCode))}.includes(c))document.documentElement.dataset.country=c})()`;
const mono=Geist_Mono({variable:"--font-mono",subsets:["latin"]});
export const metadata:Metadata={metadataBase:new URL("https://movent.kr"),icons:{icon:"/favicon.svg"},title:{default:"MOVENT — 시장의 이례적 거래 활동",template:"%s | MOVENT"},description:"국가·시장·업종·종목의 평소와 다른 거래 활동을 MOVENT 점수와 참여율, 반복으로 확인하세요.",alternates:{canonical:"/"},openGraph:{title:"MOVENT — 시장의 이례적 거래 활동",description:"각 시장과 종목이 자기 평소보다 얼마나 이례적인 거래 활동을 보이는지 확인하세요.",images:["/og.png"],type:"website"},twitter:{card:"summary_large_image",title:"MOVENT — 시장의 이례적 거래 활동",description:"각 시장과 종목이 자기 평소보다 얼마나 이례적인 거래 활동을 보이는지 확인하세요.",images:["/og.png"]}};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="ko" suppressHydrationWarning><head><script dangerouslySetInnerHTML={{__html:pickCountry}}/></head><body className={mono.variable}>{children}</body></html>}
