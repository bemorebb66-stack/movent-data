import {CountryRefresh} from "./CountryRefresh";
import {marketFreshness,type ExchangeSchedule} from "../lib/freshness";
export function DataRefresh(props:{asOf:string;revision:string;releaseStatus:string;country?:string;schedule?:ExchangeSchedule;lastSuccessAt?:string}){
 return <CountryRefresh {...props} initial={marketFreshness(props.asOf,props.releaseStatus,new Date(),props.schedule)}/>;
}
