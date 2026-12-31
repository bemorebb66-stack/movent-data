import {getTrackedStock} from "./data";
import type {ResearchStock} from "./research";
import {researchThemes,type ThemeView} from "./themes";
export function getThemeViews(stocks:ResearchStock[]):ThemeView[]{
 const byTicker=new Map(stocks.map(s=>[s.ticker,s]));
 return researchThemes.map(theme=>({...theme,members:theme.members.map(member=>{
   const tracked=getTrackedStock(member.ticker);
   return {...member,stock:byTicker.get(member.ticker)??null,hasRoute:Boolean(tracked),reason:tracked?.reason??"현재 제공 종목군에 없습니다."};
 })}));
}
