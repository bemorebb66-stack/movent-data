import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import ts from 'typescript';
const source=await readFile(new URL('../lib/research.ts',import.meta.url),'utf8');
const model=await import(`data:text/javascript;base64,${Buffer.from(ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.ESNext}}).outputText).toString('base64')}`);
const stock={date:'2026-09-08',ratio20:2,anomalous:true,quality:'estimated_baseline'};
const before={date:'2026-09-03',method:'v1.0',ratio20:1.2,anomalous:false};
test('only known endpoint transitions become research events, even across a gap',()=>{
 assert.equal(model.researchEvent(stock,before).kind,'entered');
 assert.equal(model.researchEvent({...stock,ratio20:1.4,anomalous:false},{...before,ratio20:2,anomalous:true}).kind,'left');
 assert.equal(model.researchEvent(stock,{...before,ratio20:2}).kind,'anomaly');
 assert.equal(model.researchEvent({...stock,anomalous:false},{...before,ratio20:2,anomalous:true}).kind,'calmed');
 assert.match(model.researchEvent(stock,before).description,/2026-09-03/);
 assert.equal(model.researchEvent(stock,{...before,ratio20:1.5,anomalous:true}),null);
});
test('unknown, incompatible, same-date, future and sensitive observations do not create events',()=>{
 for(const baseline of [undefined,{}, {...before,ratio20:NaN},{...before,method:'v0.3'},{...before,date:stock.date},{...before,date:'2026-09-09'}])assert.equal(model.researchEvent(stock,baseline),null);
 assert.equal(model.researchEvent({...stock,quality:'sensitive'},before),null);
});
test('acknowledged state starts the next comparison without repeating the event',()=>{
 const baseline=model.baselineFor(stock);
 assert.equal(model.researchEvent(stock,baseline),null);
 assert.equal(model.researchEvent({...stock,date:'2026-09-09'},baseline),null);
 assert.equal(model.researchEvent({...stock,date:'2026-09-09',ratio20:1.49},baseline).kind,'left');
});
test('missing recent observations cannot be described as five-day recurrence',()=>{
 const incomplete={...stock,days5:3,observedDays5:4};
 assert.doesNotMatch(model.activityTitle(incomplete),/반복/);
 assert.match(model.activityTitle({...incomplete,observedDays5:5}),/반복/);
});
