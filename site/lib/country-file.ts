import {countryDefinitions} from "./country-model";
/** "KR.json" -> Korea; undefined for anything the site does not cover. */
export function countryFromFile(file:string,extension:string){
 return countryDefinitions.find(d=>`${d.countryCode}.${extension}`===file);
}
