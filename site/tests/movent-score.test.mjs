import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import test from 'node:test';
import ts from 'typescript';
import {createElement} from 'react';
import {renderToStaticMarkup} from 'react-dom/server';
const source=await readFile(new URL('../components/MoventScore.tsx',import.meta.url),'utf8');
const compiled=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText;
const scoreModule={exports:{}};
new Function('require','module','exports',compiled)(createRequire(import.meta.url),scoreModule,scoreModule.exports);
const render=(score,change)=>renderToStaticMarkup(createElement(scoreModule.exports.MoventScore,{score,change}));
test('zero is a valid score while unavailable data is never presented as zero',()=>{
 assert.match(render(0,0),/<strong>0.0<\/strong>/);
 const missing=render(null,null);
 assert.match(missing,/<strong>—<\/strong>/);assert.match(missing,/비교 불가/);assert.doesNotMatch(missing,/<meter/);
});
test('five-session changes retain direction and point units rather than percentages',()=>{
 for(const [delta,label] of [[3.2,'+3.2점'],[-3.2,'-3.2점'],[0,'0.0점']]){
  const html=render(74.1,delta);assert.ok(html.includes(label));assert.match(html,/5거래일/);assert.doesNotMatch(html,/%/);
 }
});
