import domainsJson from "../data/logo-domains.json";
import assetsJson from "../data/logo-assets.json";
const domains=domainsJson as Record<string,string>;
const assets=assetsJson as Record<string,{src:string;domain:string|null}>;
export function stockLogoUrl(ticker:string){
  const value=ticker.trim().toUpperCase();
  const symbol=/\.(KS|KQ|T|SS|SZ|HK|TW)$/.test(value)?value:value.replaceAll(".","-");
  return `https://financialmodelingprep.com/image-stock/${encodeURIComponent(symbol)}.png`;
}
export function stockLogoCandidates(ticker:string){
 const symbol=ticker.trim().toUpperCase(),domain=domains[symbol];
 const foreign=/\.(KS|KQ|T|SS|SZ|HK|TW)$/.test(symbol);
 return [...new Set([assets[symbol]?.src,foreign?null:stockLogoUrl(symbol),domain?`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=128`:null].filter(Boolean))] as string[];
}
export function stockMonogram(ticker:string,company:string){
 const name=company.trim();
 if(/[가-힣一-龯ぁ-ゟ゠-ヿ]/u.test(name))return [...name].slice(0,2).join("");
 const letters=ticker.replace(/[^A-Za-z]/g,"");
 return (letters.length>2?letters.slice(0,2):name.replace(/[^A-Za-z]/g,"").slice(0,2)||ticker.slice(0,2)).toUpperCase();
}
