import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
const payload=JSON.parse(await readFile(new URL('../data/movent.json',import.meta.url),'utf8'));
const universe=JSON.parse(await readFile(new URL('../data/universe.json',import.meta.url),'utf8'));
test('v1 publishes causal scores with separate observed recurrence',()=>{
 assert.equal(payload.methodVersion,'v1.0');assert.equal(payload.model.window,60);
 assert.equal(payload.asOf,payload.sessionCalendar.at(-1));
 for(const s of payload.stocks){assert.equal(s.date,payload.asOf);assert.equal(s.movent,s.activity);assert.ok(s.days5<=s.observedDays5&&s.observedDays5<=5);assert.equal(s.history.at(-1).estimated,false);assert.equal(s.history.at(-1).movent,s.movent);}
});
test('every published stock can be searched and all group routes exist',()=>{
 const tracked=new Map(universe.stocks.map(s=>[s.ticker,s]));const industries=new Set(payload.industries.map(x=>x.slug));const sectors=new Set(payload.sectors.map(x=>x.slug));
 for(const s of payload.stocks){assert.equal(tracked.get(s.ticker)?.status,'eligible');if(s.sectorRoute)assert.ok(sectors.has(s.sectorSlug));if(s.industryAvailable)assert.ok(industries.has(s.industrySlug));}
 assert.equal(universe.asOf,payload.asOf);assert.equal(universe.tracked,universe.stocks.length);
});
test('market aggregation uses its own members and actual participation',()=>{
 const stocks=new Map(payload.stocks.map(s=>[s.ticker,s]));assert.equal(payload.markets.length,4);
 for(const m of payload.markets){const members=m.constituents.map(t=>stocks.get(t));assert.ok(members.every(Boolean));assert.equal(m.total,members.length);assert.ok(m.sourceTotal>=m.total);assert.equal(m.count,members.filter(s=>s.anomalous).length);assert.ok(Math.abs(m.breadth-100*m.count/m.total)<=.051);assert.equal(m.sectors.reduce((n,s)=>n+s.total,0),m.total);}
});
test('data quality and frozen research provenance remain explicit',async()=>{
 assert.ok(payload.stocks.some(s=>s.baselineEstimated>0));assert.ok(payload.stocks.every(s=>['observed','estimated_baseline','sensitive'].includes(s.quality)));
 const r=JSON.parse(await readFile(new URL('../data/validation.json',import.meta.url),'utf8'));assert.ok(r.development.to<r.holdout.from);assert.equal(r.embargoSessions,3);assert.ok(r.holdout.days>0);assert.ok(r.limitations.length>=5);
});
