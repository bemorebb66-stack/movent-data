import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';
const source=(await readFile(new URL('../lib/movent.ts',import.meta.url),'utf8')).replace('import { getStatus } from "./data";','').replace('export { getStatus };','');
const {anomalyScore}=await import(`data:text/javascript;base64,${Buffer.from(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText).toString('base64')}`);
test('fixed scale has a neutral midpoint and symmetric departures',()=>{assert.equal(anomalyScore(0),50);assert.equal(anomalyScore(3),88.1);assert.equal(anomalyScore(-3),11.9)});
test('invalid standardized observations are unavailable',()=>{assert.equal(anomalyScore(NaN),null);assert.equal(anomalyScore(Infinity),null)});
