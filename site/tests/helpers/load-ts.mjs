import {readFileSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {createRequire} from 'node:module';
import ts from 'typescript';
const require=createRequire(import.meta.url);
export function loadTS(path,overrides={},cache=new Map()){
 path=resolve(path);if(cache.has(path))return cache.get(path);if(path.endsWith('.json'))return JSON.parse(readFileSync(path,'utf8'));
 const module={exports:{}};cache.set(path,module.exports);const js=ts.transpileModule(readFileSync(path,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
 new Function('require','module','exports',js)(name=>name in overrides?overrides[name]:name.startsWith('.')?loadTS(resolve(dirname(path),name+(name.endsWith('.json')?'':'.ts')),overrides,cache):require(name),module,module.exports);cache.set(path,module.exports);return module.exports;
}
