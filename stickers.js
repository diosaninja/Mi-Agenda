/* =========================================================
   Mi Agenda · シール帳, el cajón común de stickers (stickers.js)
   Lo usan シール帳 (stickers.html), Mi Libreta y Mi Diario.
   · Tus stickers y GIFs viven en la base «misStickers»
     (se sincroniza con el resto de Mi Agenda).
   · Stk.abrir({alElegir}) abre la ventana para elegir.
   Necesita stickers-dibujos.js. Carga siempre después de sync.js.
   ========================================================= */
(function(){
'use strict';
if(window.Stk)return;
const A=window.StkArt,esc=A.esc,DBN='misStickers';
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const MAX_GIF=12*1048576,AVISO_GIF=3*1048576;

/* ---------- base de datos de tus stickers ---------- */
let db=null,opening=null;
function abrirDB(){if(db)return Promise.resolve(db);if(opening)return opening;
  opening=new Promise((ok,mal)=>{const r=indexedDB.open(DBN,1);r.onupgradeneeded=()=>{for(const s of['col','basura'])if(!r.result.objectStoreNames.contains(s))r.result.createObjectStore(s,{keyPath:'id'});};
    r.onsuccess=()=>{db=r.result;db.onversionchange=()=>{db.close();db=null;};db.onclose=()=>{db=null;};opening=null;ok(db);};r.onerror=()=>{opening=null;mal(r.error);};});return opening;}
const rq=r=>new Promise((ok,mal)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>mal(r.error);});
async function leer(s,k){const d=await abrirDB();return rq(d.transaction(s).objectStore(s).get(k));}
async function todos(s){const d=await abrirDB();return rq(d.transaction(s).objectStore(s).getAll());}
/* El Diario no carga sync.js: se deja apuntado que hay cambios para que la próxima app los suba */
function marcarCambio(){if(window.__MA_SYNC__)return;try{const p='idb/'+btoa(DBN).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'')+'.json',k='masync:dirty',d=JSON.parse(localStorage.getItem(k)||'{}');d[p]=Date.now();localStorage.setItem(k,JSON.stringify(d));}catch(e){}}
async function escribir(s,v){const d=await abrirDB();await rq(d.transaction(s,'readwrite').objectStore(s).put(v));marcarCambio();return v;}
async function quitar(s,k){const d=await abrirDB();await rq(d.transaction(s,'readwrite').objectStore(s).delete(k));marcarCambio();}
let MIOS=null;
async function mios(re){if(!MIOS||re)MIOS=(await todos('col')).sort((a,b)=>b.fecha-a.fecha);return MIOS;}
async function get(id){return(MIOS&&MIOS.find(x=>x.id===id))||await leer('col',id)||await leer('basura',id)||null;}
const urls=new Map(),fijas=new Map();
async function urlDe(id){if(urls.has(id))return urls.get(id);const r=await get(id);if(!r||!r.blob||!r.blob.size)return null;const u=URL.createObjectURL(r.blob);urls.set(id,u);return u;}
const cargar=u=>new Promise((ok,mal)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>mal(new Error('imagen'));i.src=u;});
async function congelar(blob){const u=URL.createObjectURL(blob);try{const i=await cargar(u),c=document.createElement('canvas');c.width=i.naturalWidth||300;c.height=i.naturalHeight||300;c.getContext('2d').drawImage(i,0,0,c.width,c.height);return await new Promise(r=>c.toBlob(r,'image/png'));}finally{URL.revokeObjectURL(u);}}
async function urlFija(id){if(fijas.has(id))return fijas.get(id);const r=await get(id);if(!r||!r.blob)return null;const u=URL.createObjectURL(await congelar(r.blob));fijas.set(id,u);return u;}
async function aBasura(id){const r=await leer('col',id);if(!r)return;await escribir('basura',Object.assign({},r,{borrado:Date.now()}));await quitar('col',id);await mios(true);}
async function restaurar(id){const r=await leer('basura',id);if(!r)return;delete r.borrado;await escribir('col',r);await quitar('basura',id);await mios(true);}

/* ---------- importar ---------- */
async function esAnimada(b){if(b.type==='image/gif')return true;const h=new Uint8Array(await b.slice(0,64).arrayBuffer()),t=String.fromCharCode(...h);if(t.startsWith('GIF8'))return true;return t.slice(8,12)==='WEBP'&&t.includes('ANIM');}
function sinFondo(c){const w=c.width,h=c.height,x=c.getContext('2d'),im=x.getImageData(0,0,w,h),d=im.data;let r=0,g=0,b=0,n=0;
  for(const[X,Y]of[[1,1],[w-2,1],[1,h-2],[w-2,h-2]]){const i=(Y*w+X)*4;if(d[i+3]<20)continue;r+=d[i];g+=d[i+1];b+=d[i+2];n++;}if(!n)return;r/=n;g/=n;b/=n;
  const vis=new Uint8Array(w*h),cola=[];const meter=i=>{if(vis[i])return;const k=i*4;if(d[k+3]<10||Math.abs(d[k]-r)+Math.abs(d[k+1]-g)+Math.abs(d[k+2]-b)<64){vis[i]=1;cola.push(i);}};
  for(let X=0;X<w;X++){meter(X);meter((h-1)*w+X);}for(let Y=0;Y<h;Y++){meter(Y*w);meter(Y*w+w-1);}
  while(cola.length){const i=cola.pop(),X=i%w;if(X)meter(i-1);if(X<w-1)meter(i+1);if(i>=w)meter(i-w);if(i<w*(h-1))meter(i+w);}
  for(let i=0;i<w*h;i++)if(vis[i])d[i*4+3]=0;else{const X=i%w;if((X&&vis[i-1])||(X<w-1&&vis[i+1])||(i>=w&&vis[i-w])||(i<w*(h-1)&&vis[i+w]))d[i*4+3]=Math.min(d[i*4+3],130);}
  x.putImageData(im,0,0);}
function conBorde(c){const b=Math.max(6,Math.round(Math.max(c.width,c.height)*.028)),o=document.createElement('canvas');o.width=c.width+b*2;o.height=c.height+b*2;
  const s=document.createElement('canvas');s.width=c.width;s.height=c.height;const sx=s.getContext('2d');sx.drawImage(c,0,0);sx.globalCompositeOperation='source-in';sx.fillStyle='#fff';sx.fillRect(0,0,s.width,s.height);
  const x=o.getContext('2d');x.save();x.shadowColor='rgba(74,59,53,.28)';x.shadowBlur=b*.5;for(let i=0;i<28;i++){const a=i/28*Math.PI*2;x.drawImage(s,b+Math.cos(a)*b*.85,b+Math.sin(a)*b*.85);if(i===0){x.shadowColor='transparent';}}x.restore();x.drawImage(c,b,b);return o;}
function recortar(c){const w=c.width,h=c.height,d=c.getContext('2d').getImageData(0,0,w,h).data;let a=w,b=h,p=-1,q=-1;for(let Y=0;Y<h;Y++)for(let X=0;X<w;X++)if(d[(Y*w+X)*4+3]>12){if(X<a)a=X;if(X>p)p=X;if(Y<b)b=Y;if(Y>q)q=Y;}
  if(p<0||(a===0&&b===0&&p===w-1&&q===h-1))return c;const o=document.createElement('canvas');o.width=p-a+1;o.height=q-b+1;o.getContext('2d').drawImage(c,-a,-b);return o;}
async function preparar(blob,o={}){
  const anim=await esAnimada(blob);const u=URL.createObjectURL(blob);
  try{const i=await cargar(u);let w=i.naturalWidth||512,h=i.naturalHeight||512;
    if(anim){if(blob.size>MAX_GIF)throw new Error('Este GIF pesa '+Math.round(blob.size/1048576)+' MB. El máximo es 12 MB, para no llenar tu iPad.');const t=blob.type&&blob.type.startsWith('image/')?blob.type:'image/gif';return{blob:new Blob([blob],{type:t}),w,h,gif:true};}
    const k=Math.min(1,640/Math.max(w,h));let c=document.createElement('canvas');c.width=Math.max(1,Math.round(w*k));c.height=Math.max(1,Math.round(h*k));const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(i,0,0,c.width,c.height);
    if(o.fondo)sinFondo(c);const d=x.getImageData(0,0,c.width,c.height).data;let alfa=false;for(let q=3;q<d.length;q+=4)if(d[q]<250){alfa=true;break;}
    if(alfa)c=recortar(c);if(o.borde){c=conBorde(c);alfa=true;}
    const b=await new Promise(r=>c.toBlob(r,alfa?'image/png':'image/jpeg',.9));return{blob:b,w:c.width,h:c.height,gif:false};
  }finally{URL.revokeObjectURL(u);}}
async function guardar(p,nombre,carpeta){const r=await escribir('col',{id:'m'+uid(),nombre:String(nombre||'Sticker').slice(0,60),carpeta:carpeta||'',blob:p.blob,w:p.w,h:p.h,gif:!!p.gif,peso:p.blob.size,fecha:Date.now()});await mios(true);return r;}
/* Desde un enlace: primero directo; si esa web no deja, a través de images.weserv.nl (servicio que solo recibe la dirección de la imagen) */
async function deEnlace(raw){let s=String(raw||'').trim();if(!s)throw new Error('Pega primero el enlace');if(!/^(https?:|data:image)/i.test(s))s='https://'+s;
  let u;try{u=new URL(s);}catch(e){throw new Error('Ese enlace no es válido');}
  const g=/(^|\.)giphy\.com$/.test(u.hostname)&&u.pathname.match(/\/(?:gifs|stickers|embed|media)\/(?:.*-)?([A-Za-z0-9]{8,})/);if(g)s='https://media.giphy.com/media/'+g[1]+'/giphy.gif';
  const pedir=async x=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),15000);try{const r=await fetch(x,{signal:c.signal});if(!r.ok)return null;const b=await r.blob();return b.type.startsWith('image/')||await esAnimada(b)?b:null;}catch(e){return null;}finally{clearTimeout(t);}};
  let b=await pedir(s);if(!b&&!s.startsWith('data:'))b=await pedir('https://images.weserv.nl/?n=-1&url='+encodeURIComponent(s));
  if(!b)throw new Error('Esa web no deja coger la imagen por enlace. Mantén el dedo sobre la imagen, toca «Copiar» y usa aquí «Pegar».');return b;}

/* ---------- favoritos, recientes y ajustes ---------- */
const lj=(k,d)=>{try{return JSON.parse(localStorage.getItem(k))||d;}catch(e){return d;}},lg=(k,v)=>{try{localStorage.setItem(k,JSON.stringify(v));}catch(e){}};
const clave=r=>JSON.stringify(r);
const esFav=r=>lj('stk.fav',[]).some(x=>clave(x)===clave(r));
function favorito(r){const l=lj('stk.fav',[]),i=l.findIndex(x=>clave(x)===clave(r));if(i>=0)l.splice(i,1);else l.unshift(r);lg('stk.fav',l.slice(0,120));return i<0;}
function reciente(r){const l=lj('stk.rec',[]).filter(x=>clave(x)!==clave(r));l.unshift(r);lg('stk.rec',l.slice(0,24));}

const EMO=[['Caras','😀😄😁😆😅😂🥲😊😇🙂😉😌😍🥰😘😋😜🤪🤓😎🥳😏😔😟😕🙁😣😖😫😩🥺😢😭😤😠🤯😳🥵🥶😱😨🤗🤔🤭🤫😐😬🙄😴🤤😪🤒🤕🤧😷🤠'],['Gestos','👍👎👏🙌🙏🤝💪✌️🤞🤟👌🤏👋🤙👉👈👆👇✍️💅🫶🧘‍♀️🏃‍♀️🚶‍♀️🧑‍🍳👩‍⚕️👩‍💻👩‍🎨'],['Corazones','❤️🧡💛💚🩵💙💜🤎🖤🤍🩷💕💞💓💗💖💘💝💟❣️💌❤️‍🩹'],['Naturaleza','🌸🌷🌹🌺🌻🌼💐🪻🍀🌿🌱🌵🌴🌳🍁🍂🍃🍄🌙🌛⭐🌟✨⚡🔥🌈☀️🌤️⛅☁️🌧️⛈️❄️☃️💧🌊🐱🐶🐰🦊🐻🐼🐨🐯🐸🐧🐦🦉🦋🐝🐞🐢🐙🐬🐳🦔🐾'],['Comida','🍎🍊🍋🍌🍉🍇🍓🫐🍒🍑🥝🥑🍅🥕🥐🥖🧀🍳🥗🍕🍔🌮🍝🍜🍣🍙🍡🍱🥟🍰🧁🍩🍪🍫🍿🍵☕🧋🍷🥂'],['Cosas','📚📖✏️🖊️🖍️🖌️📝📒📌📍📎✂️📐🗓️⏰💡🔍🔑💻📱🎧🎵🎹🎸📷🎬🎮🧩🎨🧶🧵🎁🎀🎈🎉🎄🎃🕯️🛁🧴💊🩺🛒💰🏠✈️🚆🚗🚲🧳🗺️🗻🏖️⛩️🏮🎐🎌'],['Símbolos','✅☑️✔️❌❗❓‼️💯🔴🟠🟡🟢🔵🟣⚫⚪🔺🔻🔸🔹➡️⬅️⬆️⬇️↩️🔄➕➖⏳🔔🚫⚠️💤💬💭🏆🥇🎯♻️']];
const seg=s=>window.Intl&&Intl.Segmenter?[...new Intl.Segmenter('es',{granularity:'grapheme'}).segment(s)].map(x=>x.segment):[...s];
const KAO=['(◕‿◕)','(｡◕‿◕｡)','(◠‿◠)','(´｡• ᵕ •｡`)','(*^▽^*)','(≧▽≦)','ヽ(・∀・)ﾉ','\\(^o^)/','(ﾉ◕ヮ◕)ﾉ*:･ﾟ✧','☆*:.｡.o(≧▽≦)o.｡.:*☆','(づ｡◕‿‿◕｡)づ','(っ˘ω˘ς)','(˘︶˘).｡*♡','♡(˃͈ દ ˂͈ ༶ )','(´∀｀)♡','(*˘︶˘*)','(=^･ω･^=)','ฅ^•ﻌ•^ฅ','ʕ•ᴥ•ʔ','(・(ｪ)・)','(>_<)','(╥﹏╥)','(T_T)','(；ω；)','(-_-) zzz','(︶｡︶✽)','(¬_¬)','(・_・;)','(⊙_⊙)','Σ(°△°|||)','(╯°□°)╯︵ ┻━┻','┬─┬ノ( º _ ºノ)','(๑•̀ㅂ•́)و✧','ᕙ(⇀‸↼‶)ᕗ','(ง •̀_•́)ง','( ˘▽˘)っ♨','( ^_^)o自自o(^_^ )','m(_ _)m','( •_•)>⌐■-■','✧*。٩(ˊᗜˋ*)و✧*。','⋆｡°✩','✿◡‿◡','୨୧ ‧₊˚','♪(´ε` )'];
const PRE_ETI=['Hoy','Mañana','Importante','Urgente','Recordar','Repasar','Examen','Cita','Médico','Compras','Casa','Trabajo','Familia','Cumpleaños','Vacaciones','Gimnasio','Descanso','Ideas','Objetivos','Hecho','Pendiente','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo','今日','明日','勉強','予定','大切','日本語','ひらがな','漢字','文法','休み'];
const PRE_SE=['済','合格','大吉','日記','感謝','夢','愛','福','元気','頑張って','最高','幸せ','Hecho','Repasar','Importante','Leído','Aprobado','Gracias','Muy bien','OK'];
const PRE_MP=['Repasar','Kanji','Notas','Ideas','Hoy','N5','Leer','Aquí'];
const TIPOS=[['fav','⭐','Favoritos'],['mios','📥','Míos y GIFs'],['s','🎀','Stickers'],['w','🩹','Washi'],['se','🈴','Sellos'],['et','🏷️','Etiquetas'],['no','🗒️','Notas'],['mp','🔖','Marcapáginas'],['em','😊','Emoji'],['ka','(◕‿◕)','Kaomoji']];

/* ---------- colores: [claro, principal, detalle] ---------- */
function tonos(){const l=A.TONOS.map(([n,c])=>({n,c}));if(window.Paletas)for(const p of Paletas.list()){const h=p.colors.map(c=>c.hex).filter(Boolean);if(!h.length)continue;const o=[...h].sort((a,b)=>A.lum(b)-A.lum(a)),m=o.slice(1).sort((a,b)=>sat(b)-sat(a));l.push({n:'🎨 '+p.name,c:[o[0],m[0]||A.mix(o[0],'#4a3b35',.35),m[1]||m[0]||A.mix(o[0],'#4a3b35',.55)],mia:true});}return l;}
const sat=h=>{const n=parseInt(h.slice(1),16),r=n>>16&255,g=n>>8&255,b=n&255;return Math.max(r,g,b)-Math.min(r,g,b);};
function colores(k,t){if(!t)return undefined;const[c,p,d]=t;const os=[c,p,d].sort((a,b)=>A.lum(a)-A.lum(b))[0];
  if(k==='s')return A.lum(c)<.4?[c,p,d]:[p,d,c];if(k==='w')return t;if(k==='se'||k==='ka')return[A.lum(p)<.72?p:os];if(k==='et')return[c,null,p];if(k==='no')return[c];if(k==='mp')return[p,c];return undefined;}

/* ---------- estilos de la ventana ---------- */
const css=`
#stkw{position:fixed;inset:0;z-index:2147480000;background:rgba(40,30,20,.34);display:flex;align-items:flex-end;justify-content:center;font-family:"DM Sans",-apple-system,"Helvetica Neue",sans-serif;color:#38332E;-webkit-user-select:none;user-select:none;touch-action:manipulation}
#stkw *{box-sizing:border-box}#stkw button{font:inherit;color:inherit;border:0;background:none;cursor:pointer;padding:0}
#stkw .cj{background:#FFFDF8;width:min(940px,100%);height:min(80vh,760px);border-radius:24px 24px 0 0;display:flex;flex-direction:column;overflow:hidden;box-shadow:0 -10px 40px rgba(60,45,30,.25);animation:stkup .2s ease-out}
@keyframes stkup{from{transform:translateY(40px);opacity:.4}}@media (min-width:980px) and (min-height:760px){#stkw{align-items:center}#stkw .cj{border-radius:24px}}
#stkw .ca{display:flex;align-items:center;gap:10px;padding:12px 14px 8px 18px}#stkw .ca b{font-family:"Klee One","Hiragino Sans",serif;font-size:21px;white-space:nowrap}
#stkw input[type=text],#stkw input[type=search],#stkw input[type=url],#stkw select{height:40px;border:1px solid rgba(56,51,46,.16);border-radius:12px;background:#fff;padding:0 12px;font:inherit;font-size:16px;color:inherit;outline:none;min-width:0;-webkit-user-select:text;user-select:text}
#stkw .ca input{flex:1}#stkw .x{width:44px;height:44px;border-radius:50%;background:#EDE5D8!important;font-size:18px;flex:none}
#stkw .fi{display:flex;gap:7px;padding:5px 16px;overflow-x:auto;scrollbar-width:none;flex:none;align-items:center}#stkw .fi::-webkit-scrollbar{display:none}
#stkw .ch{height:38px;padding:0 13px;border-radius:19px;background:#fff;border:1px solid rgba(56,51,46,.14);font-size:14px;font-weight:600;white-space:nowrap;flex:none;color:#5E5750}#stkw .ch.on{background:#38332E;color:#fff;border-color:#38332E}
#stkw .ch.v{background:#6F8068;color:#fff;border-color:#6F8068}#stkw .tn{width:38px;height:38px;border-radius:50%;flex:none;border:2px solid #fff!important;box-shadow:0 0 0 1px rgba(56,51,46,.18);overflow:hidden;font-size:11px!important;font-weight:700!important}#stkw .tn.on{box-shadow:0 0 0 2.5px #38332E}
#stkw .cu{flex:1;overflow-y:auto;-webkit-overflow-scrolling:touch;padding:8px 16px calc(24px + env(safe-area-inset-bottom));touch-action:pan-y;overscroll-behavior:contain}
#stkw h4{font-size:12px;letter-spacing:1.6px;text-transform:uppercase;color:#7b756d;margin:14px 0 8px;font-weight:700}
#stkw .rj{display:grid;grid-template-columns:repeat(auto-fill,minmax(86px,1fr));gap:8px}#stkw .rj.an{grid-template-columns:repeat(auto-fill,minmax(150px,1fr))}#stkw .rj.wa{grid-template-columns:repeat(auto-fill,minmax(230px,1fr))}#stkw .rj.em{grid-template-columns:repeat(auto-fill,minmax(52px,1fr))}
#stkw .ce{position:relative;background:#F8F4ED;border-radius:14px;min-height:86px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;padding:8px}#stkw .ce>button.p{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;width:100%;height:100%;min-height:70px}
#stkw .ce img{max-width:100%;max-height:76px;display:block;pointer-events:none}#stkw .wa .ce{min-height:64px}#stkw .wa .ce img{width:100%;height:34px;max-height:none}#stkw .ce small{font-size:11.5px;color:#6b655d;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#stkw .em .ce{min-height:52px;padding:2px}#stkw .em .ce>button.p{min-height:48px;font-size:31px;line-height:1}#stkw .ce:active{background:#EDE5D8}
#stkw .st{position:absolute;right:0;top:0;width:32px;height:32px;font-size:15px!important;color:#b9b0a3!important;z-index:2}#stkw .st.on{color:#C9A24D!important}
#stkw .gf{position:absolute;left:6px;top:6px;background:#38332E;color:#fff;font-size:10px;font-weight:700;border-radius:6px;padding:2px 5px}
#stkw .va{text-align:center;color:#6b655d;padding:26px 14px;line-height:1.5}#stkw .av{font-size:13px;color:#6b655d;line-height:1.45;margin:8px 0}
#stkw .di{position:absolute;inset:0;background:rgba(40,30,20,.36);display:flex;align-items:center;justify-content:center;padding:16px;z-index:5}#stkw .di>div{background:#FFFDF8;border-radius:20px;padding:20px;width:min(460px,100%);max-height:92%;overflow:auto}#stkw .di h3{margin:0 0 12px;font-size:20px}
#stkw .di label.f{display:block;font-size:13px;font-weight:700;margin:12px 0 5px;color:#5E5750}#stkw .di input[type=text],#stkw .di input[type=url]{width:100%}#stkw .ck{display:flex;gap:10px;align-items:center;font-size:15.5px;min-height:44px}#stkw .ck input{width:22px;height:22px;accent-color:#6F8068}
#stkw .fn{display:flex;gap:8px;justify-content:flex-end;margin-top:16px;flex-wrap:wrap}#stkw .bt{height:44px;padding:0 18px!important;border-radius:22px;background:#fff!important;border:1px solid rgba(56,51,46,.16)!important;font-weight:600!important}#stkw .bt.p{background:#38332E!important;color:#fff!important}
#stkw .pv{display:flex;gap:10px;flex-wrap:wrap;background:repeating-conic-gradient(#efe9df 0 25%,#fffdf8 0 50%) 0 0/18px 18px;border-radius:14px;padding:12px;justify-content:center}#stkw .pv img{height:110px;max-width:46%;object-fit:contain}
#stkw .so{outline:3px dashed #6F8068;outline-offset:-8px}
@media (max-width:520px){#stkw .cj{height:86vh}#stkw .rj{grid-template-columns:repeat(auto-fill,minmax(76px,1fr))}#stkw .ca b{font-size:18px}}`;
function estilos(){if(document.getElementById('stk-css'))return;const s=document.createElement('style');s.id='stk-css';s.textContent=css;document.head.appendChild(s);}

/* ---------- ventana ---------- */
const V=Object.assign({t:'s',e:'mezcla',cat:'',tono:-1,propio:null,b:'dentado',f:{},txt:{},car:''},lj('stk.ui',{}));
const MEZ=['kawaii','plano','acuarela','vintage','linea'];
const mezcla=id=>{let n=0;for(const c of id)n=n*31+c.charCodeAt(0)|0;return MEZ[Math.abs(n)%5];};
let W=null,O=null,Q='';
function tonoAct(){return V.propio&&V.tono===-2?V.propio:V.tono>=0?(tonos()[V.tono]||{}).c:null;}
function abrir(o){O=o||{};estilos();cerrar();Q='';if(O.tipo)V.t=O.tipo;W=document.createElement('div');W.id='stkw';W.setAttribute('role','dialog');W.setAttribute('aria-label','Elegir stickers');
  W.innerHTML=`<div class="cj"><div class="ca"><b>シール帳</b><input type="search" placeholder="Buscar: gato, café, flor…" aria-label="Buscar stickers"><button class="x" data-x="cerrar" aria-label="Cerrar">✕</button></div><div class="fi" id="stkT"></div><div class="fi" id="stkF"></div><div class="fi" id="stkC"></div><div class="cu" id="stkB"></div></div>`;
  document.body.appendChild(W);W.addEventListener('click',clic);W.addEventListener('change',cambio);for(const ev of['pointerdown','pointermove','pointerup','touchstart','wheel','keydown'])W.addEventListener(ev,e=>e.stopPropagation());
  W.querySelector('.ca input').addEventListener('input',e=>{Q=e.target.value.trim();pintar();});W.addEventListener('input',e=>{if(e.target.dataset.txt){V.txt[V.t]=e.target.value;guardaV();clearTimeout(W._t);W._t=setTimeout(cuerpo,220);}});
  W.addEventListener('dragover',e=>{if([...e.dataTransfer.types].includes('Files')){e.preventDefault();W.querySelector('.cj').classList.add('so');}});W.addEventListener('dragleave',()=>W.querySelector('.cj').classList.remove('so'));
  W.addEventListener('drop',e=>{e.preventDefault();W.querySelector('.cj').classList.remove('so');importar([...e.dataTransfer.files]);});document.addEventListener('paste',pegado);pintar();}
function cerrar(){if(W){W.remove();W=null;document.removeEventListener('paste',pegado);}}
const guardaV=()=>lg('stk.ui',V);
function pegado(e){if(!W)return;const f=[...(e.clipboardData&&e.clipboardData.files||[])].filter(x=>x.type.startsWith('image/'));if(f.length){e.preventDefault();importar(f);}}
const norm=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'');
function celda(ref,n){const w=ref.k==='w'?300:0,h=ref.k==='w'?42:0;return`<div class="ce"><button class="p" data-ref="${esc(clave(ref))}" title="${esc(n||'')}">${ref.k==='em'?`<span>${esc(ref.t)}</span>`:`<img alt="${esc(n||ref.t||'')}" loading="lazy" src="${w?A.url(ref,w,h):A.url(ref)}">`}${n&&ref.k!=='em'?`<small>${esc(n)}</small>`:''}</button>${ref.k==='em'?'':`<button class="st${esFav(ref)?' on':''}" data-fav="1" aria-label="Favorito">${esFav(ref)?'★':'☆'}</button>`}</div>`;}
function pintar(){if(!W)return;const $=s=>W.querySelector(s);$('#stkT').innerHTML=TIPOS.map(([k,e,n])=>`<button class="ch${V.t===k&&!Q?' on':''}" data-t="${k}">${k==='ka'?'':e+' '}${n}</button>`).join('');
  let f='';const op=(l,v,a)=>l.map(([k,n])=>`<button class="ch${v===k?' on':''}" data-${a}="${k}">${n}</button>`).join('');
  if(V.t==='s'||Q)f=op([['mezcla','Mezcla'],...A.ESTILOS],V.e,'e');
  else if(V.t==='w')f=op([['recto','Borde recto'],['dentado','Borde dentado'],['rasgado','Borde rasgado']],V.b,'b');
  else if(V.t==='se'||V.t==='et'||V.t==='mp')f=`<input type="text" data-txt="1" maxlength="26" placeholder="Escribe tu texto" value="${esc(V.txt[V.t]||'')}" style="flex:1 0 180px">`+(V.t==='mp'?PRE_MP:V.t==='se'?PRE_SE:PRE_ETI).map(t=>`<button class="ch" data-pre="${esc(t)}">${esc(t)}</button>`).join('');
  $('#stkF').innerHTML=f;$('#stkF').style.display=f?'':'none';
  const col=Q||['s','w','se','et','no','mp','ka'].includes(V.t);$('#stkC').style.display=col?'':'none';
  if(col){const tt=tonos();$('#stkC').innerHTML=`<button class="ch${V.tono===-1?' on':''}" data-tn="-1">${V.t==='w'?'Colores variados':'Color original'}</button>`+tt.map((t,i)=>`<button class="tn${V.tono===i?' on':''}" data-tn="${i}" title="${esc(t.n)}" aria-label="${esc(t.n)}" style="background:linear-gradient(135deg,${t.c[0]} 0 38%,${t.c[1]} 38% 70%,${t.c[2]} 70%)"></button>`).join('')+`<button class="ch${V.tono===-2?' on':''}" data-tn="-2">🎨 A mi gusto</button>`;}
  cuerpo();}
async function cuerpo(){if(!W)return;const B=W.querySelector('#stkB'),t=tonoAct();let h='';const C=k=>{const c=colores(k,t);return c?{c}:{};};
  if(Q){const q=norm(Q);const l=Object.values(A.MOT).filter(m=>norm(m.n+' '+m.id+' '+(A.CATS.find(c=>c[0]===m.cat)||[])[2]).includes(q));const w=Object.values(A.WASHI).filter(x=>norm(x.n).includes(q));const m=(await mios()).filter(x=>norm(x.nombre+' '+x.carpeta).includes(q));
    if(m.length)h+='<h4>Míos</h4><div class="rj">'+(await celdasMias(m))+'</div>';
    if(l.length)h+='<h4>Stickers</h4><div class="rj">'+l.map(m=>celda({k:'s',id:m.id,e:V.e==='mezcla'?mezcla(m.id):V.e,...C('s')},m.n)).join('')+'</div>';
    if(w.length)h+='<h4>Washi tape</h4><div class="rj wa">'+w.map((x,i)=>celda({k:'w',id:x.id,b:V.b,c:t||A.TONOS[i%8][1]},x.n)).join('')+'</div>';
    if(!h)h='<div class="va">No encuentro nada con esa palabra.<br>Prueba con otra o impórtalo en «Míos y GIFs».</div>';}
  else if(V.t==='s'){for(const[k,e,n]of A.CATS){h+=`<h4>${e} ${n}</h4><div class="rj">`+Object.values(A.MOT).filter(m=>m.cat===k).map(m=>celda({k:'s',id:m.id,e:V.e==='mezcla'?mezcla(m.id):V.e,...C('s')},m.n)).join('')+'</div>';}}
  else if(V.t==='w')h='<div class="rj wa">'+Object.values(A.WASHI).map((x,i)=>celda({k:'w',id:x.id,b:V.b,c:t||A.TONOS[i%A.TONOS.length][1]},x.n)).join('')+'</div>';
  else if(V.t==='se'){const tx=V.txt.se||'',d=new Date(),me=d.toLocaleDateString('es-ES',{month:'short'}).replace('.','').toUpperCase(),dd=String(d.getDate()).padStart(2,'0'),aa=String(d.getFullYear()).slice(2);const c=colores('se',t)||['#c8473b'];
    h='<h4>Con tu texto</h4><div class="rj an">'+A.SELLO_F.map(([f,n])=>celda(f==='fecha'?{k:'se',f,t:`${dd} ${me} ${aa}`,t2:tx||'Hecho',t3:'済',c}:f==='matasellos'?{k:'se',f,t:tx||'Correo',t2:`${dd}·${String(d.getMonth()+1).padStart(2,'0')}·${aa}`,c}:{k:'se',f,t:tx||'済',c},n)).join('')+'</div><h4>Preparados</h4><div class="rj an">'+PRE_SE.map((p,i)=>celda({k:'se',f:/[a-z]/i.test(p)?['rect','ovalado','circulo'][i%3]:['hanko','cuadrado','circulo'][i%3],t:p,c:t?c:[['#c8473b','#3e6aa8','#5f7f58','#8d5b9a'][i%4]]},p)).join('')+'</div>';}
  else if(V.t==='et'){const tx=V.txt.et||'Importante';h='<h4>Elige la forma</h4><div class="rj an">'+A.ETI_F.map(([f,n],i)=>celda({k:'et',f,t:tx,c:colores('et',t||A.TONOS[i%8][1])},n)).join('')+'</div>';}
  else if(V.t==='no'){const cs=t?[t[0]]:['#fbe7a1','#fbd3da','#cfe6f3','#d9ead0','#e6dcf2','#fbdcbd'];h=cs.map(c=>'<div class="rj an" style="margin-bottom:10px">'+A.NOTA_F.map(([f,n])=>celda({k:'no',f,c:[c]},n)).join('')+'</div>').join('');}
  else if(V.t==='mp'){const tx=V.txt.mp||'';h=(t?[t]:A.TONOS.slice(0,6).map(x=>x[1])).map(q=>'<div class="rj" style="margin-bottom:10px">'+A.MARCA_F.map(([f,n])=>celda({k:'mp',f,t:tx,c:colores('mp',q)},n)).join('')+'</div>').join('');}
  else if(V.t==='em')h=EMO.map(([n,s])=>`<h4>${n}</h4><div class="rj em">${seg(s).map(e=>celda({k:'em',t:e})).join('')}</div>`).join('');
  else if(V.t==='ka')h='<div class="rj an">'+KAO.map(k=>celda({k:'ka',t:k,...C('ka')})).join('')+'</div>';
  else if(V.t==='fav'){const f=lj('stk.fav',[]),r=lj('stk.rec',[]);const vv=async l=>{let s='';for(const x of l)s+=x.k==='mio'?await celdasMias([await get(x.id)].filter(Boolean)):celda(x);return s;};h=(f.length?'<h4>⭐ Favoritos</h4><div class="rj an">'+await vv(f)+'</div>':'<div class="va">Toca la estrellita ☆ de un sticker para tenerlo siempre aquí.</div>')+(r.length?'<h4>🕘 Usados hace poco</h4><div class="rj an">'+await vv(r)+'</div>':'');}
  else if(V.t==='mios'){const l=await mios(true),cs=[...new Set(l.map(x=>x.carpeta).filter(Boolean))].sort();
    h=`<div class="fi" style="padding:2px 0 8px;flex-wrap:wrap"><button class="ch v" data-x="archivo">📁 Desde este aparato</button><button class="ch v" data-x="enlace">🔗 Por enlace</button><button class="ch v" data-x="pegar">📋 Pegar</button></div>`+(cs.length?`<div class="fi" style="padding:0 0 8px"><button class="ch${!V.car?' on':''}" data-car="">Todos</button><button class="ch${V.car==='gif:'?' on':''}" data-car="gif:">GIFs</button>${cs.map(c=>`<button class="ch${V.car===c?' on':''}" data-car="${esc(c)}">📂 ${esc(c)}</button>`).join('')}</div>`:'');
    const ll=l.filter(x=>!V.car||(V.car==='gif:'?x.gif:x.carpeta===V.car));h+=ll.length?'<div class="rj an">'+await celdasMias(ll,true)+'</div>':'<div class="va"><span style="font-size:34px">📥</span><br>Aquí van tus stickers, fotos recortadas y GIFs.<br>Añádelos desde el iPad (Fototeca o Archivos), el ordenador o con un enlace.</div>';}
  if(W&&B.isConnected){const y=B.dataset.t===V.t+Q?B.scrollTop:0;B.innerHTML=h;B.dataset.t=V.t+Q;B.scrollTop=y;}}
async function celdasMias(l,menu){let s='';for(const r of l){const u=await urlDe(r.id),ref={k:'mio',id:r.id};s+=`<div class="ce">${r.gif?'<span class="gf">GIF</span>':''}<button class="p" data-ref="${esc(clave(ref))}">${u?`<img alt="${esc(r.nombre)}" src="${u}">`:'<small>En tu otro aparato</small>'}<small>${esc(r.nombre)}</small></button><button class="st${!menu&&esFav(ref)?' on':''}" data-${menu?'men':'fav'}="${r.id}" aria-label="${menu?'Opciones':'Favorito'}" style="${menu?'font-size:20px!important;color:#5E5750!important':''}">${menu?'⋯':esFav(ref)?'★':'☆'}</button></div>`;}return s;}
async function clic(e){if(e.target===W)return cerrar();const b=e.target.closest('button');if(!b||b.closest('.di'))return;const d=b.dataset;
  if(d.x==='cerrar')return cerrar();if(d.x==='archivo')return archivo();if(d.x==='enlace')return dEnlace();if(d.x==='pegar')return pegar();if(d.men)return dMenu(d.men);
  if(d.fav!==undefined){const p=b.parentNode.querySelector('[data-ref]'),on=favorito(JSON.parse(p.dataset.ref));b.classList.toggle('on',on);b.textContent=on?'★':'☆';return;}
  if(d.ref){const ref=JSON.parse(d.ref);reciente(ref);if(!O.seguir)cerrar();const f=O.alElegir;if(!f)return;
    if(ref.k==='mio'){const r=await get(ref.id);if(!r)return;const k=Math.min(1,(r.gif?300:260)/Math.max(r.w,r.h)*1),m=Math.max(r.w,r.h)<200?Math.min(2,200/Math.max(r.w,r.h)):k;f({mio:r,w:Math.round(r.w*m),h:Math.round(r.h*m)});}
    else{const[w,h]=A.tam(ref);f({ref,w,h});}return;}
  if(d.tn==='-2'){return dColor();}
  if(d.t){V.t=d.t;Q='';W.querySelector('.ca input').value='';}else if(d.e)V.e=d.e;else if(d.b)V.b=d.b;else if(d.tn!==undefined)V.tono=+d.tn;else if(d.pre!==undefined)V.txt[V.t]=d.pre;else if(d.car!==undefined)V.car=d.car;else return;
  guardaV();const s=b.parentNode.scrollLeft,id=b.parentNode.id;pintar();if(id&&W.querySelector('#'+id))W.querySelector('#'+id).scrollLeft=s;}
function cambio(){}
function dialogo(html){const d=document.createElement('div');d.className='di';d.innerHTML=`<div>${html}</div>`;W.appendChild(d);d.addEventListener('click',e=>{if(e.target===d||e.target.closest('[data-no]'))d.remove();});return d;}
const aviso=(t)=>{if(O&&O.aviso)O.aviso(t);else alert(t);};
function dColor(){const c=V.propio||tonoAct()||A.TONOS[1][1];const d=dialogo(`<h3>🎨 Color a mi gusto</h3><div style="display:flex;gap:16px;justify-content:center">${['Claro','Principal','Detalle'].map((n,i)=>`<label class="f" style="text-align:center">${n}<br><input type="color" value="${c[i]}" style="width:74px;height:60px;border:0;background:none;margin-top:6px"></label>`).join('')}</div><p class="av">También te salen aquí las paletas que creas en Colorear, Lettering o Mi Libreta.</p><div class="fn"><button class="bt" data-no>Cancelar</button><button class="bt p" data-ok>Usar</button></div>`);
  d.querySelector('[data-ok]').onclick=()=>{V.propio=[...d.querySelectorAll('input')].map(i=>i.value);V.tono=-2;guardaV();d.remove();pintar();};}
function archivo(){const i=document.createElement('input');i.type='file';i.accept='image/*,.gif,.webp,.svg';i.multiple=true;i.style.cssText='position:fixed;left:-99px;width:1px;opacity:0';document.body.appendChild(i);i.onchange=()=>{const f=[...i.files];i.remove();if(f.length)importar(f);};i.click();}
async function pegar(){try{const l=await navigator.clipboard.read();const f=[];for(const it of l){const t=it.types.find(x=>x==='image/gif')||it.types.find(x=>x.startsWith('image/'));if(t)f.push(new File([await it.getType(t)],'Pegado',{type:t}));}if(f.length)return importar(f);
    const x=l.find(it=>it.types.includes('text/plain'));if(x){const s=(await(await x.getType('text/plain')).text()).trim();if(/^https?:\/\//i.test(s))return dEnlace(s);}aviso('No hay ninguna imagen copiada. Mantén el dedo sobre la imagen y toca «Copiar».');}catch(e){aviso('No he podido leer lo copiado. Toca «Pegar» cuando el iPad te lo pregunte, o usa «Desde este aparato».');}}
function dEnlace(s=''){const d=dialogo(`<h3>🔗 Añadir por enlace</h3><label class="f">Dirección de la imagen o del GIF</label><input type="url" value="${esc(s)}" placeholder="https://…" autocapitalize="off"><p class="av">Vale el enlace de una imagen, de un GIF o de una página de Giphy. Se guarda una copia, así funciona sin internet. Si la web no deja cogerla, lo intento a través de images.weserv.nl, que solo recibe esa dirección.</p><p class="av" data-er style="color:#A65E55"></p><div class="fn"><button class="bt" data-no>Cancelar</button><button class="bt p" data-ok>Traer imagen</button></div>`);
  const i=d.querySelector('input'),ok=d.querySelector('[data-ok]');setTimeout(()=>i.focus(),60);ok.onclick=async()=>{ok.disabled=true;ok.textContent='Trayendo…';d.querySelector('[data-er]').textContent='';try{const b=await deEnlace(i.value);d.remove();importar([new File([b],nombreDe(i.value),{type:b.type})]);}catch(e){d.querySelector('[data-er]').textContent=e.message;ok.disabled=false;ok.textContent='Traer imagen';}};}
const nombreDe=u=>{try{const p=decodeURIComponent(new URL(u).pathname.split('/').pop()||'').replace(/\.[a-z0-9]+$/i,'');return p&&!/^giphy$/i.test(p)?p.slice(0,40):'Del enlace';}catch(e){return'Del enlace';}};
async function importar(fs){if(!W)return;fs=fs.filter(f=>/^image\//.test(f.type)||/\.(gif|png|jpe?g|webp|svg|heic|heif)$/i.test(f.name));if(!fs.length)return aviso('Eso no es una imagen ni un GIF');
  const l=await mios(),cs=[...new Set(l.map(x=>x.carpeta).filter(Boolean))],anim=[];for(const f of fs)anim.push(await esAnimada(f));const quietas=anim.some(a=>!a),peso=fs.reduce((a,f,i)=>a+(anim[i]?f.size:0),0);
  const d=dialogo(`<h3>${fs.length===1?'Nuevo sticker':fs.length+' stickers nuevos'}</h3><div class="pv">Preparando…</div>${fs.length===1?`<label class="f">Nombre</label><input type="text" data-n value="${esc(fs[0].name.replace(/\.[^.]+$/,'')||'Sticker')}">`:''}<label class="f">Carpeta (opcional)</label><input type="text" data-c list="stkcs" value="${esc(V.car&&V.car!=='gif:'?V.car:'')}" placeholder="Ej. Navidad, japonés, memes…"><datalist id="stkcs">${cs.map(c=>`<option value="${esc(c)}">`).join('')}</datalist>
    ${quietas?'<label class="ck"><input type="checkbox" data-fo> Quitar el fondo liso</label><label class="ck"><input type="checkbox" data-bo> Borde blanco de pegatina</label>':''}${peso>AVISO_GIF?`<p class="av">⚠️ Los GIFs pesan ${(peso/1048576).toFixed(1).replace('.',',')} MB. Ocuparán ese espacio en cada aparato.</p>`:''}<p class="av" data-er style="color:#A65E55"></p><div class="fn"><button class="bt" data-no>Cancelar</button><button class="bt p" data-ok>Guardar</button></div>`);
  let pr=[],tok=0;const er=d.querySelector('[data-er]');const prep=async()=>{const t=++tok,o={fondo:!!(d.querySelector('[data-fo]')||{}).checked,borde:!!(d.querySelector('[data-bo]')||{}).checked};const r=[];er.textContent='';for(const f of fs){try{const p=await preparar(f,o);p.n=f.name.replace(/\.[^.]+$/,'');r.push(p);}catch(e){er.textContent=e.message==='imagen'?`No he podido abrir «${f.name}»`:e.message;}}if(t!==tok)return;pr=r;const pv=d.querySelector('.pv');pv.querySelectorAll('img').forEach(i=>URL.revokeObjectURL(i.src));pv.innerHTML='';for(const p of r.slice(0,6)){const i=new Image();i.src=URL.createObjectURL(p.blob);i.alt='';pv.appendChild(i);}if(r.length>6)pv.insertAdjacentHTML('beforeend',`<small style="align-self:center">y ${r.length-6} más</small>`);};
  let pend=prep();d.querySelectorAll('.ck input').forEach(i=>i.onchange=()=>pend=prep());
  d.querySelector('[data-ok]').onclick=async e=>{e.target.disabled=true;await pend;if(!pr.length){e.target.disabled=false;return;}const c=d.querySelector('[data-c]').value.trim(),n=(d.querySelector('[data-n]')||{}).value;try{for(const p of pr)await guardar(p,n||p.n,c);}catch(x){er.textContent='No se ha podido guardar. Puede que falte espacio en el aparato.';e.target.disabled=false;return;}
    d.remove();V.t='mios';V.car=c||'';Q='';guardaV();pintar();if(O.alCambiar)O.alCambiar();};}
async function dMenu(id){const r=await get(id);if(!r)return;const fav=esFav({k:'mio',id});const d=dialogo(`<h3>${esc(r.nombre)}</h3><p class="av">${r.w}×${r.h} · ${(r.peso/1024>1024?(r.peso/1048576).toFixed(1).replace('.',',')+' MB':Math.max(1,Math.round(r.peso/1024))+' KB')}</p><label class="f">Nombre</label><input type="text" data-n value="${esc(r.nombre)}"><label class="f">Carpeta</label><input type="text" data-c value="${esc(r.carpeta)}"><div class="fn"><button class="bt" data-b style="color:#A65E55!important">🗑 A la papelera</button><button class="bt" data-f>${fav?'★ Quitar favorito':'☆ Favorito'}</button><button class="bt p" data-ok>Guardar</button></div>`);
  d.querySelector('[data-ok]').onclick=async()=>{r.nombre=d.querySelector('[data-n]').value.trim()||r.nombre;r.carpeta=d.querySelector('[data-c]').value.trim();await escribir('col',r);d.remove();pintar();};
  d.querySelector('[data-f]').onclick=()=>{favorito({k:'mio',id});d.remove();pintar();};
  d.querySelector('[data-b]').onclick=async()=>{await aBasura(id);d.remove();pintar();if(O.alCambiar)O.alCambiar();};}

/* ---------- ayuda para las apps ---------- */
async function dibujar(x,ref,X,Y,w,h){const i=await cargar(A.url(ref,w,h));x.drawImage(i,X,Y,w,h);}
/* cambia los colores de una pegatina ya colocada */
function recolorear(ref,t){const c=colores(ref.k,t);const n=Object.assign({},ref);if(c)n.c=c;else delete n.c;return n;}
function delDia(d=new Date()){const l=Object.keys(A.MOT).filter(k=>!['formas','marcos'].includes(A.MOT[k].cat)),n=Math.floor(new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime()/864e5);const nav=d.getMonth()===11&&d.getDate()>=20?['arbolnavidad','calcetin','muneco','regalo','copo','vela']:null;const id=nav?nav[n%nav.length]:l[(n*37)%l.length];return{k:'s',id,e:MEZ[n%3]};}
window.Stk={abrir,cerrar,get,mios,urlDe,urlFija,congelar,leer,todos,escribir,quitar,aBasura,restaurar,preparar,guardar,deEnlace,dibujar,cargar,recolorear,colores,tonos,delDia,url:A.url,tam:A.tam};
})();
