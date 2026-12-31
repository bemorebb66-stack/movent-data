import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import ts from 'typescript';
const feed=JSON.parse(readFileSync(new URL('../data/global-fallback.json',import.meta.url),'utf8'));
const source=readFileSync(new URL('../lib/live-country-data.ts',import.meta.url),'utf8')
 .replace('import fallbackText from "../data/global-fallback.json?raw";','const fallbackText=\'{"version":"movent-global/1","generatedAt":"","countries":{}}\';')
 .replace('import {cache} from "react";','const cache=fn=>fn;')
 .replace('import {getRequestExecutionContext} from "vinext/shims/request-context";','const getRequestExecutionContext=()=>null;');
const js=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText;
const {validateFeed}=await import(`data:text/javascript;base64,${Buffer.from(js).toString('base64')}`);
const copy=()=>JSON.parse(JSON.stringify(feed));
test('published GitHub feed validates all country stocks and date alignment',()=>{
 assert.equal(validateFeed(feed),true);
 assert.deepEqual(Object.keys(feed.countries).sort(),['KR','US']);
 for(const [code,c] of Object.entries(feed.countries)){
  assert.ok(c.stocks.length>=5);
  assert.ok(c.stocks.every(s=>s.countryCode===code&&s.date===c.asOf));
  assert.ok(c.schedule.timezone);
 }
});
test('mixed dates, wrong currency, duplicate tickers, invalid scores and future revisions are rejected',()=>{
 for(const mutate of [f=>f.countries.KR.stocks[0].date='2000-01-01',f=>f.countries.KR.currency='USD',f=>f.countries.KR.stocks.push(f.countries.KR.stocks[0]),f=>f.countries.US.stocks[0].movent=101,f=>f.generatedAt='2099-01-01T00:00:00Z']){
  const candidate=copy();mutate(candidate);assert.equal(validateFeed(candidate),false);
 }
});
test('a missing index quote remains null instead of a fabricated zero',()=>{
 const candidate=copy();const quote=candidate.countries.KR.indices[0];quote.price=null;quote.changePct=null;quote.date=null;quote.status='unavailable';
 assert.equal(validateFeed(candidate),true);quote.price=0;assert.equal(validateFeed(candidate),false);
});
