function synthicBoot(payload,mode='editor',initial=null){
 const decode=b64=>{const b=atob(b64),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new TextDecoder().decode(u)};
 const safeJSON=x=>JSON.stringify(x).replaceAll('<','\\u003c').replaceAll('>','\\u003e').replaceAll('&','\\u0026');
 const htmlEscape=s=>s.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
 function buildHTML(app,project){
  return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><title>Synthicsoft World Engine '+(app==='editor'?'Studio':'Game')+'</title><style>'+decode(payload.css)+'</style></head><body><noscript>This local browser engine needs JavaScript.</noscript><div id="boot-message" style="padding:24px">Preparing local engine…</div><template id="license-text"><pre>'+htmlEscape(decode(payload.licenses))+'</pre></template><script>('+synthicBoot.toString()+')('+safeJSON(payload)+','+safeJSON(app)+','+safeJSON(project)+');<'+ '/script></body></html>';
 }
 window.SynthicExport=buildHTML;
 window.SynthicLicenseText=()=>decode(payload.licenses);
 const urls={};
 try{
  for(const m of payload.modules){
   let source=decode(m.source);
   for(const [rel,name] of Object.entries(m.deps)){if(!urls[name])throw Error('Module dependency order: '+name);source=source.split("'"+rel+"'").join("'"+urls[name]+"'").split('"'+rel+'"').join('"'+urls[name]+'"')}
   urls[m.name]=URL.createObjectURL(new Blob([source],{type:'text/javascript'}));
  }
  import(urls['studio.js']).then(m=>m.mount({mode,initial})).catch(e=>{document.body.textContent='Engine initialization failed: '+e.message;console.error(e)});
 }catch(e){document.body.textContent='Engine initialization failed: '+e.message;console.error(e)}
}
