import calendar from "../data/exchange-calendar.json";
import collection from "../data/collection-schedule.json";
const formatters=new Map<string,Intl.DateTimeFormat>();
function formatter(zone:string){let f=formatters.get(zone);if(!f){f=new Intl.DateTimeFormat("en-CA",{timeZone:zone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"});formatters.set(zone,f)}return f}

export type ExchangeSchedule={timezone:string;finalHour:number;finalMinute?:number;validFrom:string;validThrough:string;holidays:readonly string[]};
export const usSchedule:ExchangeSchedule={...calendar,timezone:"America/New_York",finalHour:17};
// Each future country supplies its own verified schedule; never reuse US holidays.
export function latestExpectedSession(now = new Date(),schedule:ExchangeSchedule=usSchedule): string | null {
  const parts = Object.fromEntries(formatter(schedule.timezone).formatToParts(now).map(part => [part.type, part.value]));
  const cursor = new Date(`${parts.year}-${parts.month}-${parts.day}T12:00:00Z`);
  if (Number(parts.hour)*60+Number(parts.minute) < schedule.finalHour*60+(schedule.finalMinute??0)) cursor.setUTCDate(cursor.getUTCDate() - 1);
  for (let i = 0; i < 10; i++) {
    const day = cursor.toISOString().slice(0, 10);
    if (day < schedule.validFrom || day > schedule.validThrough) return null;
    if (![0, 6].includes(cursor.getUTCDay()) && !schedule.holidays.includes(day)) return day;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return null;
}

export function dataFreshness(asOf: string, releaseStatus: string, now = new Date(),schedule:ExchangeSchedule=usSchedule) {
  const expectedSession = latestExpectedSession(now,schedule);
  return { expectedSession, delayed: releaseStatus !== "final" || !expectedSession || asOf < expectedSession };
}

export function previousSession(asOf:string,schedule:ExchangeSchedule):string|null{
 const cursor=new Date(`${asOf}T12:00:00Z`);
 for(let i=0;i<14;i++){cursor.setUTCDate(cursor.getUTCDate()-1);const day=cursor.toISOString().slice(0,10);if(day<schedule.validFrom||day>schedule.validThrough)return null;if(![0,6].includes(cursor.getUTCDay())&&!schedule.holidays.includes(day))return day}
 return null;
}
export type MarketFreshness={state:"fresh"|"waiting"|"delayed"|"unknown";label:string;expectedSession:string|null;dueAt:string|null;nextCollectionAt:string;graceUntil:string|null;delayed:boolean};
export function collectionSchedule(schedule:ExchangeSchedule){
 const finalHours:Record<string,number>={"America/New_York":17,"Asia/Seoul":17};
 return {...schedule,finalHour:finalHours[schedule.timezone]??schedule.finalHour,finalMinute:0};
}
export const collectionScheduleSummary = `한국 ${collection.koreaTimes.join("·")} · 미국 ${collection.usTimes.join("·")} KST 수집`;
export const collectionScheduleDetail = `매일 한국 ${collection.koreaTimes.join("·")}, 미국 ${collection.usTimes.join("·")}(한국시간)에 수집할 예정입니다. 예정 시각에서 ${collection.graceMinutes}분이 지나도 최신 거래일 자료가 반영되지 않으면 수집 지연으로 표시합니다. 실제 수집은 예정보다 늦게 시작될 수 있습니다.`;
const collectionTimeFormatter = new Intl.DateTimeFormat("ko-KR", {
 timeZone: collection.timezone, month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});
export function formatCollectionTime(value?: string | null){
 if (!value || !Number.isFinite(Date.parse(value))) return "기록 없음";
 return `${collectionTimeFormatter.format(new Date(value))} KST`;
}
// Scheduled starts are in Korea time, independent of each exchange's closing time.
// The 60 minute grace matches the collector's maximum workflow duration.
export function marketFreshness(asOf:string,releaseStatus:string,now=new Date(),schedule:ExchangeSchedule=usSchedule):MarketFreshness{
 schedule=collectionSchedule(schedule);
 const expectedSession=latestExpectedSession(now,schedule),slots:Date[]=[];
 const koreaDate=new Date(now.getTime()+9*3600000).toISOString().slice(0,10);
 const minutes=(schedule.timezone==="America/New_York"?collection.usTimes:collection.koreaTimes).map(t=>{const [h,m]=t.split(":").map(Number);return h*60+m});
 for(let offset=0;offset<=2;offset++){const day=new Date(`${koreaDate}T00:00:00+09:00`);day.setUTCDate(day.getUTCDate()+offset);for(const m of minutes)slots.push(new Date(day.getTime()+m*60000))}
 const nextCollectionAt=slots.find(slot=>slot.getTime()>now.getTime())!.toISOString();
 let due:Date|undefined;
 if(expectedSession&&!(releaseStatus==="final"&&asOf>=expectedSession)){
  // Only inspect starts around the required exchange date, not every intervening holiday.
  for(let offset=-1;offset<=2&&!due;offset++){
   const day=new Date(`${expectedSession}T00:00:00+09:00`);day.setUTCDate(day.getUTCDate()+offset);
   // The primary slot and its retries can span a local closing auction.
   for(const m of minutes){const slot=new Date(day.getTime()+m*60000);const end=new Date(slot.getTime()+Math.max(...collection.retryMinutes)*60000);if(latestExpectedSession(end,schedule)===expectedSession){due=slot;break}}
  }
 }
 const dueAt=due?.toISOString()??null,graceMs=collection.graceMinutes*60000,graceUntil=due?new Date(due.getTime()+graceMs).toISOString():null;
 const state=!expectedSession?"unknown":releaseStatus==="final"&&asOf>=expectedSession?"fresh":!due||now.getTime()<=due.getTime()+graceMs?"waiting":"delayed";
 const label=state==="fresh"?"최신 거래일 반영":state==="waiting"?(due&&now>=due?"수집 확인 중":"다음 수집 대기"):state==="delayed"?"수집 지연":"거래일 확인 필요";
 return {state,label,expectedSession,dueAt,nextCollectionAt,graceUntil,delayed:state==="delayed"};
}
