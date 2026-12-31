import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync,readFileSync} from 'node:fs';
import {loadTS} from './helpers/load-ts.mjs';

const root=new URL('..',import.meta.url).pathname;
const {packHistory,unpackHistory}=loadTS(root+'/lib/history-pack.ts');
const {countryFromFile}=loadTS(root+'/lib/country-file.ts');

test('packed chart history comes back with the same dates and gaps',()=>{
 const points=[{date:'2026-02-27',value:10},{date:'2026-03-02',value:null},{date:'2026-12-30',value:0}];
 const {from,dates,values}=packHistory(points);
 assert.deepEqual(unpackHistory(from,dates,values),points);
 assert.deepEqual(packHistory([]).dates,[]);
});
test('data files exist only for the markets the site covers',()=>{
 assert.equal(countryFromFile('KR.json','json').countryCode,'KR');
 for(const name of ['JP.json','kr.json','KR.csv','KR'])assert.equal(countryFromFile(name,'json'),undefined);
});
test('no page waits for a server: query strings are read in the browser',()=>{
 const pages=readdirSync(root+'/app',{recursive:true}).filter(f=>/page\.tsx$/.test(f));
 assert.ok(pages.length>10);
 for(const page of pages)assert.doesNotMatch(readFileSync(`${root}/app/${page}`,'utf8'),/searchParams|force-dynamic|next\/headers/,page);
});
