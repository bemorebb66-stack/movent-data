import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadTS} from './helpers/load-ts.mjs';
const path=new URL('../lib/crypto.ts',import.meta.url).pathname;
const fallback=JSON.parse(readFileSync(new URL('../data/crypto.json',import.meta.url)));
test('crypto rejects incomplete, malformed and duplicated assets',()=>{
 const api=loadTS(path);assert.equal(api.validateCrypto(fallback),true);
 for(const change of [d=>d.assets.pop(),d=>d.assets[1]=d.assets[0],d=>d.assets[0].history.at(-1).movent=101,d=>d.assets[0].history.at(-1).endAt='2099-01-01T00:00:00Z',d=>d.assets[0].market='USD-BTC',d=>d.assets[0].price=-1]){
  const d=structuredClone(fallback);change(d);assert.equal(api.validateCrypto(d),false);
 }
});
test('schedule rolls across days and flags missed collections',()=>{
 const api=loadTS(path);
 assert.equal(api.nextCryptoCollection('2026-10-31T16:18:00Z'),'2026-11-01T00:00:00.000Z');
 assert.equal(api.cryptoIsDelayed(fallback,Date.parse(fallback.generatedAt)),false);
 assert.equal(api.cryptoIsDelayed(fallback,Date.parse(fallback.generatedAt)+9*3600000),true);
});
test('first request awaits remote data; regressing data retains verified fallback',async()=>{
 const original=globalThis.fetch;
 try{
  const next=structuredClone(fallback);next.generatedAt=new Date(Date.parse(next.generatedAt)+1000).toISOString();for(const a of next.assets)a.collectedAt=next.generatedAt;
  globalThis.fetch=async url=>Response.json(String(url).includes('status.json')?{checkedAt:next.generatedAt,ok:true}:next);
  assert.equal((await loadTS(path).getCrypto()).feed.generatedAt,next.generatedAt);
  const older=structuredClone(fallback);older.generatedAt='2000-01-01T00:00:00Z';
  globalThis.fetch=async()=>Response.json(older);
  const result=await loadTS(path).getCrypto();assert.equal(result.feed.generatedAt,fallback.generatedAt);assert.equal(result.fetchFailed,true);
 }finally{globalThis.fetch=original}
});
