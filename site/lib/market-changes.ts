import type {MarketMetadata} from "./market-store";
import type {ChangeSummary} from "./research-model";

type SummaryMetadata = Pick<MarketMetadata, "asOf" | "stocks" | "changes">;

export function verifiedChangeSummary(metadata: SummaryMetadata | undefined): ChangeSummary | null {
  const summary = metadata?.changes;
  if (!metadata || !summary || summary.asOf !== metadata.asOf || summary.total !== metadata.stocks) return null;

  const counts = [summary.new, summary.continuing, summary.ended, summary.none, summary.insufficient];
  if (counts.some(count => !Number.isSafeInteger(count) || count < 0)) return null;
  return counts.reduce((total, count) => total + count, 0) === summary.total ? summary : null;
}

/** Null means "cannot compare", which must never be shown as a count of zero. */
export function comparableChanges(metadata: SummaryMetadata | undefined): ChangeSummary | null {
  const summary = verifiedChangeSummary(metadata);
  return summary && summary.total > summary.insufficient ? summary : null;
}
