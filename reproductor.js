/* =========================================================
   reproductor.js — Mini reproductor común de Mi Agenda
   Hace sonar enlaces de YouTube y Apple Music DENTRO de la app
   (sin saltar a la app Música) y deja elegir canciones de Mi Música.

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
    if(v)return{pf:'YouTube',src:'https://www.youtube-nocookie.com/embed/'+v+'?'+q+(list?'&list='+list:''),alto:210,yt:true,portada:'https://i.ytimg.com/vi/'+v+'/mqdefault.jpg'};
    if(list)return{pf:'YouTube',src:'https://www.youtube-nocookie.com/embed/videoseries?list='+list+'&'+q,alto:210,yt:true};
    return null;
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
'#repro-p.min .rs{height:0}'+
'#repro-p iframe{width:100%;height:100%;border:0;display:block}'+
'#repro-p .rf{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:6px 12px;font-size:12px;border-top:1px solid rgba(0,0,0,.07)}'+
'#repro-p.min .rf{display:none}'+
'#repro-p .rf a{color:#b0587a}'+
'#repro-b{position:fixed;right:14px;z-index:'+(Z-1)+';width:48px;height:48px;border-radius:50%;border:1px solid rgba(0,0,0,.08);background:#fff;box-shadow:0 6px 18px -6px rgba(0,0,0,.35);font-size:22px;display:grid;place-items:center;padding:0;cursor:pointer;touch-action:none;-webkit-user-select:none;user-select:none}'+
'#repro-b.oculto{display:none}'+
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
'#repro-o .rtodo{border:0;background:#3b3340;color:#fff;border-radius:12px;padding:10px;font:inherit;font-weight:600;cursor:pointer;margin-top:10px}';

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
  P.querySelector('#repro-min').onclick=function(){P.classList.toggle('min');this.textContent=P.classList.contains('min')?'▴':'▾'};
  P.querySelector('#repro-ant').onclick=function(){if(POS>0){POS--;cargar()}};
  P.querySelector('#repro-sig').onclick=function(){if(POS<COLA.length-1){POS++;cargar()}};
  if(OPC.boton)botonFlotante();
}

function botonFlotante(){
  B=document.createElement('button');B.id='repro-b';B.type='button';B.title='Música';B.textContent='🎵';
  var pos=null;try{pos=JSON.parse(localStorage.getItem(POS_KEY)||'null')}catch(e){}
  function colocar(x,y){
    x=Math.max(6,Math.min(innerWidth-54,x));y=Math.max(6,Math.min(innerHeight-54,y));
    B.style.left=x+'px';B.style.top=y+'px';B.style.right='auto';B.style.bottom='auto';
  }
  if(pos)colocar(pos.x*innerWidth,pos.y*innerHeight);
  else{B.style.bottom='calc('+OPC.abajo+'px + env(safe-area-inset-bottom))'}
  document.body.appendChild(B);
  /* arrastrar para moverlo; tocar para abrir */
  var ini=null,movido=false;
  B.addEventListener('pointerdown',function(e){var r=B.getBoundingClientRect();ini={x:e.clientX,y:e.clientY,dx:e.clientX-r.left,dy:e.clientY-r.top};movido=false;try{B.setPointerCapture(e.pointerId)}catch(x){}});
  B.addEventListener('pointermove',function(e){if(!ini)return;if(!movido&&Math.hypot(e.clientX-ini.x,e.clientY-ini.y)<8)return;movido=true;colocar(e.clientX-ini.dx,e.clientY-ini.dy)});
  B.addEventListener('pointerup',function(){if(!ini)return;ini=null;
    if(movido){var r=B.getBoundingClientRect();try{localStorage.setItem(POS_KEY,JSON.stringify({x:r.left/innerWidth,y:r.top/innerHeight}))}catch(e){}}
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
  var it=COLA[POS],a=analizar(it.url);if(!a)return;
  P.classList.add('ver');P.classList.remove('min');P.querySelector('#repro-min').textContent='▾';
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
  var f=document.createElement('iframe');f.id='repro-f';f.src=a.src;
  f.setAttribute('allow','autoplay *; encrypted-media *; fullscreen *; picture-in-picture; clipboard-write');
  f.setAttribute('allowfullscreen','');
  f.setAttribute('sandbox','allow-forms allow-popups allow-same-origin allow-scripts allow-storage-access-by-user-activation allow-top-navigation-by-user-activation allow-presentation');
  f.setAttribute('referrerpolicy','strict-origin-when-cross-origin');
  if(a.yt)f.addEventListener('load',function(){try{f.contentWindow.postMessage(JSON.stringify({event:'listening',id:'repro-f',channel:'widget'}),'*')}catch(e){}});
  st.appendChild(f);
  if(B)B.classList.add('oculto');
}
function cerrar(){if(!P)return;P.classList.remove('ver');P.querySelector('#repro-st').innerHTML='';COLA=[];if(B)B.classList.remove('oculto')}

/* YouTube: al terminar una canción pasa sola a la siguiente de la cola */
var fin=false;
addEventListener('message',function(e){
  var h='';try{h=new URL(e.origin).hostname}catch(x){}
  if(!/youtube(-nocookie)?\.com$/.test(h))return;
  var d;try{d=typeof e.data==='string'?JSON.parse(e.data):e.data}catch(x){return}
  if(!d)return;var s=d.event==='onStateChange'?d.info:(d.info&&d.info.playerState);
  if(s===0&&!fin&&POS<COLA.length-1){fin=true;setTimeout(function(){fin=false},3000);POS++;cargar()}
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
  var mm=leerMiMusica(),sel=-1,q='';
  var o=document.createElement('div');o.id='repro-o';
  o.innerHTML='<div class="rk"><h3><span>🎶 Mi Música</span><button class="rx" data-x>✕</button></h3>'+
    '<input type="search" placeholder="Buscar canción o artista…" id="repro-bus">'+
    '<div class="rl" id="repro-ls"></div><div class="ri" id="repro-it"></div>'+
    '<button class="rtodo" id="repro-todo">▶ Reproducir todo</button></div>';
  document.body.appendChild(o);
  var ls=o.querySelector('#repro-ls');
  ls.innerHTML='<button class="on" data-l="-1">Todo</button>'+mm.listas.map(function(l,i){return'<button data-l="'+i+'">'+esc(l.nombre)+'</button>'}).join('');
  function base(){return sel<0?mm.items:mm.listas[sel].items}
  function visibles(){var n=q.toLowerCase();return base().filter(function(i){return!n||(String(i.title||'')+' '+String(i.artist||'')).toLowerCase().indexOf(n)>=0})}
  function pintar(){
    var l=visibles(),c=o.querySelector('#repro-it');
    if(!mm.items.length){c.innerHTML='<div class="rv">Todavía no hay música en Mi Música en este aparato.<br>Añade canciones allí y aparecerán aquí.</div>';o.querySelector('#repro-todo').style.display='none';return}
    c.innerHTML=l.length?l.map(function(i,k){var a=analizar(i.link);return'<div class="rr" data-k="'+k+'"><div class="rc">'+(i.cover?'<img src="'+esc(i.cover)+'" alt="" onerror="this.remove()">':'🎵')+'</div><div class="rt"><b>'+esc(i.title||'(sin título)')+'</b><small>'+esc([i.artist,a?a.pf:'se abre fuera'].filter(Boolean).join(' · '))+'</small></div><span>▶</span></div>'}).join(''):'<div class="rv">No hay nada con esta búsqueda.</div>';
  }
  function aCola(l){return l.map(function(i){return{titulo:i.title,url:i.link,artista:i.artist,portada:i.cover}})}
  o.addEventListener('click',function(e){
    if(e.target===o||e.target.closest('[data-x]')){o.remove();return}
    var b=e.target.closest('[data-l]');if(b){sel=Number(b.dataset.l);ls.querySelectorAll('button').forEach(function(x){x.classList.toggle('on',x===b)});pintar();return}
    var r=e.target.closest('.rr');if(r){var l=visibles(),it=l[Number(r.dataset.k)];
      if(!analizar(it.link)){window.open(it.link,'_blank','noopener');return}
      var cola=aCola(l).filter(function(x){return analizar(x.url)});playCola(cola,cola.findIndex(function(x){return x.url===it.link}));o.remove();return}
    if(e.target.id==='repro-todo'){if(!playCola(aCola(visibles()),0))alert('Ninguna de estas canciones se puede reproducir aquí.');else o.remove()}
  });
  o.querySelector('#repro-bus').addEventListener('input',function(e){q=e.target.value;pintar()});
  pintar();
}

/* ---------- interceptar enlaces de música ---------- */
if(OPC.interceptar){
  document.addEventListener('click',function(e){
    var a=e.target.closest&&e.target.closest('a[href]');if(!a||a.closest('#repro-p'))return;
    var url=a.getAttribute('href');if(!analizar(url))return;
    if(!/music\.apple\.com|itunes\.apple\.com/.test(url)&&a.dataset.repro===undefined)return; /* YouTube ya tiene su visor en la app */
    e.preventDefault();e.stopPropagation();
    play(a.dataset.reproTitulo||a.getAttribute('title')||a.textContent.trim()||'Apple Music',url);
  },true);
}

window.Repro={play:play,playCola:playCola,puede:function(u){return!!analizar(u)},abrirMiMusica:abrirMiMusica,cerrar:cerrar};
if(document.body)montar();else document.addEventListener('DOMContentLoaded',montar);
})();
