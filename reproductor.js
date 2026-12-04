/* =========================================================
   reproductor.js — Mini reproductor común de Mi Agenda
   Hace sonar enlaces de YouTube, Apple Music y Apple Podcasts DENTRO de la app
   (sin saltar a otra app) y deja elegir canciones y podcasts de Mi Música.

   Uso:  <script src="reproductor.js" data-boton="si"></script>
     data-boton="si"     → muestra el botón flotante 🎵 (se puede arrastrar)
     data-abajo="90"     → distancia inicial del botón al borde de abajo (px)
     data-interceptar="si" → los enlaces <a> de YouTube/Apple Music suenan aquí
   Desde el código:  Repro.play(titulo, url)  ·  Repro.puede(url)  ·  Repro.abrirMiMusica()
   ========================================================= */
(function(){
'use strict';
if(window.Repro)return;
var SCRIPT=document.currentScript||{};
var OPC={
  boton:(SCRIPT.getAttribute&&SCRIPT.getAttribute('data-boton'))==='si',
  abajo:Number(SCRIPT.getAttribute&&SCRIPT.getAttribute('data-abajo'))||90,
  interceptar:(SCRIPT.getAttribute&&SCRIPT.getAttribute('data-interceptar'))==='si'
};
var POS_KEY='repro.boton.pos';
var Z=2147481500;

/* ---------- enlaces que se pueden reproducir ---------- */
function analizar(raw){
  var u;try{u=new URL(String(raw||'').trim())}catch(e){return null}
  var h=u.hostname.replace(/^www\.|^m\./,'');
  if(/(^|\.)youtube\.com$|^youtu\.be$|^youtube-nocookie\.com$/.test(h)){
    var v=u.searchParams.get('v'),list=u.searchParams.get('list');
    if(h==='youtu.be')v=u.pathname.slice(1).split('/')[0];
    var m=u.pathname.match(/\/(shorts|embed|live|v)\/([\w-]{6,})/);if(m)v=m[2];
    var q='autoplay=1&playsinline=1&rel=0&enablejsapi=1&origin='+encodeURIComponent(location.origin);
    if(v)return{pf:'YouTube',src:'https://www.youtube-nocookie.com/embed/'+v+'?'+q+(list?'&list='+list:''),alto:210,yt:true,vid:v,list:list,q:q,portada:'https://i.ytimg.com/vi/'+v+'/mqdefault.jpg'};
    if(list)return{pf:'YouTube',src:'https://www.youtube-nocookie.com/embed/videoseries?list='+list+'&'+q,alto:210,yt:true};
    return null;
  }
  if(/(^|\.)podcasts\.apple\.com$/.test(h)){
    var ep=u.searchParams.get('i');
    return{pf:'Apple Podcasts',src:'https://embed.podcasts.apple.com'+u.pathname+(ep?'?i='+ep:''),alto:ep?175:450};
  }
  if(/(^|\.)music\.apple\.com$|itunes\.apple\.com$/.test(h)){
    var p=u.pathname.split('/').filter(Boolean),i=u.searchParams.get('i');
    var cancion=!!i||p[1]==='song';
    return{pf:'Apple Music',src:'https://embed.music.apple.com'+u.pathname+(i?'?i='+i:''),alto:cancion?175:450};
  }
  return null;
}

/* ---------- estilos ---------- */
var css=''+
'#repro-p{position:fixed;left:10px;right:10px;bottom:calc(10px + env(safe-area-inset-bottom));z-index:'+Z+';max-width:560px;margin:0 auto;background:#fffdf9;color:#3b3340;border:1px solid rgba(0,0,0,.1);border-radius:18px;box-shadow:0 12px 34px -8px rgba(40,30,40,.35);overflow:hidden;display:none;font:15px/1.35 -apple-system,system-ui,sans-serif}'+
'#repro-p.ver{display:block}'+
'#repro-p .rb{display:flex;align-items:center;gap:6px;padding:8px 10px}'+
'#repro-p .rc{width:40px;height:40px;border-radius:9px;background:#f1e9e1;flex:none;display:grid;place-items:center;font-size:19px;overflow:hidden}'+
'#repro-p .rc img{width:100%;height:100%;object-fit:cover}'+
'#repro-p .rt{flex:1;min-width:0}'+
'#repro-p .rt b{display:block;font-size:14.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
'#repro-p .rt small{display:block;font-size:12px;opacity:.65;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
'#repro-p button,#repro-p a.rbt{border:0;background:none;min-width:36px;height:36px;border-radius:10px;font-size:17px;color:inherit;text-decoration:none;display:inline-grid;place-items:center;padding:0 6px;cursor:pointer;flex:none}'+
'#repro-p button:active,#repro-p a.rbt:active{background:#f1e9e1}'+
'#repro-p .rs{height:var(--rh,200px);background:#111;transition:height .25s}'+
'#repro-p.min{left:-10000px!important;right:auto!important;width:320px;opacity:0;pointer-events:none}'+
'#repro-p iframe{width:100%;height:100%;border:0;display:block}'+
'#repro-p .rf{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 12px;font-size:12px;border-top:1px solid rgba(0,0,0,.07)}'+
'#repro-p.min .rf{display:none}'+
'#repro-p .rf a{color:#b0587a}'+
'#repro-b{position:fixed;right:14px;z-index:'+(Z-1)+';width:48px;height:48px;border-radius:50%;border:1px solid rgba(0,0,0,.08);background:#fff;box-shadow:0 6px 18px -6px rgba(0,0,0,.35);font-size:22px;display:grid;place-items:center;padding:0;cursor:pointer;touch-action:none;-webkit-user-select:none;user-select:none}'+
'#repro-b.oculto{display:none}'+
'#repro-b.suena{background:#c99a4b;color:#fff;animation:repro-lat 1.6s ease-in-out infinite}'+
'@keyframes repro-lat{0%,100%{transform:scale(1)}50%{transform:scale(1.08)}}'+
'#repro-o{position:fixed;inset:0;z-index:'+(Z+1)+';background:rgba(40,30,40,.35);display:flex;align-items:flex-end;justify-content:center;font:15px/1.4 -apple-system,system-ui,sans-serif;color:#3b3340}'+
'@media (min-width:700px){#repro-o{align-items:center;padding:20px}}'+
'#repro-o .rk{background:#fffdf9;width:100%;max-width:520px;max-height:85vh;display:flex;flex-direction:column;border-radius:22px 22px 0 0;padding:16px 16px calc(14px + env(safe-area-inset-bottom));box-shadow:0 20px 50px -10px rgba(0,0,0,.35)}'+
'@media (min-width:700px){#repro-o .rk{border-radius:22px}}'+
'#repro-o h3{margin:0 0 10px;font-size:20px;display:flex;align-items:center;gap:8px}'+
'#repro-o h3 span{flex:1}'+
'#repro-o .rx{border:0;background:#f1e9e1;border-radius:10px;width:34px;height:34px;font-size:16px;cursor:pointer}'+
'#repro-o input{width:100%;box-sizing:border-box;border:1px solid #e6dcd4;border-radius:12px;padding:10px 12px;font:inherit;margin-bottom:8px;background:#fff}'+
'#repro-o .rl{display:flex;gap:6px;overflow-x:auto;padding-bottom:8px;-webkit-overflow-scrolling:touch}'+
'#repro-o .rl button{flex:none;border:1px solid #e6dcd4;background:#fff;border-radius:999px;padding:6px 12px;font:inherit;font-size:13.5px;cursor:pointer;white-space:nowrap}'+
'#repro-o .rl button.on{background:#3b3340;color:#fff;border-color:#3b3340}'+
'#repro-o .ri{overflow:auto;flex:1;min-height:120px}'+
'#repro-o .rr{display:flex;align-items:center;gap:10px;padding:8px 4px;border-bottom:1px solid #f0e8e1;cursor:pointer}'+
'#repro-o .rr:active{background:#f7f0ea}'+
'#repro-o .rr .rc{width:42px;height:42px;border-radius:9px;background:#f1e9e1;flex:none;display:grid;place-items:center;overflow:hidden;font-size:19px}'+
'#repro-o .rr .rc img{width:100%;height:100%;object-fit:cover}'+
'#repro-o .rr .rt{flex:1;min-width:0}'+
'#repro-o .rr b{display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;font-size:14.5px}'+
'#repro-o .rr small{opacity:.6;font-size:12px}'+
'#repro-o .rv{text-align:center;opacity:.65;padding:26px 10px}'+
'#repro-o .rtodo{border:0;background:#3b3340;color:#fff;border-radius:12px;padding:10px;font:inherit;font-weight:600;cursor:pointer;margin-top:10px}'+
/* podcasts */
'#repro-p .rs.pod{background:#fbf6f0}'+
'#repro-p .pu{padding:8px 14px;display:flex;flex-direction:column;gap:4px;height:100%;justify-content:center;box-sizing:border-box}'+
'#repro-p .pu input[type=range]{width:100%;margin:0;accent-color:#3b3340}'+
'#repro-p .pu .pt{display:flex;justify-content:space-between;font-size:11.5px;opacity:.6;font-variant-numeric:tabular-nums}'+
'#repro-p .pu .pc{display:flex;align-items:center;justify-content:center;gap:8px}'+
'#repro-p .pu .pc button{font-size:13px;font-weight:700;min-width:46px}'+
'#repro-p .pu .pc .pg{width:50px;height:50px;border-radius:50%;background:#3b3340;color:#fff;font-size:19px}'+
'#repro-p .pu .pc .po{font-size:12px;font-weight:600;background:#f1e9e1;height:32px;padding:0 9px}'+
'#repro-p .pu .pc .po.on{background:#f3e2bd}'+
'#repro-o .rm{display:flex;background:#f1e9e1;border-radius:999px;padding:3px;margin-bottom:10px}'+
'#repro-o .rm button{flex:1;border:0;background:none;border-radius:999px;padding:7px;font:inherit;font-weight:600;font-size:14px;cursor:pointer;color:#6b6070}'+
'#repro-o .rm button.on{background:#fff;color:#3b3340;box-shadow:0 1px 4px rgba(0,0,0,.12)}'+
'#repro-o .rh{font-weight:700;font-size:13px;opacity:.7;margin:12px 4px 2px;text-transform:uppercase;letter-spacing:.4px}'+
'#repro-o .rbar{height:3px;border-radius:3px;background:#f1e9e1;margin-top:4px;overflow:hidden}'+
'#repro-o .rbar i{display:block;height:100%;background:#c99a4b}';

function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]})}

/* ---------- estado ---------- */
var COLA=[],POS=0,P,B;

function montar(){
  if(P)return;
  var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
  P=document.createElement('div');P.id='repro-p';
  P.innerHTML='<div class="rb"><div class="rc" id="repro-c">🎵</div><div class="rt"><b id="repro-t"></b><small id="repro-s"></small></div>'+
    '<button id="repro-ant" title="Anterior">⏮</button><button id="repro-sig" title="Siguiente">⏭</button>'+
    '<button id="repro-min" title="Plegar">▾</button><button id="repro-x" title="Cerrar">✕</button></div>'+
    '<div class="rs" id="repro-st"></div>'+
    '<div class="rf"><span id="repro-q"></span><a id="repro-a" target="_blank" rel="noopener">Abrir ↗</a></div>';
  document.body.appendChild(P);
  P.querySelector('#repro-x').onclick=cerrar;
  P.querySelector('#repro-min').onclick=plegar;
  P.querySelector('#repro-ant').onclick=function(){if(POS>0){if(enRun(POS-1))ytCmd('previousVideo');else{POS--;cargar()}}};
  P.querySelector('#repro-sig').onclick=function(){if(POS<COLA.length-1){if(enRun(POS+1))ytCmd('nextVideo');else{POS++;cargar()}}};
  botonFlotante();
}

function botonFlotante(){
  B=document.createElement('button');B.id='repro-b';B.type='button';B.title='Música y podcasts';B.textContent='🎵';
  var pos=null;try{pos=JSON.parse(localStorage.getItem(POS_KEY)||'null')}catch(e){}
  function colocar(x,y){
    x=Math.max(6,Math.min(innerWidth-54,x));y=Math.max(6,Math.min(innerHeight-54,y));
    B.style.left=x+'px';B.style.top=y+'px';B.style.right='auto';B.style.bottom='auto';
  }
  if(!OPC.boton)B.classList.add('oculto');
  if(pos)colocar(pos.x*innerWidth,pos.y*innerHeight);
  else{B.style.bottom='calc('+OPC.abajo+'px + env(safe-area-inset-bottom))'}
  document.body.appendChild(B);
  /* arrastrar para moverlo; tocar para abrir */
  var ini=null,movido=false;
  B.addEventListener('pointerdown',function(e){var r=B.getBoundingClientRect();ini={x:e.clientX,y:e.clientY,dx:e.clientX-r.left,dy:e.clientY-r.top};movido=false;try{B.setPointerCapture(e.pointerId)}catch(x){}});
  B.addEventListener('pointermove',function(e){if(!ini)return;if(!movido&&Math.hypot(e.clientX-ini.x,e.clientY-ini.y)<8)return;movido=true;colocar(e.clientX-ini.dx,e.clientY-ini.dy)});
  B.addEventListener('pointerup',function(){if(!ini)return;ini=null;
    if(movido){var r=B.getBoundingClientRect();try{localStorage.setItem(POS_KEY,JSON.stringify({x:r.left/innerWidth,y:r.top/innerHeight}))}catch(e){}}
    else if(P&&P.classList.contains('ver')&&P.classList.contains('min'))desplegar();
    else abrirMiMusica()});
  B.addEventListener('pointercancel',function(){ini=null});
  addEventListener('resize',function(){var r=B.getBoundingClientRect();if(B.style.left)colocar(r.left,r.top)});
}

/* ---------- reproducir ---------- */
function play(titulo,url,extra){
  var a=analizar(url);if(!a)return false;
  montar();
  COLA=[{titulo:titulo,url:url,artista:extra&&extra.artista,portada:extra&&extra.portada}];POS=0;cargar();
  return true;
}
function playCola(lista,pos){
  lista=(lista||[]).filter(function(x){return analizar(x.url)});
  if(!lista.length)return false;
  montar();COLA=lista;POS=Math.max(0,Math.min(pos||0,lista.length-1));cargar();return true;
}
function cargar(){
  pararAudio();
  var it=COLA[POS];if(!it)return;
  if(it.tipo==='pod')return cargarPod(it);
  P.querySelector('#repro-st').classList.remove('pod');
  var a=analizar(it.url);if(!a)return;
  P.classList.add('ver');P.classList.remove('min');P.querySelector('#repro-min').textContent='▾';if(B){B.classList.remove('suena');B.textContent='🎵'}
  P.style.setProperty('--rh',Math.min(a.alto,Math.round(innerHeight*.5))+'px');
  var cov=it.portada||a.portada;
  P.querySelector('#repro-c').innerHTML=cov?'<img src="'+esc(cov)+'" alt="" onerror="this.remove()">':'🎵';
  P.querySelector('#repro-t').textContent=it.titulo||'Mi canción';
  P.querySelector('#repro-s').textContent=[it.artista,a.pf].filter(Boolean).join(' · ');
  var ab=P.querySelector('#repro-a');ab.href=it.url;ab.textContent='Abrir en '+a.pf+' ↗';
  P.querySelector('#repro-q').textContent=COLA.length>1?(POS+1)+' de '+COLA.length:(a.pf==='Apple Music'?'Con tu sesión de Apple Music suena entera':'');
  P.querySelector('#repro-ant').style.display=COLA.length>1?'':'none';
  P.querySelector('#repro-sig').style.display=COLA.length>1?'':'none';
  var st=P.querySelector('#repro-st');st.innerHTML='';
  var src=a.src;RUN=null;
  if(a.yt&&a.vid&&!a.list){
    /* las canciones de YouTube que vienen seguidas en la cola van en una sola lista:
       así YouTube las toca una detrás de otra (el iPad no deja arrancar un reproductor nuevo solo) */
    var ids=[a.vid];
    for(var k=POS+1;k<COLA.length&&ids.length<150;k++){var b=analizar(COLA[k].url);if(!b||!b.yt||!b.vid||b.list)break;ids.push(b.vid)}
    RUN={ini:POS,n:ids.length};
    if(ids.length>1)src='https://www.youtube-nocookie.com/embed/'+a.vid+'?'+a.q+'&playlist='+ids.slice(1).join(',');
  }
  var f=document.createElement('iframe');f.id='repro-f';f.src=src;
  f.setAttribute('allow','autoplay *; encrypted-media *; fullscreen *; picture-in-picture; clipboard-write');
  f.setAttribute('allowfullscreen','');
  f.setAttribute('sandbox','allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation allow-presentation');
  f.setAttribute('referrerpolicy','strict-origin-when-cross-origin');
  if(a.yt)f.addEventListener('load',function(){escuchar(f)});
  st.appendChild(f);
  if(B)B.classList.add('oculto');
}
/* datos de la canción en la barra, sin recargar el reproductor */
function pintarInfo(){
  var it=COLA[POS];if(!it||!P)return;var a=analizar(it.url)||{};
  var cov=it.portada||a.portada;
  P.querySelector('#repro-c').innerHTML=cov?'<img src="'+esc(cov)+'" alt="" onerror="this.remove()">':'🎵';
  P.querySelector('#repro-t').textContent=it.titulo||'Mi canción';
  P.querySelector('#repro-s').textContent=[it.artista,a.pf].filter(Boolean).join(' · ');
  var ab=P.querySelector('#repro-a');ab.href=it.url;
  if(COLA.length>1)P.querySelector('#repro-q').textContent=(POS+1)+' de '+COLA.length;
  if(B)B.title=(it.titulo||'Música')+' — toca para ver el reproductor';
}
function plegar(){if(!P)return;P.classList.add('min');if(B){B.classList.remove('oculto');B.classList.add('suena');B.textContent='♫'}}
function desplegar(){if(!P)return;P.classList.remove('min');P.querySelector('#repro-min').textContent='▾';if(B){B.classList.add('oculto');B.classList.remove('suena');B.textContent='🎵'}}
/* YouTube: conversación con el reproductor para saber qué suena y cuándo acaba */
var RUN=null,YTOK=false,YT_T=null;
function enRun(k){return!!(RUN&&RUN.n>1&&k>=RUN.ini&&k<RUN.ini+RUN.n&&document.getElementById('repro-f'))}
function ytCmd(fn,args){var f=document.getElementById('repro-f');if(!f)return;try{f.contentWindow.postMessage(JSON.stringify({event:'command',func:fn,args:args||[],id:'repro-f',channel:'widget'}),'*')}catch(e){}}
function escuchar(f){
  YTOK=false;clearInterval(YT_T);var n=0;
  var hola=function(){try{f.contentWindow.postMessage(JSON.stringify({event:'listening',id:'repro-f',channel:'widget'}),'*')}catch(e){}
    ytCmd('addEventListener',['onStateChange']);};
  hola();YT_T=setInterval(function(){if(YTOK||++n>40||!f.isConnected){clearInterval(YT_T);return}hola()},250);
}
function cerrar(){if(!P)return;pararAudio();dormir(0);RUN=null;clearInterval(YT_T);P.classList.remove('ver','min');if(B){B.classList.remove('suena');B.textContent='🎵';if(!OPC.boton)B.classList.add('oculto');else B.classList.remove('oculto')}var st=P.querySelector('#repro-st');st.innerHTML='';st.classList.remove('pod');COLA=[];}

/* =========================================================
   PODCASTS 🎙️ — los mismos de la pestaña Podcasts de Mi Música.
   Recuerda el minuto, la velocidad y marca los escuchados
   (lo guarda en Mi Música, así que se sincroniza igual).
   ========================================================= */
var MMKEY='mimusica.v1',VEL=[0.75,1,1.25,1.5,1.75,2];
var AU=null,SONANDO=null,REANUDADO=true,ARRASTRA=false,ULT=0,DORMIR=0,DORMIR_FIN=0,DORMIR_T=null;
function leerDB(){try{return JSON.parse(localStorage.getItem(MMKEY)||'null')}catch(e){return null}}
function velocidad(){var d=leerDB();return (d&&d.pod&&d.pod.speed)||1}
function hms(s){s=Math.max(0,s|0);var h=Math.floor(s/3600),m=Math.floor(s%3600/60),x=s%60;return (h?h+':'+(m<10?'0':''):'')+m+':'+(x<10?'0':'')+x}
function estado(e){return e.done?'done':(((e.pos||0)>5||e.mid)?'mid':'pend')}
/* guarda los cambios de un episodio en Mi Música (leyendo antes lo último guardado) */
function guardarEp(it,cambios){
  var d=leerDB();if(!d)return;d.pod=d.pod||{};d.pod.eps=d.pod.eps||{};
  var e=d.pod.eps[it.id];
  if(!e)e=d.pod.eps[it.id]={id:it.id,showId:it.showId||'',show:it.artista||'',title:it.titulo||'',cover:it.portada||'',url:it.url||'',embed:it.embed||'',
    link:it.link||'',platform:'applepod',date:it.date||0,dur:it.dur||0,desc:it.desc||'',pos:0,done:false,q:0,stars:0,notes:'',added:Date.now()};
  for(var k in cambios)e[k]=cambios[k];
  try{localStorage.setItem(MMKEY,JSON.stringify(d))}catch(x){}
}
function guardarVel(v){var d=leerDB();if(!d)return;d.pod=d.pod||{};d.pod.speed=v;try{localStorage.setItem(MMKEY,JSON.stringify(d))}catch(x){}}
function aItem(e,s){
  return{tipo:'pod',id:e.id,titulo:e.title,url:e.url||'',embed:e.embed||'',link:e.link||'',artista:e.show||(s&&s.title)||'',portada:e.cover||(s&&s.cover)||'',
    showId:e.showId||(s&&s.id)||'',date:e.date,dur:e.dur,desc:e.desc||'',pos:e.pos||0,done:!!e.done,q:e.q||0,est:estado(e)};
}
function leerPod(){
  var d=leerDB()||{},p=d.pod||{},eps=p.eps||{},shows=p.shows||{};
  var vivos=Object.keys(eps).map(function(k){return eps[k]}).filter(function(e){return e&&!e.deleted});
  var sh=function(e){return shows[e.showId]};
  var cont=vivos.filter(function(e){return estado(e)==='mid'}).sort(function(a,b){return (b.last||0)-(a.last||0)}).map(function(e){return aItem(e,sh(e))});
  var cola=vivos.filter(function(e){return e.q&&!e.done&&estado(e)!=='mid'}).sort(function(a,b){return a.q-b.q}).map(function(e){return aItem(e,sh(e))});
  var nuevos=[];
  Object.keys(shows).forEach(function(k){var s=shows[k];if(!s||s.deleted)return;
    (s.eps||[]).forEach(function(e){if(e.date<=(s.seen||0))return;var st=eps[e.id];if(st&&(st.deleted||estado(st)!=='pend'||st.q))return;
      var x=aItem({id:e.id,title:e.title,url:e.url,date:e.date,dur:e.dur,desc:e.desc,cover:e.cover,showId:s.id,show:s.title,
        link:s.appleShow?'https://podcasts.apple.com/'+(s.cc||'es')+'/podcast/id'+s.appleShow+'?i='+e.ae:''},s);x.nuevo=true;nuevos.push(x)})});
  nuevos.sort(function(a,b){return (b.date||0)-(a.date||0)});
  return{cont:cont,cola:cola,nuevos:nuevos.slice(0,20),hay:vivos.length||Object.keys(shows).length};
}
function sePuedePod(it){return !!(it&&(it.url||it.embed))}
function playPod(it,resto){
  if(!sePuedePod(it)){if(it&&it.link)window.open(it.link,'_blank','noopener');return false}
  montar();
  var cola=[it].concat((resto||[]).filter(function(x){return x.id!==it.id&&sePuedePod(x)}));
  COLA=cola;POS=0;cargar();return true;
}
function crearAudio(){
  if(AU)return AU;
  AU=document.createElement('audio');AU.preload='metadata';AU.setAttribute('playsinline','');document.body.appendChild(AU);
  AU.addEventListener('loadedmetadata',function(){var it=actual();if(!it)return;
    if(isFinite(AU.duration)&&AU.duration)it.dur=Math.round(AU.duration);
    if(!REANUDADO){try{if(it.pos<AU.duration-15)AU.currentTime=it.pos}catch(x){}REANUDADO=true}
    try{AU.playbackRate=velocidad()}catch(x){}pintarPod()});
  AU.addEventListener('timeupdate',function(){var it=actual();if(!it)return;
    if(REANUDADO&&AU.currentTime>1)it.pos=AU.currentTime;
    if(Date.now()-ULT>5000){ULT=Date.now();guardarPos()}pintarPod()});
  AU.addEventListener('play',function(){try{AU.playbackRate=velocidad()}catch(x){}pintarPod()});
  AU.addEventListener('pause',function(){guardarPos();pintarPod()});
  AU.addEventListener('ended',function(){terminado(false)});
  if('mediaSession' in navigator){
    [['play',function(){if(AU.getAttribute('src'))AU.play().catch(function(){})}],['pause',function(){AU.pause()}],
     ['seekbackward',function(){saltar(-15)}],['seekforward',function(){saltar(30)}],
     ['nexttrack',function(){if(POS<COLA.length-1){POS++;cargar()}}],['previoustrack',function(){saltar(-15)}]]
      .forEach(function(m){try{navigator.mediaSession.setActionHandler(m[0],m[1])}catch(x){}});
  }
  addEventListener('pagehide',guardarPos);
  document.addEventListener('visibilitychange',function(){if(document.hidden)guardarPos()});
  return AU;
}
function actual(){return SONANDO&&AU&&AU.getAttribute('src')?SONANDO:null}
function guardarPos(){var it=actual();if(!it||it.hecho||!REANUDADO||AU.currentTime<=5)return;
  guardarEp(it,{pos:AU.currentTime,dur:it.dur||0,last:Date.now(),mid:false,done:false})}
function pararAudio(){if(!AU||!AU.getAttribute('src'))return;guardarPos();AU.pause();AU.removeAttribute('src');SONANDO=null;try{AU.load()}catch(x){}}
function saltar(n){if(!AU||!AU.getAttribute('src'))return;try{AU.currentTime=Math.max(0,Math.min((AU.duration||1e9)-1,AU.currentTime+n))}catch(x){}}
function cargarPod(it){
  P.classList.add('ver');P.classList.remove('min');P.querySelector('#repro-min').textContent='▾';if(B){B.classList.remove('suena');B.textContent='🎵'}
  P.style.setProperty('--rh',(it.url?150:175)+'px');
  P.querySelector('#repro-c').innerHTML=it.portada?'<img src="'+esc(it.portada)+'" alt="" onerror="this.remove()">':'🎙️';
  P.querySelector('#repro-t').textContent=it.titulo||'Episodio';
  P.querySelector('#repro-s').textContent=[it.artista,'Podcast'].filter(Boolean).join(' · ');
  var ab=P.querySelector('#repro-a');ab.href=it.link||'#';ab.textContent='Abrir en Apple Podcasts ↗';ab.style.display=it.link?'':'none';
  P.querySelector('#repro-q').textContent=COLA.length>1?(POS+1)+' de '+COLA.length+' en la cola':'';
  P.querySelector('#repro-ant').style.display=COLA.length>1?'':'none';
  P.querySelector('#repro-sig').style.display=COLA.length>1?'':'none';
  var st=P.querySelector('#repro-st');st.innerHTML='';
  if(B)B.classList.add('oculto');
  /* el minuto guardado más reciente (por si lo escuchaste en otra app) */
  var d=leerDB(),g=d&&d.pod&&d.pod.eps&&d.pod.eps[it.id];
  if(g){it.pos=g.done?0:(g.pos||0);if(g.dur)it.dur=g.dur}
  guardarEp(it,{last:Date.now(),done:false});
  if(!it.url){
    st.classList.remove('pod');
    var f=document.createElement('iframe');f.src=it.embed;f.setAttribute('allow','autoplay *; encrypted-media *; clipboard-write');
    f.setAttribute('sandbox','allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation');
    st.appendChild(f);return;
  }
  st.classList.add('pod');
  st.innerHTML='<div class="pu"><input type="range" id="repro-r" min="0" max="'+(it.dur||1)+'" step="1" value="'+(it.pos||0)+'">'+
    '<div class="pt"><span id="repro-cur">'+hms(it.pos)+'</span><span id="repro-rest"></span></div>'+
    '<div class="pc"><button class="po" id="repro-vel" title="Velocidad"></button><button id="repro-m15" title="Atrás 15 s">↺ 15</button>'+
    '<button class="pg" id="repro-pp" title="Reproducir / pausa">▶︎</button><button id="repro-p30" title="Adelante 30 s">30 ↻</button>'+
    '<button class="po" id="repro-dor" title="Temporizador para dormir">💤</button><button class="po" id="repro-ok" title="Marcar como escuchado">✓</button></div></div>';
  var r=st.querySelector('#repro-r');
  r.oninput=function(){ARRASTRA=true;st.querySelector('#repro-cur').textContent=hms(+r.value)};
  r.onchange=function(){ARRASTRA=false;try{AU.currentTime=+r.value}catch(x){}};
  st.querySelector('#repro-pp').onclick=function(){if(AU.paused)AU.play().catch(function(){});else AU.pause()};
  st.querySelector('#repro-m15').onclick=function(){saltar(-15)};
  st.querySelector('#repro-p30').onclick=function(){saltar(30)};
  st.querySelector('#repro-vel').onclick=function(){var v=VEL[(VEL.indexOf(velocidad())+1)%VEL.length];guardarVel(v);try{AU.playbackRate=v;AU.defaultPlaybackRate=v}catch(x){}pintarPod()};
  st.querySelector('#repro-dor').onclick=function(){var o=[0,15,30,60,-1];dormir(o[(o.indexOf(DORMIR)+1)%o.length])};
  st.querySelector('#repro-ok').onclick=function(){terminado(true)};
  crearAudio();REANUDADO=!(it.pos>5);it.hecho=false;SONANDO=it;
  AU.src=it.url;try{AU.defaultPlaybackRate=velocidad();AU.playbackRate=velocidad()}catch(x){}
  AU.play().catch(function(){pintarPod()});
  if('mediaSession' in navigator){try{navigator.mediaSession.metadata=new MediaMetadata({title:it.titulo||'',artist:it.artista||'',album:'Podcasts',artwork:it.portada?[{src:it.portada,sizes:'600x600',type:'image/jpeg'}]:[]})}catch(x){}}
  pintarPod();
}
function pintarPod(){
  var it=actual(),pp=P&&P.querySelector('#repro-pp');if(!it||!pp)return;
  var d=isFinite(AU.duration)&&AU.duration?AU.duration:(it.dur||0),c=REANUDADO?AU.currentTime:(it.pos||0);
  pp.textContent=AU.paused?'▶︎':'⏸︎';
  var r=P.querySelector('#repro-r');if(d)r.max=Math.floor(d);
  if(!ARRASTRA){r.value=Math.floor(c);P.querySelector('#repro-cur').textContent=hms(c)}
  P.querySelector('#repro-rest').textContent=d?'-'+hms(d-c):'';
  P.querySelector('#repro-vel').textContent=String(velocidad()).replace('.',',')+'×';
  var dz=P.querySelector('#repro-dor');dz.classList.toggle('on',!!DORMIR);
  dz.textContent=!DORMIR?'💤':DORMIR===-1?'💤 fin':'💤 '+Math.max(1,Math.ceil((DORMIR_FIN-Date.now())/60000))+'′';
}
function dormir(v){
  clearInterval(DORMIR_T);DORMIR_T=null;DORMIR=v;DORMIR_FIN=v>0?Date.now()+v*60000:0;
  if(v>0)DORMIR_T=setInterval(function(){if(Date.now()>=DORMIR_FIN){if(AU)AU.pause();dormir(0)}else pintarPod()},15000);
  pintarPod();
}
function terminado(aMano){
  var it=actual();if(!it)return;
  it.hecho=true;guardarEp(it,{done:true,pos:0,q:0,mid:false,last:Date.now()});it.pos=0;
  if(DORMIR===-1){dormir(0);AU.pause();return}
  if(POS<COLA.length-1){POS++;cargar()}else if(aMano){AU.pause();pintarPod()}
}

/* YouTube: al terminar una canción pasa sola a la siguiente de la cola */
var fin=false;
addEventListener('message',function(e){
  var h='';try{h=new URL(e.origin).hostname}catch(x){}
  if(!/youtube(-nocookie)?\.com$/.test(h))return;
  var d;try{d=typeof e.data==='string'?JSON.parse(e.data):e.data}catch(x){return}
  if(!d)return;YTOK=true;
  var inf=d.info||{};
  if(RUN&&typeof inf.playlistIndex==='number'&&inf.playlistIndex>=0&&inf.playlistIndex<RUN.n){
    var np=RUN.ini+inf.playlistIndex;if(np!==POS){POS=np;pintarInfo()}
  }
  var s=d.event==='onStateChange'?d.info:inf.playerState;
  /* al acabar la última de la lista de YouTube, sigue con lo siguiente de la cola (p. ej. Apple Music) */
  var finRun=!RUN||POS>=RUN.ini+RUN.n-1;
  if(s===0&&finRun&&!fin&&POS<COLA.length-1){fin=true;setTimeout(function(){fin=false},3000);POS++;cargar()}
});

/* ---------- elegir de Mi Música ---------- */
function leerMiMusica(){
  var d=null;try{d=JSON.parse(localStorage.getItem('mimusica.v1')||'null')}catch(e){}
  if(!d||!d.items)return{listas:[],items:[]};
  var items=Object.keys(d.items).map(function(k){return d.items[k]}).filter(function(i){return i&&!i.deleted&&i.link});
  items.sort(function(a,b){return String(a.title||'').localeCompare(String(b.title||''),'es')});
  var listas=(d.lists||[]).filter(function(l){return!l.deleted}).map(function(l){
    return{nombre:(l.emoji?l.emoji+' ':'')+(l.name||'Lista'),items:(l.order||[]).map(function(id){return d.items[id]}).filter(function(i){return i&&!i.deleted&&i.link})}});
  return{listas:listas,items:items};
}
function abrirMiMusica(){
  montar();
  var mm=leerMiMusica(),pod=leerPod(),sel=-1,q='',modo='musica';
  try{if(localStorage.getItem('repro.modo')==='pod')modo='pod'}catch(e){}
  var o=document.createElement('div');o.id='repro-o';
  o.innerHTML='<div class="rk"><h3><span>🎶 Mi Música</span><a class="rx" id="repro-add" href="#" title="Añadir o pegar enlaces en Mi Música" style="width:auto;padding:0 10px;display:inline-flex;align-items:center;text-decoration:none;color:inherit;font-size:14px;font-weight:600">＋ Añadir</a><button class="rx" data-x>✕</button></h3>'+
    '<div class="rm"><button data-m="musica">🎵 Música</button><button data-m="pod">🎙️ Podcasts</button></div>'+
    '<input type="search" placeholder="Buscar…" id="repro-bus">'+
    '<div class="rl" id="repro-ls"></div><div class="ri" id="repro-it"></div>'+
    '<button class="rtodo" id="repro-todo">▶ Reproducir todo</button></div>';
  document.body.appendChild(o);
  var ls=o.querySelector('#repro-ls');
  ls.innerHTML='<button class="on" data-l="-1">Todo</button>'+mm.listas.map(function(l,i){return'<button data-l="'+i+'">'+esc(l.nombre)+'</button>'}).join('');
  function base(){return sel<0?mm.items:mm.listas[sel].items}
  function visibles(){var n=q.toLowerCase();return base().filter(function(i){return!n||(String(i.title||'')+' '+String(i.artist||'')).toLowerCase().indexOf(n)>=0})}
  function filtraPod(l){var n=q.toLowerCase();return l.filter(function(x){return!n||(String(x.titulo||'')+' '+String(x.artista||'')).toLowerCase().indexOf(n)>=0})}
  var PODV=[];
  function filaPod(x){
    var k=PODV.push(x)-1,pct=x.est==='mid'&&x.dur&&x.pos?Math.min(100,Math.round(x.pos/x.dur*100)):0;
    var info=[x.artista,x.est==='mid'&&x.dur?'quedan '+Math.max(1,Math.round((x.dur-x.pos)/60))+' min':(x.dur?Math.max(1,Math.round(x.dur/60))+' min':''),sePuedePod(x)?'':'se abre fuera'];
    return'<div class="rr" data-p="'+k+'"><div class="rc">'+(x.portada?'<img src="'+esc(x.portada)+'" alt="" onerror="this.remove()">':'🎙️')+'</div><div class="rt"><b>'+esc(x.titulo||'(sin título)')+'</b><small>'+esc(info.filter(Boolean).join(' · '))+'</small>'+
      (pct?'<div class="rbar"><i style="width:'+pct+'%"></i></div>':'')+'</div><span>'+(sePuedePod(x)?'▶':'↗')+'</span></div>';
  }
  function pintar(){
    o.querySelectorAll('.rm button').forEach(function(b){b.classList.toggle('on',b.dataset.m===modo)});
    try{o.querySelector('#repro-add').href=new URL('musica.html',SCRIPT.src||location.href).href+(modo==='pod'?'#anadir-podcast':'#anadir')}catch(x){}
    var c=o.querySelector('#repro-it'),todo=o.querySelector('#repro-todo'),bus=o.querySelector('#repro-bus');
    if(modo==='pod'){
      ls.style.display='none';bus.placeholder='Buscar episodio o programa…';PODV=[];
      var cont=filtraPod(pod.cont),cola=filtraPod(pod.cola),nue=filtraPod(pod.nuevos);
      var h='';
      if(cont.length)h+='<div class="rh">▶ Seguir escuchando</div>'+cont.map(filaPod).join('');
      if(cola.length)h+='<div class="rh">🕒 Escuchar después</div>'+cola.map(filaPod).join('');
      if(nue.length)h+='<div class="rh">✨ Nuevos</div>'+nue.map(filaPod).join('');
      if(!h)h='<div class="rv">'+(!pod.hay?'Todavía no tienes podcasts.<br>Añádelos en Mi Música → pestaña 🎙️ Podcasts.':(q?'No hay nada con esta búsqueda.':'Estás al día 🎧<br>Elige episodios en Mi Música → 🎙️ Podcasts.'))+'</div>';
      c.innerHTML=h;
      var hayCola=pod.cola.some(sePuedePod)||pod.cont.some(sePuedePod);
      todo.style.display=hayCola?'':'none';todo.textContent='▶ Reproducir la cola';
      return;
    }
    ls.style.display='';bus.placeholder='Buscar canción o artista…';todo.textContent='▶ Reproducir todo';todo.style.display='';
    var l=visibles();
    if(!mm.items.length){c.innerHTML='<div class="rv">Todavía no hay música en Mi Música en este aparato.<br>Añade canciones allí y aparecerán aquí.</div>';todo.style.display='none';return}
    c.innerHTML=l.length?l.map(function(i,k){var a=analizar(i.link);return'<div class="rr" data-k="'+k+'"><div class="rc">'+(i.cover?'<img src="'+esc(i.cover)+'" alt="" onerror="this.remove()">':'🎵')+'</div><div class="rt"><b>'+esc(i.title||'(sin título)')+'</b><small>'+esc([i.artist,a?a.pf:'se abre fuera'].filter(Boolean).join(' · '))+'</small></div><span>▶</span></div>'}).join(''):'<div class="rv">No hay nada con esta búsqueda.</div>';
  }
  function aCola(l){return l.map(function(i){return{titulo:i.title,url:i.link,artista:i.artist,portada:i.cover}})}
  o.addEventListener('click',function(e){
    if(e.target===o||e.target.closest('[data-x]')){o.remove();return}
    var m=e.target.closest('[data-m]');if(m){modo=m.dataset.m;try{localStorage.setItem('repro.modo',modo==='pod'?'pod':'musica')}catch(x){}pintar();return}
    var b=e.target.closest('[data-l]');if(b){sel=Number(b.dataset.l);ls.querySelectorAll('button').forEach(function(x){x.classList.toggle('on',x===b)});pintar();return}
    var rp=e.target.closest('[data-p]');if(rp){var x=PODV[Number(rp.dataset.p)];
      if(!sePuedePod(x)){if(x.link)window.open(x.link,'_blank','noopener');return}
      playPod(x,pod.cola);o.remove();return}
    var r=e.target.closest('.rr');if(r){var l=visibles(),it=l[Number(r.dataset.k)];
      if(!analizar(it.link)){window.open(it.link,'_blank','noopener');return}
      var cola=aCola(l).filter(function(x){return analizar(x.url)});playCola(cola,cola.findIndex(function(x){return x.url===it.link}));o.remove();return}
    if(e.target.id==='repro-todo'){
      if(modo==='pod'){var lista=pod.cont.concat(pod.cola).filter(sePuedePod);if(lista.length){playPod(lista[0],lista.slice(1));o.remove()}return}
      if(!playCola(aCola(visibles()),0))alert('Ninguna de estas canciones se puede reproducir aquí.');else o.remove()}
  });
  o.querySelector('#repro-bus').addEventListener('input',function(e){q=e.target.value;pintar()});
  pintar();
}

/* ---------- interceptar enlaces de música ---------- */
if(OPC.interceptar){
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[href]');if(!a||a.closest('#repro-p'))return;
    var url=a.getAttribute('href');if(!analizar(url))return;
    if(!/music\.apple\.com|itunes\.apple\.com|podcasts\.apple\.com/.test(url)&&a.dataset.repro===undefined)return; /* YouTube ya tiene su visor en la app */
    e.preventDefault();e.stopPropagation();
    play(a.dataset.reproTitulo||a.getAttribute('title')||a.textContent.trim()||'Apple Music',url);
  },true);
}

window.Repro={play:play,playCola:playCola,playPod:playPod,puede:function(u){return!!analizar(u)},abrirMiMusica:abrirMiMusica,cerrar:cerrar};
if(document.body)montar();else document.addEventListener('DOMContentLoaded',montar);
})();
