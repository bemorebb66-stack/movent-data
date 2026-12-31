import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';

const json=name=>JSON.parse(readFileSync(new URL(`../data/${name}`,import.meta.url),'utf8'));
const payload=json('movent.json'),universe=json('universe.json'),feed=json('global-fallback.json');
function compile(file,imports={}){
 const source=readFileSync(new URL(`../${file}`,import.meta.url),'utf8');
 const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 const module={exports:{}};
 new Function('require','module','exports',js)(name=>{if(!(name in imports))throw new Error(`Unmocked import: ${name}`);return imports[name]},module,module.exports);
 return module.exports;
}
const model=compile('lib/country-model.ts');
const localize={koreanCompanyName:(_ticker,name)=>name,koreanSectorName:name=>name};
const data=compile('lib/data.ts',{'../data/movent.json':payload,'../data/universe.json':universe,'./localize':localize,'./country-model':model,'./freshness':{dataFreshness:()=>({})}});
const manifest=JSON.parse(readFileSync(new URL('../data/market-manifest.json',import.meta.url),'utf8'));
function countries(getFeed,overrides={}){
 const snapshots=new WeakMap(),manifests=new WeakMap();
 const marketStore={
  async loadCountrySnapshot(code){const f=await getFeed();let values=snapshots.get(f);if(!values){values=new Map();snapshots.set(f,values)}if(!values.has(code)){const c=f.countries[code];values.set(code,c?{...c,revision:f.generatedAt}:undefined)}return values.get(code)},
  async loadMarketManifest(){const f=await getFeed();if(!manifests.has(f))manifests.set(f,{...manifest,generatedAt:f.generatedAt});return manifests.get(f)}
 };
 return compile('lib/countries.ts',{'./country-model':{...model,...overrides},'./freshness':{marketFreshness:()=>({delayed:false})},'./market-store':marketStore,'./localize':localize,react:{cache:fn=>fn}});
}
test('cached search preserves every percentile, including tied scores',()=>{
 const search=data.getSearchIndex(),byTicker=new Map(payload.stocks.map(s=>[s.ticker,s]));
 assert.strictEqual(data.getSearchIndex(),search);
 assert.equal(search.length,universe.stocks.length);
 for(const row of search){
  const stock=byTicker.get(row.ticker);
  const expected=stock?Math.min(99,Math.max(1,Math.round(100*payload.stocks.filter(s=>s.movent<=stock.movent).length/payload.stocks.length))):null;
  assert.equal(row.percentile,expected,row.ticker);
 }
});
test('opening Korea does not read the US dataset or aggregate any country history',async()=>{
 const isolated={...feed,countries:{KR:feed.countries.KR}};
 Object.defineProperty(isolated.countries,'US',{get(){throw new Error('Unrelated US data was loaded')}});
 const api=countries(async()=>isolated,{aggregateHistory(){throw new Error('History was calculated for an overview')}});
 const korea=await api.getCountry('kr');
 assert.equal(korea.eligibleCount,feed.countries.KR.stocks.length);
 assert.equal(korea.movent,model.aggregate(feed.countries.KR.stocks,feed.countries.KR.tracked.length).movent);
 assert.equal(await api.getCountry('kr-kospi'),undefined);
});
test('details and search reuse one snapshot, then invalidate for the next revision',async()=>{
 let active=feed,historyCalls=0;
 const api=countries(async()=>active,{aggregateHistory(rows){historyCalls++;return model.aggregateHistory(rows)}});
 await api.getCountries();assert.equal(historyCalls,0);
 const first=await api.getCountryDetail('KR');
 assert.strictEqual(await api.getCountryDetail('KR'),first);assert.equal(historyCalls,1);
 const search=await api.getGlobalSearchIndex();assert.strictEqual(await api.getGlobalSearchIndex(),search);
 active={...feed,generatedAt:'2026-10-28T04:00:00Z'};
 const next=await api.getCountryDetail('KR');
 assert.notStrictEqual(next,first);assert.equal(historyCalls,2);assert.equal(next.revision,active.generatedAt);
 assert.notStrictEqual(await api.getGlobalSearchIndex(),search);
});
test('verified board members remain filterable when a stock has an empty membership list',async()=>{
 const api=countries(async()=>feed),detail=await api.getCountryDetail('KR');
 for(const group of feed.countries.KR.markets){
  const expected=feed.countries.KR.stocks.filter(s=>group.constituents.includes(s.ticker)).length;
  assert.equal(detail.markets.find(m=>m.slug===group.slug)?.eligibleCount,expected);
 }
});
function loader(tasks){
 return compile('lib/live-country-data.ts',{'../data/global-fallback.json?raw':JSON.stringify(feed),react:{cache:fn=>fn},'vinext/shims/request-context':{getRequestExecutionContext:()=>({waitUntil:p=>tasks.push(p)})}});
}
test('cold requests return verified data while a single background refresh is still pending',async()=>{
 const original=globalThis.fetch,tasks=[];let resolve,calls=0;
 globalThis.fetch=()=>{calls++;return new Promise(r=>{resolve=r})};
 try{
  const api=loader(tasks),first=await api.loadGlobalFeed(),second=await api.loadGlobalFeed();
  assert.equal(first.generatedAt,feed.generatedAt);assert.strictEqual(first,second);assert.equal(calls,1);assert.equal(tasks.length,1);
  assert.equal(api.getFeedHealth().refreshing,true);
  const newer={...feed,generatedAt:new Date(Date.now()-1000).toISOString()};
  resolve(new Response(JSON.stringify(newer)));await Promise.all(tasks);
  assert.equal((await api.loadGlobalFeed()).generatedAt,newer.generatedAt);assert.equal(api.getFeedHealth().fetchFailed,false);
 }finally{globalThis.fetch=original}
});
test('an upstream failure leaves the verified snapshot available and backs off',async()=>{
 const original=globalThis.fetch,tasks=[];let calls=0;
 globalThis.fetch=async()=>{calls++;throw new Error('upstream offline')};
 try{
  const api=loader(tasks),first=await api.loadGlobalFeed();await Promise.all(tasks);
  assert.strictEqual(await api.loadGlobalFeed(),first);assert.equal(calls,1);assert.equal(api.getFeedHealth().fetchFailed,true);
 }finally{globalThis.fetch=original}
});
test('a cold isolate can read a recent verified edge snapshot without fetching upstream',async()=>{
 const originalFetch=globalThis.fetch,originalCaches=globalThis.caches,tasks=[];
 const newer={...feed,generatedAt:new Date(Date.now()-1000).toISOString()};
 globalThis.fetch=async()=>{throw new Error('must not fetch')};
 globalThis.caches={default:{match:async()=>new Response(JSON.stringify(newer),{headers:{'X-Movent-Fetched-At':String(Date.now())}})}};
 try{
  const api=loader(tasks);assert.equal((await api.loadGlobalFeed()).generatedAt,newer.generatedAt);assert.equal(tasks.length,0);assert.equal(api.getFeedHealth().source,'edge-cache');
 }finally{globalThis.fetch=originalFetch;if(originalCaches===undefined)delete globalThis.caches;else globalThis.caches=originalCaches}
});
