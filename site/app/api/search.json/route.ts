import {getGlobalSearchIndex} from "../../../lib/countries";
export async function GET(){
 const stocks=(await getGlobalSearchIndex()).map(({ticker,company,companyEn,phase,available})=>({ticker,company,companyEn,phase,available}));
 return Response.json({stocks});
}
