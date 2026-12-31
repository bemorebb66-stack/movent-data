import type {ReactNode} from "react";
import {countryDefinitions,type CountryCode} from "../lib/country-model";
/**
 * Pages are built once, before anyone asks for ?country=. Each market is
 * rendered, and the script in app/layout.tsx picks one before the first paint.
 */
export function CountryViews({initial="KR",children}:{initial?:CountryCode;children:(code:CountryCode)=>ReactNode}){
 return countryDefinitions.map(({countryCode})=><div key={countryCode} data-country-view={countryCode} data-initial={countryCode===initial||undefined}>{children(countryCode)}</div>);
}
