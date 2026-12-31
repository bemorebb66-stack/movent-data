import type {MetadataRoute} from "next";
import {countryDefinitions} from "../lib/country-model";
import {getGlobalSearchIndex} from "../lib/countries";
import {getMarketMetadata} from "../lib/market-store";
const base="https://movent.kr";
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
 const [metadata,stocks]=await Promise.all([getMarketMetadata(),getGlobalSearchIndex()]);
 const newest=countryDefinitions.map(d=>metadata[d.countryCode]?.asOf??"").sort().at(-1);
 return [
  {url:base,lastModified:newest},
  ...["markets","stocks","sectors","industries","news","crypto","methodology","validation"].map(page=>({url:`${base}/${page}`,lastModified:newest})),
  ...countryDefinitions.flatMap(d=>{const m=metadata[d.countryCode];return m?[d.slug,...m.indices.map(q=>q.slug)].map(slug=>({url:`${base}/markets/${slug}`,lastModified:m.asOf})):[]}),
  ...stocks.filter(s=>s.available).map(s=>({url:`${base}/stocks/${encodeURIComponent(s.ticker)}`,lastModified:metadata[s.countryCode as keyof typeof metadata]?.asOf})),
 ];
}
