import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const source=readFileSync(new URL('../lib/country-model.ts',import.meta.url),'utf8');
const code=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {aggregate,matchedChange}=await import(`data:text/javascript;base64,${Buffer.from(code).toString('base64')}`);
const row=(change1d,change5d=change1d)=>({movent:60,anomalous:false,change1d,change5d,history:[],quality:'observed'});
test('one missing stock preserves a separately labelled matched-cohort change',()=>{
 const rows=[...Array.from({length:9},()=>row(2)),{...row(null),movent:100}];
 const result=aggregate(rows,10);
 assert.equal(result.movent,64);assert.equal(result.change1d,null);
 assert.deepEqual(result.comparisons.change1d,{value:2,count:9,total:10,coverage:90,status:'partial',excludedForQuality:0});
});
test('small or incomplete paired samples never become a published aggregate change',()=>{
 assert.equal(matchedChange([...Array.from({length:7},()=>row(3)),...Array.from({length:3},()=>row(null))],'change1d').value,null);
 assert.equal(matchedChange([row(1),row(1),row(1),row(1),row(null)],'change1d').value,null);
 assert.equal(matchedChange([],'change1d').value,null);
});
test('sensitive estimates and non-finite changes are excluded with explicit coverage',()=>{
 const result=matchedChange([...Array.from({length:8},()=>row(1)),{...row(99),quality:'sensitive'},row(NaN)],'change1d');
 assert.equal(result.value,1);assert.equal(result.count,8);assert.equal(result.coverage,80);assert.equal(result.excludedForQuality,1);assert.equal(result.status,'partial');
});
test('one-day and five-day comparisons use their own observed cohorts',()=>{
 const rows=[...Array.from({length:9},()=>row(3,4)),row(null,4)];
 assert.equal(matchedChange(rows,'change1d').status,'partial');assert.equal(matchedChange(rows,'change5d').status,'complete');assert.equal(matchedChange(rows,'change5d').value,4);
});
test('actual US missing comparisons retain a high-coverage observed change',()=>{
 const feed=JSON.parse(readFileSync(new URL('../data/global-fallback.json',import.meta.url),'utf8')),stocks=feed.countries.US.stocks;
 const paired=stocks.filter(s=>s.quality!=='sensitive'&&s.change1d!==null&&Number.isFinite(s.change1d));
 const result=matchedChange(stocks,'change1d');
 assert.ok(result.coverage>=95);assert.equal(result.count,paired.length);assert.equal(result.value,Math.round(paired.reduce((n,s)=>n+s.change1d,0)/paired.length*10)/10);
});
