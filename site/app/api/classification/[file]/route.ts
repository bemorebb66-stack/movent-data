import {getCountryDataset} from "../../../../lib/countries";
import {countryFromFile} from "../../../../lib/country-file";
import {classificationRows} from "../../../../lib/classification-report";
import {taxonomyVersion,taxonomyDate} from "../../../../lib/classification";
export async function GET(_request:Request,{params}:{params:Promise<{file:string}>}){
 const definition=countryFromFile((await params).file,"csv");if(!definition)return Response.json({error:"Unknown country"},{status:404});const source=await getCountryDataset(definition.countryCode);if(!source)return Response.json({error:"Unavailable"},{status:503});
 const cell=(v:unknown)=>`"${String(v??"").replaceAll('"','""')}"`;
 const rows=[["country","version","effectiveDate","asOf","sectorCode","sector","industryCode","standardIndustry","sourceIndustry","sourceSector","basis","reviewRequired","included","tracked"],...classificationRows(source).map(r=>[definition.countryCode,taxonomyVersion,taxonomyDate,source.asOf,r.sectorId,r.sector,r.industryId,r.industry,r.sourceIndustry,r.sourceSector,r.basis,r.review,r.included,r.tracked])];
 return new Response("\uFEFF"+rows.map(r=>r.map(cell).join(",")).join("\r\n"),{headers:{"Content-Type":"text/csv; charset=utf-8"}});
}
