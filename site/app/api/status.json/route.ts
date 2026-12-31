import {getMarketMetadata} from "../../../lib/market-store";
import {countryDefinitions} from "../../../lib/country-model";
export async function GET(){
 const metadata=await getMarketMetadata();
 const countries=Object.fromEntries(countryDefinitions.flatMap(({countryCode})=>{const m=metadata[countryCode];return m?[[countryCode,{asOf:m.asOf,revision:m.revision,lastSuccessAt:m.lastSuccessAt??null}]]:[]}));
 return Response.json({countries});
}
