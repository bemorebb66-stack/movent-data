import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';
const source=await readFile(new URL('../lib/themes.ts',import.meta.url),'utf8');
const {researchThemes,themeSummary}=await import(`data:text/javascript;base64,${Buffer.from(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText).toString('base64')}`);
test('quiet, sensitive and missing members remain in the coverage denominator',()=>{
 const members=[{stock:{quality:'observed',ratio20:1,anomalous:false}},{stock:{quality:'sensitive',ratio20:8,anomalous:true}},{stock:null}];
 assert.deepEqual(themeSummary(members),{total:3,available:2,comparable:1,restricted:1,increased:0,anomalous:0});
});
test('theme counts describe selected members rather than the whole industry',()=>{
 assert.deepEqual(themeSummary([]),{total:0,available:0,comparable:0,restricted:0,increased:0,anomalous:0});
 const summary=themeSummary([{stock:{quality:'estimated_baseline',ratio20:1.5,anomalous:false}},{stock:{quality:'observed',ratio20:1.2,anomalous:true}}]);
 assert.equal(summary.increased,1);assert.equal(summary.anomalous,1);assert.equal(summary.comparable,2);
});
test('memory scope excludes HDD and Korean listings and discloses its limits',()=>{
 const memory=researchThemes.find(t=>t.id==='memory');
 assert.deepEqual(memory.members.map(m=>m.ticker),['MU','SNDK']);
 assert.match(memory.scope,/삼성전자·SK하이닉스.*현재 제공하지 않/);
 for(const theme of researchThemes){assert.equal(new Set(theme.members.map(m=>m.ticker)).size,theme.members.length);assert.ok(theme.scope)}
});
