import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {demoProjects} from './project.js';
const source=fs.readFileSync('build/studio.html','utf8');
async function inspect(html){
 const scripts=[...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];assert.equal(scripts.length,1,'One complete inline boot script');
 const blobs=new Map(),mounts=[],errors=[];
 const context=vm.createContext({window:{},document:{body:{}},console:{error:e=>errors.push(String(e))},atob,TextDecoder,Uint8Array,Blob,URL:{createObjectURL(blob){const key='blob:fixture-'+blobs.size;blobs.set(key,blob);return key}}});
 const script=new vm.Script(scripts[0][1],{importModuleDynamically:async spec=>{
  // This test checks the actual embedded loader/export entry path, not graphics.
  assert(blobs.has(spec));const m=new vm.SyntheticModule(['mount'],function(){this.setExport('mount',opts=>{mounts.push(JSON.parse(JSON.stringify(opts)))})},{context});
  await m.link(()=>{});await m.evaluate();return m;
 }});
 script.runInContext(context);for(let i=0;i<20&&!mounts.length&&!errors.length;i++)await new Promise(r=>setTimeout(r,10));
 assert.deepEqual(errors,[]);assert.equal(mounts.length,1);assert.equal(blobs.size,11);
 const sources=await Promise.all([...blobs.values()].map(b=>b.text()));
 assert(sources.at(-1).includes("from 'blob:fixture-7'"));
 // Parse every module after actual dependency URL rewriting.
 for(const [i,text] of sources.entries())new vm.SourceTextModule(text,{context,identifier:'module-'+i});
 assert(context.window.SynthicLicenseText().includes('Permission is hereby granted'));
 assert(context.window.SynthicLicenseText().includes('NULLIFY ATTRIBUTION LICENSE 1.0'));
 return {mode:mounts[0].mode,initial:mounts[0].initial,exportGame:context.window.SynthicExport}
}
const first=await inspect(source);assert.equal(first.mode,'editor');assert.equal(first.initial,null);
const p=demoProjects();p.name='Original <script>/& world';
const standalone=first.exportGame('play',p);assert(standalone.includes('World Engine Game'));assert(!standalone.includes('Original <script>'));
const second=await inspect(standalone);assert.equal(second.mode,'play');assert.deepEqual(second.initial,p);
console.log('BOOTSTRAP PASS: exact 11-module single-file editor and player export, dependency rewriting, script parsing, hostile title escape, project round trip and license preservation. Mount callback mocked; browser rendering not established.');
