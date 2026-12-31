import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {loadTS} from "./helpers/load-ts.mjs";
import {countryFixture} from "./helpers/country-fixture.mjs";

const root = new URL("..", import.meta.url).pathname;
const {comparableChanges} = loadTS(root + "/lib/market-changes.ts");
const {parseFilters, exploreRows, explorerEntries} = loadTS(root + "/lib/explorer-model.ts");

function market(date, counts) {
  const changes = {new: 0, continuing: 0, ended: 0, none: 0, insufficient: 0, ...counts};
  const total = Object.values(changes).reduce((sum, count) => sum + count, 0);
  return {asOf: date, stocks: total, changes: {...changes, asOf: date, total}};
}

test("a true zero stays a zero and a missing comparison is never shown as one", () => {
  assert.equal(comparableChanges(market("2026-11-06", {new: 83, continuing: 2, none: 10})).ended, 0);
  assert.equal(comparableChanges(market("2026-11-06", {insufficient: 12})), null);
  assert.equal(comparableChanges({asOf: "2026-11-06", stocks: 20}), null);
  assert.equal(comparableChanges(undefined), null);
});

test("a summary for another date is not shown for the current date", () => {
  assert.equal(comparableChanges({...market("2026-11-05", {new: 83, none: 10}), asOf: "2026-11-06"}), null);
});

test("the published Korea counts agree with the linked occurrence filters", () => {
  const {countries} = JSON.parse(readFileSync(root + "/data/market-manifest.json", "utf8"));
  const {data} = countryFixture("KR");
  const rows = explorerEntries(data.stocks, data.tracked, data.asOf, data.markets);
  const summary = comparableChanges(countries.KR);
  for (const occurrence of ["new", "continuing", "ended", "insufficient"]) {
    const query = new URLSearchParams({country: "KR", occurrence});
    if (occurrence === "insufficient") query.set("sensitive", "1");
    assert.equal(exploreRows(rows, parseFilters(query)).length, summary[occurrence]);
  }
});
