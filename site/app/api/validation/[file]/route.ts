import {getCountryDataset} from "../../../../lib/countries";
import {countryFromFile} from "../../../../lib/country-file";
import {auditCountry} from "../../../../lib/validation-audit";
export async function GET(_request:Request,{params}:{params:Promise<{file:string}>}){
 const d=countryFromFile((await params).file,"json");if(!d)return Response.json({error:"Unknown country"},{status:404});
 const source=await getCountryDataset(d.countryCode);if(!source)return Response.json({error:"Unavailable"},{status:503});
 return Response.json(auditCountry(source as Parameters<typeof auditCountry>[0],d.countryCode,source.revision,new Date().toISOString()));
}
