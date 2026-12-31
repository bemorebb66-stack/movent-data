import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import test from 'node:test';
import ts from 'typescript';
import {renderToStaticMarkup} from 'react-dom/server';
import {createElement} from 'react';
const require=createRequire(import.meta.url);
async function load(relative,overrides={}){
 const source=await readFile(new URL(relative,import.meta.url),'utf8');
 const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const testModule={exports:{}};new Function('require','module','exports',compiled)(name=>overrides[name]??require(name),testModule,testModule.exports);return testModule.exports;
}
const model=await load('../lib/price-chart.ts');
const {PriceChart}=await load('../components/PriceChart.tsx',{'../lib/price-chart':model});
test('DELL regression fixture preserves the isolated August 28 observation and endpoint padding',()=>{
 // Frozen reproduction of the reported chart, independent of subsequent daily refreshes.
 const data=[['2026-08-26',463.82],['2026-08-27',null],['2026-08-28',455.52],['2026-08-31',null],['2026-09-01',425],['2026-09-02',485.83],['2026-09-03',516.39]].map(([date,value])=>({date,value}));
 const plotted=model.priceChartModel(data);
 assert.ok(plotted.gaps.some(g=>g.from==='2026-08-27'));
 assert.ok(plotted.gaps.some(g=>g.from==='2026-08-31'));
 assert.ok(plotted.segments.some(segment=>segment.length===1&&segment[0].date==='2026-08-28'));
 assert.ok(plotted.last.x<990&&plotted.last.y>10&&plotted.last.y<190);
 const markup=renderToStaticMarkup(createElement(PriceChart,{data,label:'종가'}));
 assert.match(markup,/price-gap-band/);assert.match(markup,/가격.*누락/);assert.match(markup,/2026-08-28 · (?:US)?\$455.52/);
 assert.equal((markup.match(/class="price-observation-dot"/g)||[]).length,plotted.segments.filter(s=>s.length===1&&s[0].index!==plotted.last.index).length+1);
});
test('all missing and non-finite prices produce an honest empty state',()=>{
 const data=[{date:'2026-09-01',value:null},{date:'2026-09-02',value:NaN}];
 assert.equal(model.priceChartModel(data).available,0);
 const markup=renderToStaticMarkup(createElement(PriceChart,{data,label:'종가'}));
 assert.match(markup,/관측이 없습니다/);assert.doesNotMatch(markup,/<polyline/);
});
test('a single or flat price stays finite, visible and away from chart edges',()=>{
 for(const data of [[{date:'a',value:100}],[{date:'a',value:100},{date:'b',value:100}]]){
  const chart=model.priceChartModel(data);
  assert.ok(chart.max>chart.min);
  for(const p of chart.plotted){assert.ok(Number.isFinite(p.y));assert.ok(p.x>=22&&p.x<=978);assert.ok(p.y>10&&p.y<190)}
 }
});
test('consecutive missing observations form one band and no connecting segment',()=>{
 const chart=model.priceChartModel([100,null,null,110].map((value,index)=>({date:String(index),value})));
 assert.equal(chart.gaps.length,1);assert.equal(chart.gaps[0].count,2);
 assert.deepEqual(chart.segments.map(s=>s.length),[1,1]);
});


test("price labels retain the local currency instead of defaulting to dollars",()=>{assert.equal(model.formatChartPrice(222000,"KRW"),"₩222,000");assert.match(model.formatChartPrice(100,"USD"),/\$/);assert.doesNotMatch(model.formatChartPrice(100,"JPY"),/\$/);});

test("a Korean price chart renders won in axes and tooltips",()=>{const markup=renderToStaticMarkup(createElement(PriceChart,{data:[{date:"2026-10-27",value:222000}],label:"종가 KRW",currency:"KRW"}));assert.match(markup,/₩222,000/);assert.doesNotMatch(markup,/\$/);});
