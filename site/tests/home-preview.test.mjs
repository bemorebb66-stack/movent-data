import assert from "node:assert/strict";
import test from "node:test";
import {loadTS} from "./helpers/load-ts.mjs";

const root = new URL("..", import.meta.url).pathname;
const {activityBars, liquidityFloor, previewCountry} = loadTS(root + "/lib/home-preview.ts");
const {countryDefinitions} = loadTS(root + "/lib/country-model.ts");
const {exploreRows, filterQuery, parseFilters} = loadTS(root + "/lib/explorer-model.ts");

test("the home page opens on a market with current data unless one was chosen", () => {
  const countries = [["KR", "stale"], ["US", "ready"]].map(([countryCode, dataStatus]) => ({countryCode, dataStatus}));
  assert.equal(previewCountry(countries, undefined).countryCode, "US");
  assert.equal(previewCountry(countries, "KR").countryCode, "KR");
  assert.equal(previewCountry(countries, "XX").countryCode, "US");
  assert.equal(previewCountry(countries.map(c => ({...c, dataStatus: "stale"})), undefined).countryCode, "KR");
});

test("bars grow from the usual level, keep the latest 20 days and skip missing scores", () => {
  const history = Array.from({length: 25}, (_, i) => ({date: `2026-01-${String(i + 1).padStart(2, "0")}`, movent: 50}));
  history[22].movent = 0; history[23].movent = NaN; history[24].movent = 100;
  const bars = activityBars(history);
  assert.equal(bars.length, 20);
  assert.deepEqual(bars.at(-1), {date: "2026-01-25", movent: 100, height: 100, above: true});
  assert.deepEqual(bars.at(-2), {date: "2026-01-23", movent: 0, height: 100, above: false});
  assert.equal(bars.at(-3).height, 0);
});

test("every market has a turnover floor that survives the link to the full list", () => {
  for (const {countryCode} of countryDefinitions) {
    const {value} = liquidityFloor[countryCode];
    const filters = parseFilters(new URLSearchParams({minRatio: "1.5", minBaseline: String(value)}));
    assert.deepEqual(parseFilters(new URLSearchParams(filterQuery(filters, countryCode))), filters);
    const stock = (ticker, medianTurnover20) => ({ticker, company: ticker, companyEn: ticker, available: true, ratio20: 9, quality: "observed", medianTurnover20});
    const shown = exploreRows([stock("thin", value - 1), stock("liquid", value), stock("unknown", null)], filters);
    assert.deepEqual(shown.map(row => row.ticker), ["liquid"]);
  }
});
