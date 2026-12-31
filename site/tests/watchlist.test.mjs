import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';
const source=await readFile(new URL('../lib/watchlist.ts',import.meta.url),'utf8');
const {migrateWatchlist}=await import(`data:text/javascript;base64,${Buffer.from(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText).toString('base64')}`);
test('method migration preserves the list and resets only incompatible comparisons',()=>{
 const old=[{ticker:'AAPL',lastSeen:90},{ticker:'MSFT',lastSeen:30,methodVersion:'v1.0'},{ticker:'MISSING',lastSeen:15}];
 const next=migrateWatchlist(old,[{ticker:'AAPL',movent:40},{ticker:'MSFT',movent:50}],'2026-09-03');
 assert.deepEqual(next.map(x=>x.ticker),old.map(x=>x.ticker));
 assert.equal(next[0].lastSeen,40);assert.equal(next[0].methodVersion,'v1.0');
 assert.equal(next[1].lastSeen,30);assert.equal(next[2].lastSeen,15);assert.equal(old[0].lastSeen,90);
 assert.deepEqual(migrateWatchlist(next,[{ticker:'AAPL',movent:60}],'2026-09-04'),next);
});
