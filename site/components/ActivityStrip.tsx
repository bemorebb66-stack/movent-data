import {activityBars} from "../lib/home-preview";
import type {HistoryPoint} from "../lib/data";

const day = (date: string) => date.slice(5).replace(/^0/, "").replace(/-0?/, "/");

export function ActivityStrip({history}: {history: HistoryPoint[]}) {
  const bars = activityBars(history), latest = bars.at(-1);
  if (!latest) return null;
  return (
    <span className="activity-strip" role="img"
      aria-label={`최근 ${bars.length}거래일 MOVENT 점수. 기준일 ${latest.movent.toFixed(1)}점, 평소 수준은 50점`}>
      {bars.map(({date, movent, height, above}) => (
        <span key={date} className={above ? "above" : "below"} title={`${day(date)} · ${movent.toFixed(1)}점`}>
          <i style={{height: `${Math.max(4, height) / 2}%`}}/>
        </span>
      ))}
    </span>
  );
}
