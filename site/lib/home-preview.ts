import type {CountryCode} from "./country-model";
import type {HistoryPoint} from "./data";

// Ranking by ratio alone surfaces stocks that barely trade: a tiny usual turnover makes
// any single order look like a surge. Each market therefore needs a usual daily turnover.
export const liquidityFloor: Record<CountryCode, {value: number; label: string}> = {
  KR: {value: 1e9, label: "10억 원"},
  US: {value: 5e6, label: "500만 달러"},
};

/** An explicit choice wins; otherwise open on the first market whose data is current. */
export function previewCountry<T extends {countryCode: string; dataStatus: string}>(countries: T[], requested?: unknown): T {
  return countries.find(country => country.countryCode === requested)
    ?? countries.find(country => country.dataStatus === "ready")
    ?? countries[0];
}

export type ActivityBar = {date: string; movent: number; height: number; above: boolean};

/** A score of 50 is the stock's own usual level, so bars grow up or down from that line. */
export function activityBars(history: Pick<HistoryPoint, "date" | "movent">[], days = 20): ActivityBar[] {
  return history.filter(point => Number.isFinite(point.movent)).slice(-days).map(({date, movent}) => ({
    date, movent, above: movent >= 50, height: Math.min(100, Math.abs(movent - 50) * 2),
  }));
}
