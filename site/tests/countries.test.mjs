import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const source=readFileSync(new URL('../lib/country-model.ts',import.meta.url),'utf8');
const model=await import(`data:text/javascript;base64,${Buffer.from(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText).toString('base64')}`);
const data=JSON.parse(readFileSync(new URL('../data/movent.json',import.meta.url)));
const universe=JSON.parse(readFileSync(new URL('../data/universe.json',import.meta.url)));
const row=(movent,anomalous,change1d=1,change5d=2)=>({movent,anomalous,change1d,change5d,history:[]});
test('country score is equal weighted; breadth is a separate anomalous count',()=>{const x=model.aggregate([row(90,true),row(50,false),row(40,false)],5);assert.equal(x.movent,60);assert.equal(x.breadth,33.3);assert.equal(x.eligibleCount,3);assert.equal(x.sourceCount,5);assert.equal(x.coverage,60)});
test('missing countries have null scores, changes and participation, not zero scores',()=>{const x=model.aggregate([],0);for(const key of ['movent','change1d','change5d','breadth','coverage'])assert.equal(x[key],null);assert.deepEqual(model.countryDefinitions.map(c=>c.slug),['kr','us']);assert.equal(new Set(model.countryDefinitions.map(c=>c.timezone)).size,2)});
test('incomplete comparison cohort never becomes a made-up country change',()=>{assert.equal(model.aggregate([row(50,false),row(60,true,null)],2).change1d,null);assert.equal(model.aggregate([row(50,false),row(60,true,1,null)],2).change5d,null)});
test('actual US source scores and participation reconcile independently',()=>{const x=model.aggregate(data.stocks,universe.stocks.length);assert.equal(x.movent,model.round(data.stocks.reduce((a,s)=>a+s.movent,0)/data.stocks.length));assert.equal(x.breadth,model.round(100*data.stocks.filter(s=>s.anomalous).length/data.stocks.length));assert.equal(x.eligibleCount,data.stocks.length);assert.ok(x.sourceCount>=x.eligibleCount)});
test('index aggregation uses only known constituents and original source total',()=>{for(const market of data.markets){const rows=data.stocks.filter(s=>market.constituents.includes(s.ticker));const x=model.aggregate(rows,market.sourceTotal);assert.equal(x.eligibleCount,market.total);assert.ok(Math.abs(x.movent-market.movent)<0.11,market.slug)}});
test('history preserves date coverage and estimated observations',()=>{const a=row(50,false),b=row(90,true);a.history=[{date:'2026-09-10',movent:50,estimated:true},{date:'2026-09-11',movent:40}];b.history=[{date:'2026-09-11',movent:80}];assert.deepEqual(model.aggregateHistory([a,b]),[{date:'2026-09-10',movent:50,eligibleCount:1,estimatedCount:1},{date:'2026-09-11',movent:60,eligibleCount:2,estimatedCount:0}])});
test('qualified identifiers distinguish venues and countries without inventing metadata',()=>{assert.equal(model.instrumentMetadata('NVDA','US','USD').instrumentId,'US:UNKNOWN:NVDA');assert.equal(model.instrumentMetadata('NVDA','US','USD',{exchangeCode:'XNAS'}).instrumentId,'US:XNAS:NVDA');assert.equal(model.instrumentMetadata('005930','KR','KRW',{exchangeCode:'XKRX'}).instrumentId,'KR:XKRX:005930');assert.equal(model.instrumentMetadata('NVDA','US','USD').marketCap,null);assert.equal(model.instrumentMetadata('NVDA','US','USD').marketCapBucket,'unknown')});

