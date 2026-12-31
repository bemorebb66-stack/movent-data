import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
const root=new URL('..',import.meta.url).pathname;
const files=dir=>readdirSync(join(root,dir),{withFileTypes:true}).flatMap(e=>e.isDirectory()?files(join(dir,e.name)):e.name.endsWith('.tsx')?[join(dir,e.name)]:[]);
// Working notes, unfinished features and pipeline details that visitors should never see.
const internal=['조사 초안','블로그 개요','인스타 카드','편집자','준비 중입니다','시장 자료 버전','PC를 켜','GitHub Actions','비교군 코드','수집기가','{taxonomyVersion}','{taxonomy.version}','{e.linkageNote}','feed.validation','실행 대기열'];
test('public pages contain no internal working notes',()=>{
 for(const file of [...files('app'),...files('components'),'lib/freshness.ts']){
  const source=readFileSync(join(root,file),'utf8');
  for(const phrase of internal)assert.ok(!source.includes(phrase),`${file}: ${phrase}`);
 }
});
test('automatically linked news still tells visitors the link may be wrong',()=>{
 const source=readFileSync(join(root,'components/NewsResearch.tsx'),'utf8');
 assert.match(source,/!verified&&'[^']*다른 회사일 수 있습니다/);
});
