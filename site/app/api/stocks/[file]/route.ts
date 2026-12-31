import {getCountryDataset,getCountryStocks} from "../../../../lib/countries";
import {explorerEntries} from "../../../../lib/explorer-model";
import {countryFromFile} from "../../../../lib/country-file";
/** The stock list without price histories, shared by the explorer and the watchlist. */
export async function GET(_request:Request,{params}:{params:Promise<{file:string}>}){
 const definition=countryFromFile((await params).file,"json");
 if(!definition)return Response.json({error:"Unknown country"},{status:404});
 const [stocks,source]=await Promise.all([getCountryStocks(definition.countryCode),getCountryDataset(definition.countryCode)]);
 if(!source)return Response.json({error:"Unavailable"},{status:503});
 return Response.json({asOf:source.asOf,revision:source.revision,rows:explorerEntries(stocks,source.tracked,source.asOf,source.markets)});
}
