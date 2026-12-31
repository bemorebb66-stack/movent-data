import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadTS} from './helpers/load-ts.mjs';
import {countryFixture} from './helpers/country-fixture.mjs';
const root=new URL('..',import.meta.url).pathname;
const {classify,exclusionReason}=loadTS(root+'/lib/classification.ts');
const {normalizeCountry,comparisonPeers,summarizeChanges}=loadTS(root+'/lib/research-model.ts');
const {parseFilters,filterQuery,exploreRows,explorerEntries}=loadTS(root+'/lib/explorer-model.ts');
const {marketFreshness}=loadTS(root+'/lib/freshness.ts');
const manifest=JSON.parse(readFileSync(root+'/data/market-manifest.json'));
const kr=countryFixture('KR').data;

test('reviewed aliases share a stable industry code and preserve the original labels',()=>{
 for(const [a,b] of [['반도체','반도체 제조업'],['은행','은행 및 저축기관'],['보험','보험업'],['전자부품','전자부품 제조업']]){
  const x=classify('KR','정보기술',a),y=classify('KR','업종 미분류',b);assert.equal(x.industryId,y.industryId);assert.equal(x.sectorId,y.sectorId);assert.equal(x.sourceIndustry,a);assert.equal(y.sourceIndustry,b);
 }
 const codes=new Map();for(const t of kr.tracked){const x=classify('KR',t.sourceSector,t.sourceIndustry);if(!x.industryId)continue;assert.ok(!codes.has(x.industryId)||codes.get(x.industryId)===x.industry);codes.set(x.industryId,x.industry)}
});
test('unknown industry and sector never form a peer cohort; exact peer lists reconcile',()=>{
 const unknown=structuredClone(kr);delete unknown.classificationVersion;unknown.stocks=unknown.stocks.slice(0,7).map(s=>({...s,sector:'업종 미분류',industry:'업종 미분류',sourceSector:'업종 미분류',sourceIndustry:'업종 미분류'}));
 const result=normalizeCountry(unknown,'KR');for(const s of result.stocks){assert.equal(s.breadthAvailable,false);assert.equal(s.breadthTotal,0);assert.equal(s.comparisonGroupId,null);assert.deepEqual(comparisonPeers(s,result.stocks),[])}
 for(const s of kr.stocks){const peers=comparisonPeers(s,kr.stocks);assert.equal(peers.length,s.breadthTotal,s.ticker);assert.equal(peers.filter(p=>p.anomalous).length,s.breadthCount);assert.ok(peers.every(p=>p.ticker!==s.ticker&&p.quality!=='sensitive'))}
});
test('missing previous occurrence is unknown even if rounded historical scores are high',()=>{
 const c=structuredClone(kr);delete c.classificationVersion;c.asOf='2026-10-29';c.stocks=c.stocks.slice(0,7).map(s=>({...s,date:c.asOf,history:[{date:'2026-10-28',movent:100,price:100},{date:c.asOf,movent:100,price:100}],anomalous:true,quality:'observed'}));
 const missing=normalizeCountry(c,'KR');assert.ok(missing.stocks.every(s=>s.occurrenceChange==='insufficient'));
 const prior={asOf:'2026-10-28',states:Object.fromEntries(c.stocks.slice(0,6).map((s,i)=>[s.ticker,{date:'2026-10-28',quality:'observed',anomalous:i%2===0}]))};
 const known=normalizeCountry(c,'KR',prior);assert.equal(known.stocks[0].occurrenceChange,'continuing');assert.equal(known.stocks[1].occurrenceChange,'new');assert.equal(known.stocks[6].occurrenceChange,'insufficient');
 const gap=normalizeCountry(c,'KR',{...prior,asOf:'2026-10-27'});assert.ok(gap.stocks.every(s=>s.occurrenceChange==='insufficient'));
});
test('current changes reconcile with exact prior flags; new counts never include missing observations',()=>{
 const result=summarizeChanges(kr);assert.equal(result.total,kr.stocks.length);assert.equal(result.new+result.continuing+result.ended+result.none+result.insufficient,result.total);
 assert.deepEqual(result,manifest.countries.KR.changes);assert.ok(kr.stocks.filter(s=>s.occurrenceChange==='new').every(s=>s.comparisonDate==='2026-10-27'&&s.anomalous));
});
test('liquidity and occurrence filters compose and survive a URL round trip',()=>{
 const entries=explorerEntries(kr.stocks.map(({history,...s})=>s),kr.tracked,kr.asOf,kr.markets);
 const parsed=parseFilters(new URLSearchParams('minTurnover=100000000&minBaseline=10000000&occurrence=new&sort=turnover&page=2&mode=scale'));
 const rows=exploreRows(entries,parsed);assert.ok(rows.length>0);assert.ok(rows.every(s=>s.available&&s.dollarVolume>=1e8&&s.medianTurnover20>=1e7&&s.occurrenceChange==='new'));assert.deepEqual(parseFilters(new URLSearchParams(filterQuery(parsed,'KR'))),parsed);
 assert.ok(rows.every((s,i)=>!i||rows[i-1].dollarVolume>=s.dollarVolume));
 const unavailable=exploreRows(entries,{...parseFilters(new URLSearchParams()),availability:'unavailable'});assert.equal(unavailable.length,kr.tracked.length-kr.stocks.length);assert.ok(unavailable.every(s=>!s.available&&s.reason));
 const large=entries.find(s=>s.available&&s.ratio20>=20&&s.quality!=='sensitive');assert.ok(exploreRows(entries,parseFilters(new URLSearchParams())).includes(large));
});
test('the home turnover threshold opens the same candidates, independent of the anomaly flag',()=>{
 const entries=explorerEntries(kr.stocks.map(({history,...s})=>s),kr.tracked,kr.asOf,kr.markets);
 const filters=parseFilters(new URLSearchParams('minRatio=1.5'));
 const rows=exploreRows(entries,filters);
 assert.ok(rows.some(stock=>!stock.anomalous),'20-day turnover growth is distinct from the 60-day anomaly rule');
 assert.deepEqual(rows.map(stock=>stock.ticker).sort(),kr.stocks
  .filter(stock=>stock.ratio20>=1.5&&stock.quality!=='sensitive').map(stock=>stock.ticker).sort());
 assert.equal(filterQuery(filters,'KR'),'country=KR&minRatio=1.5');
 assert.equal(parseFilters(new URLSearchParams('minRatio=Infinity')).minRatio,'');
});
test('actual exclusion evidence distinguishes history, liquidity and missing current prices',()=>{
 assert.equal(exclusionReason('data_unavailable','직전 연속 60거래일의 유효 거래대금 관측이 부족합니다 (43/60일).').exclusionCode,'history');
 assert.equal(exclusionReason('data_unavailable','직전 60거래일 중앙 거래대금이 최소 조건 1,000,000 KRW 미만입니다.').exclusionCode,'liquidity');
 assert.equal(exclusionReason('data_unavailable','기준 거래일의 확정 종가 또는 유효 거래량이 없습니다.').exclusionCode,'missing');
 assert.equal(exclusionReason('data_unavailable','HTTP Error 404').exclusionCode,'provider');
});
test('scheduled collection waits after close and only delays after the execution grace',()=>{
 const schedule=kr.schedule;
 assert.equal(marketFreshness('2026-10-27','final',new Date('2026-10-28T08:01:00Z'),schedule).state,'waiting');
 assert.equal(marketFreshness('2026-10-27','final',new Date('2026-10-28T08:50:00Z'),schedule).state,'waiting');
 assert.equal(marketFreshness('2026-10-27','final',new Date('2026-10-28T09:01:00Z'),schedule).state,'delayed');
 assert.equal(marketFreshness('2026-10-28','final',new Date('2026-10-28T09:01:00Z'),schedule).state,'fresh');
 assert.equal(marketFreshness('2029-01-02','final',new Date('2029-01-03T23:00:00Z'),schedule).state,'unknown');
 const weekend=marketFreshness('2026-10-30','final',new Date('2026-11-01T12:00:00Z'),schedule);assert.equal(weekend.state,'fresh');
});
