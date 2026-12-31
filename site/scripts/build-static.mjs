/**
 * Turns the site into plain files: start the built app, request every page once,
 * and save the answers in out/. Nothing is published unless every page rendered
 * from the data revision this build was asked to use.
 */
import {spawn} from 'node:child_process';
import {cp,mkdir,rm,writeFile} from 'node:fs/promises';
import {availableParallelism} from 'node:os';
import path from 'node:path';

const OUT='out',LIMIT_BYTES=900e6;
const ref=process.env.MOVENT_DATA_REF||'main';
const data=`https://raw.githubusercontent.com/bemorebb66-stack/movent-data/${ref}/data/`;
const only=process.env.MOVENT_PAGES?Number(process.env.MOVENT_PAGES):Infinity; // a quick local build
const workers=Number(process.env.MOVENT_WORKERS)||Math.min(4,availableParallelism());
const COUNTRIES=['KR','US'];
const indexAliases={sp500:'sp-500',nasdaq100:'nasdaq-100',dow:'dow-30',russell2000:'russell-2000'};

const response=await fetch(data+'manifest.json');
if(!response.ok)throw new Error(`Manifest ${response.status} for ${ref}`);
const manifest=await response.json();
const tickers=COUNTRIES.map(code=>manifest.search.filter(s=>s.countryCode===code).map(s=>s.ticker));
const indices=COUNTRIES.flatMap(code=>manifest.countries[code].indices.flatMap(q=>indexAliases[q.slug]?[q.slug,indexAliases[q.slug]]:[q.slug]));

const pages=['/','/markets','/stocks','/sectors','/industries','/classification','/methodology','/validation','/news','/crypto','/watchlist',
 ...COUNTRIES.map(code=>`/markets/${code.toLowerCase()}`),...new Set(indices.map(slug=>`/markets/${slug}`))];
const files=['/sitemap.xml','/robots.txt','/api/search.json','/api/status.json',...COUNTRIES.flatMap(code=>[`/api/stocks/${code}.json`,`/api/classification/${code}.csv`,`/api/validation/${code}.json`])];

await rm(OUT,{recursive:true,force:true});
await cp('dist/client',OUT,{recursive:true,filter:source=>!source.includes(`${path.sep}.vite`)});

let bytes=0,written=0;
async function save(name,body){
 const target=path.join(OUT,name);await mkdir(path.dirname(target),{recursive:true});await writeFile(target,body);
 bytes+=Buffer.byteLength(body);written++;
}
async function start(port){
 const child=spawn('node_modules/.bin/vinext',['start','--port',String(port),'--hostname','127.0.0.1'],{stdio:['ignore','ignore','inherit'],env:{...process.env,MOVENT_DATA_REF:ref}});
 const base=`http://127.0.0.1:${port}`;
 for(let i=0;i<120;i++){
  if(child.exitCode!==null)throw new Error(`Server on ${port} stopped`);
  try{if((await fetch(base+'/api/status.json')).ok)return {child,base}}catch{/* Still starting. */}
  await new Promise(resolve=>setTimeout(resolve,250));
 }
 child.kill();throw new Error(`Server on ${port} did not start`);
}
async function render(base,url,expected=200){
 const reply=await fetch(base+url,{redirect:'manual'}),body=await reply.text();
 if(reply.status!==expected)throw new Error(`${url} answered ${reply.status}`);
 return body;
}
const servers=[];
try{
 servers.push(...await Promise.all(Array.from({length:workers},(_,i)=>start(4400+i))));
 for(const {base} of servers){
  const {countries}=JSON.parse(await render(base,'/api/status.json'));
  for(const code of COUNTRIES)if(countries[code]?.revision!==manifest.countries[code].revision)throw new Error(`${code} is not using the requested data (${countries[code]?.revision} instead of ${manifest.countries[code].revision})`);
 }
 // Each server keeps one market in memory, so it finishes Korea before starting the US.
 const queues=[[...files,...pages],...tickers.map(list=>list.slice(0,only).map(t=>`/stocks/${encodeURIComponent(t)}`))];
 for(const queue of queues)await Promise.all(servers.map(async({base})=>{
  for(let url;(url=queue.shift());){
   const body=await render(base,url);
   if(files.includes(url))await save(url.slice(1),body);
   else await save(url==='/'?'index.html':`${decodeURIComponent(url).slice(1)}.html`,body);
  }
 }));
 await save('404.html',await render(servers[0].base,'/no-such-page',404));
}finally{for(const {child} of servers)child.kill()}
if(bytes>LIMIT_BYTES)throw new Error(`${Math.round(bytes/1e6)} MB is too close to the 1 GB hosting limit`);
console.log(`Saved ${written} files, ${Math.round(bytes/1e6)} MB, data ${ref}`);
