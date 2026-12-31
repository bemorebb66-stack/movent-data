import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
import {loadTS} from './helpers/load-ts.mjs';
import {countryFixture} from './helpers/country-fixture.mjs';

const manifest=JSON.parse(readFileSync(new URL('../data/market-manifest.json',import.meta.url),'utf8'));
const shards=Object.fromEntries(Object.keys(manifest.countries).map(code=>[code,countryFixture(code)]));
function store(tasks=[],assetCalls=[]){
 const source=readFileSync(new URL('../lib/market-store.ts',import.meta.url),'utf8');
 const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 const imports={'./research-model':loadTS(new URL('../lib/research-model.ts',import.meta.url).pathname),'./freshness':loadTS(new URL('../lib/freshness.ts',import.meta.url).pathname),'../data/market-manifest.json?raw':JSON.stringify(manifest),react:{cache:fn=>fn},'./data-source':{DATA_ROOT:'https://data.test/'},'vinext/shims/request-context':{getRequestExecutionContext:()=>({waitUntil:p=>tasks.push(p),assets:{fetch:async request=>{const code=new URL(request.url).pathname.split('/').at(-1).replace('.json','');assetCalls.push(code);return Response.json(shards[code])}}})}};
 imports['./market-changes']=loadTS(new URL('../lib/market-changes.ts',import.meta.url).pathname);
 const module={exports:{}};
 new Function('require','module','exports',js)(name=>{if(!(name in imports))throw new Error(`Unmocked import ${name}`);return imports[name]},module,module.exports);
 return module.exports;
}
test('published manifest reconciles every country and tracked security',()=>{
 const api=store();assert.equal(api.validateManifest(manifest),true);
 const source=readFileSync(new URL('../lib/country-model.ts',import.meta.url),'utf8'),module={exports:{}};
 new Function('exports',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(module.exports);
 for(const [code,c] of Object.entries(manifest.countries)){
  assert.equal(api.validateShard(shards[code],code,c),true,code);
  assert.equal(manifest.search.filter(s=>s.countryCode===code).length,c.tracked);
  const computed=module.exports.aggregate(shards[code].data.stocks,c.tracked);
  for(const key of Object.keys(computed))assert.deepEqual(c.overview[key],computed[key],`${code} ${key}`);
 }
});
test('manifest rejects missing search entries, duplicates and mismatched metadata',()=>{
 const api=store();
 for(const mutate of [m=>m.search.pop(),m=>m.search.push(m.search[0]),m=>m.countries.KR.stocks++,m=>m.countries.KR.currency='USD',m=>m.countries.KR.path='https://example.com/other.json']){
  const m=structuredClone(manifest);mutate(m);assert.equal(api.validateManifest(m),false);
 }
});
test('country validation rejects wrong countries, revisions and invalid scores',()=>{
 const api=store(),expected=manifest.countries.KR;
 assert.equal(api.validateShard(shards.US,'KR',expected),false);
 for(const mutate of [s=>s.revision='2000-01-01T00:00:00Z',s=>s.data.stocks[0].date='2000-01-01',s=>s.data.stocks[0].movent=101,s=>s.data.stocks.push(s.data.stocks[0]),s=>s.data.indices[0].price=0]){
  const s=structuredClone(shards.KR);mutate(s);assert.equal(api.validateShard(s,'KR',expected),false);
 }
});
test('offline status and detail use the same verified Korea asset without other country histories',async()=>{
 const original=globalThis.fetch,tasks=[],assets=[];globalThis.fetch=async()=>{throw new Error('offline')};
 try{
  const api=store(tasks,assets);await api.loadMarketManifest();assert.deepEqual(assets,[]);
  const status=await api.getCountryStatus('KR');assert.equal(status.stocks,manifest.countries.KR.stocks);assert.deepEqual(assets,['KR']);
  const kr=await api.loadCountrySnapshot('KR');assert.equal(kr.stocks.length,manifest.countries.KR.stocks);assert.deepEqual(assets,['KR']);
  assert.strictEqual(await api.loadCountrySnapshot('KR'),kr);assert.deepEqual(assets,['KR']);await Promise.all(tasks);
 }finally{globalThis.fetch=original}
});
test('switching markets keeps both loaded, so pages built side by side never lose one',async()=>{
 const original=globalThis.fetch,tasks=[],assets=[];globalThis.fetch=async()=>{throw new Error('offline')};
 try{
  const api=store(tasks,assets);await api.loadCountrySnapshot('KR');await api.loadCountrySnapshot('US');await api.loadCountrySnapshot('KR');
  assert.deepEqual(assets,['KR','US']);await Promise.all(tasks);
 }finally{globalThis.fetch=original}
});
test('older manifests cannot replace the last verified snapshot',async()=>{
 const original=globalThis.fetch,tasks=[];globalThis.fetch=async()=>Response.json({...manifest,generatedAt:'2000-01-01T00:00:00Z'});
 try{const api=store(tasks),first=await api.loadMarketManifest();await Promise.all(tasks);assert.strictEqual(await api.loadMarketManifest(),first);assert.equal(api.getMarketFeedHealth().fetchFailed,true)}finally{globalThis.fetch=original}
});

test('one regressing country retains its verified search and coverage without blocking other markets',()=>{
 const api=store(),next=structuredClone(manifest);next.generatedAt=new Date().toISOString();next.countries.US.stocks=30;next.countries.US.tracked=30;next.search=next.search.filter(s=>s.countryCode!=='US').concat(manifest.search.filter(s=>s.countryCode==='US').slice(0,30));next.countries.KR.asOf='2099-01-02';
 const merged=api.mergeManifest(manifest,next);assert.equal(merged.countries.US.stocks,manifest.countries.US.stocks);assert.equal(merged.search.filter(s=>s.countryCode==='US').length,manifest.countries.US.tracked);assert.equal(merged.countries.KR.asOf,next.countries.KR.asOf);assert.ok(merged.countries.US.retainedReason);
});
test('markets the site no longer covers are dropped without affecting the others',()=>{
 const api=store(),older=structuredClone(manifest);
 older.countries.JP={...older.countries.KR,currency:'JPY',path:'data/countries/JP.json'};older.search.push({...older.search[0],ticker:'7203.T',countryCode:'JP'});
 assert.equal(api.validateManifest(older),false);
 assert.deepEqual(api.servedMarkets(older),manifest);
 assert.equal(api.validateManifest(api.servedMarkets(older)),true);
 assert.equal(api.servedMarkets(null),null);
});

// A fresh Worker isolate must serve the fetched revision in the same request.
test('first request returns the latest verified country instead of a bundled snapshot',async()=>{
 const original=globalThis.fetch,tasks=[],assets=[];
 const next=structuredClone(manifest),kr=structuredClone(shards.KR),rev=new Date(Date.now()-1000).toISOString();
 next.generatedAt=rev;next.countries.KR.asOf='2026-10-30';next.countries.KR.revision=rev;
 kr.revision=rev;kr.data.asOf='2026-10-30';
 for(const s of kr.data.stocks){s.date='2026-10-30';s.history.at(-1).date='2026-10-30'}
 globalThis.fetch=async url=>Response.json(String(url).includes('manifest.json')?next:kr);
 try{
  const api=store(tasks,assets),country=await api.loadCountrySnapshot('KR');
  assert.equal(country.asOf,'2026-10-30');assert.equal(country.revision,rev);
  const status=await api.getCountryStatus('KR');assert.equal(status.asOf,country.asOf);assert.equal(status.revision,country.revision);
  await Promise.all(tasks);
 }finally{globalThis.fetch=original}
});

test('published change counts ignore recovered edge flags, while legacy revisions can still use them',async()=>{
 const originalFetch=globalThis.fetch,originalCaches=globalThis.caches,originalNow=Date.now;
 const next=structuredClone(manifest),kr=structuredClone(shards.KR),revision=new Date(Date.now()-1000).toISOString();
 const previousDate='2026-10-29',asOf='2026-10-30';
 const published={asOf,previousDate,total:kr.data.stocks.length,new:1,continuing:0,ended:0,none:0,insufficient:kr.data.stocks.length-1};
 next.generatedAt=revision;
 Object.assign(next.countries.KR,{asOf,revision,changes:published});
 kr.revision=revision;
 kr.data.asOf=asOf;
 delete kr.data.researchVersion;
 for(const stock of kr.data.stocks){
  stock.date=asOf;
  stock.history.at(-1).date=asOf;
 }
 const [known,missing]=kr.data.stocks;
 for(const stock of [known,missing]){stock.anomalous=true;stock.quality='observed'}
 Object.assign(known.history.at(-2),{date:previousDate,anomalous:false,estimated:false});
 const prior={asOf:previousDate,states:{[missing.ticker]:{date:previousDate,anomalous:false,quality:'observed'}}};
 let recovered=0;
 globalThis.caches={default:{match:async key=>{
  if(!String(key).endsWith(`/observations-v2/KR/${previousDate}`))return undefined;
  recovered++;
  return Response.json(prior);
 },put:async()=>{}}};
 globalThis.fetch=async url=>Response.json(String(url).includes('manifest.json')?next:kr);
 try{
  const api=store();
  const before=(await api.getMarketMetadata()).KR.changes;
  const current=await api.loadCountrySnapshot('KR');
  assert.equal(current.revision,revision);
  assert.equal(current.stocks.find(s=>s.ticker===known.ticker).occurrenceChange,'new');
  assert.equal(current.stocks.find(s=>s.ticker===missing.ticker).occurrenceChange,'insufficient');
  assert.deepEqual((await api.getMarketMetadata()).KR.changes,before);
  assert.equal(recovered,0);

  delete next.countries.KR.changes;
  const legacy=store();
  const recoveredSnapshot=await legacy.loadCountrySnapshot('KR');
  assert.equal(recoveredSnapshot.stocks.find(s=>s.ticker===missing.ticker).occurrenceChange,'new');
  assert.equal((await legacy.getMarketMetadata()).KR.changes.new,2);
  assert.equal((await legacy.loadMarketManifest()).countries.KR.changes,undefined);
  assert.equal(recovered,1);

  next.countries.KR.changes=published;
  Date.now=()=>originalNow()+310_000;
  const refreshed=await legacy.loadCountrySnapshot('KR');
  assert.equal(refreshed.revision,revision);
  assert.equal(refreshed.stocks.find(s=>s.ticker===missing.ticker).occurrenceChange,'insufficient');
  assert.deepEqual((await legacy.getMarketMetadata()).KR.changes,published);
  assert.equal(recovered,1);
 }finally{
  globalThis.fetch=originalFetch;
  Date.now=originalNow;
  if(originalCaches===undefined)delete globalThis.caches;
  else globalThis.caches=originalCaches;
 }
});
