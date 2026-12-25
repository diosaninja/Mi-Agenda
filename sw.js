/* Mi Agenda sin conexión: guarda todas las apps en el aparato.
   Con internet se usa siempre lo último; sin internet (o si va muy lenta), la copia guardada.
   Al añadir una app nueva a la agenda, apuntar aquí sus archivos y subir el número de VERSION. */
const VERSION='2.0.0';
const CACHE='mi-agenda-offline', FUENTES='mi-agenda-fuentes';
const CORE=['./','index.html','dashboard.html','manifest.webmanifest','icon-180.png','icon-192.png','icon-512.png'];
const APPS=['anatomia','calendario','caligrafia','cardiologia','cuentas','diario','documentos','enlaces','estetica','imprenta','kanji','lector','lettering','libreta','libreta-japones','mandalas','memoriza','musica','ocio','paginas','pasatiempos','patologias','patrones','pintar','plantillas','silabarios','stickers','uno','viajes'].map(n=>n+'.html');
const PIEZAS=['sync.js','paletas.js','tiempo.js','reproductor.js','stickers.js','stickers-dibujos.js','stickers-capa.js','plantillas-datos.js','memoriza-mazos.js','libreta-lecciones.js','japones-practica.js','japones-extra.json','imprenta-lecciones.js','epub.min.js','jszip.min.js','pdf.min.js','pdf.worker.min.js','jspdf.umd.min.js'];
const SELLO='__ultima-copia', CADA=6*3600*1000, ESPERA=5000;
const abs=p=>new URL(p,self.registration.scope).href;
const limpia=url=>{const u=new URL(url);u.search='';u.hash='';return u.href;};

let enMarcha=null;
function guardarTodo(){
  return enMarcha||(enMarcha=(async()=>{
    const c=await caches.open(CACHE),cola=[...CORE,...APPS,...PIEZAS];let fallos=0;
    await Promise.all([1,2,3,4].map(async()=>{
      while(cola.length){const p=cola.shift();
        try{const r=await fetch(abs(p),{cache:'no-cache'});if(!r.ok)throw 0;await c.put(abs(p),r);}catch(e){fallos++;}
      }}));
    if(!fallos)await c.put(abs(SELLO),new Response(VERSION+'|'+Date.now()));
  })().catch(()=>{}).finally(()=>{enMarcha=null;}));
}
async function repasar(){
  const s=await caches.match(abs(SELLO),{cacheName:CACHE});
  if(s){const [v,t]=(await s.text()).split('|');if(v===VERSION&&Date.now()-t<CADA)return;}
  await guardarTodo();
}

self.addEventListener('install',e=>{e.waitUntil((async()=>{
  const c=await caches.open(CACHE);
  await c.addAll(CORE.map(p=>new Request(abs(p),{cache:'no-cache'})));
  await guardarTodo();await self.skipWaiting();
})());});
self.addEventListener('activate',e=>{e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith('miagenda-'))await caches.delete(k);
  await self.clients.claim();
})());});

async function responder(req){
  const clave=limpia(req.url);
  const copia=()=>caches.match(clave,{cacheName:CACHE});
  const red=fetch(req,{cache:'no-cache'}).then(async r=>{
    if(r.status===200&&!r.redirected){const x=r.clone();caches.open(CACHE).then(c=>c.put(clave,x)).catch(()=>{});}
    return r;
  });
  red.catch(()=>{});
  const lenta=new Promise(res=>setTimeout(res,ESPERA)).then(copia).then(r=>r||red);
  try{const r=await Promise.race([red,lenta]);if(r.status>=500)return (await copia())||r;return r;}
  catch(err){
    const r=await copia();if(r)return r;
    if(req.mode==='navigate'){const i=await caches.match(abs('index.html'),{cacheName:CACHE});if(i)return i;}
    return Response.error();
  }
}
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const u=new URL(e.request.url);
  if(u.href.startsWith(self.registration.scope)){
    e.respondWith(responder(e.request));
    if(e.request.mode==='navigate')e.waitUntil(repasar());
    return;
  }
  if(/^fonts\.(googleapis|gstatic)\.com$/.test(u.host))e.respondWith((async()=>{
    const c=await caches.open(FUENTES),r=await c.match(e.request);if(r)return r;
    const n=await fetch(e.request);if(n.ok||n.type==='opaque')c.put(e.request,n.clone()).catch(()=>{});return n;
  })().catch(()=>Response.error()));
});
