/* =========================================================
   Mi Agenda · Capa de stickers para hojas (stickers-capa.js)
   La usan Mi Cardiología, Mi Anatomía, Mis Patologías y Caligrafía.
   Pone los stickers entre el papel y la tinta, así se puede
   escribir encima. No toca los trazos ni los textos de la app.

     const capa=StkCapa({pagina, antes, ancho, alto, lista, cambia, aviso})
       pagina  elemento de la hoja (position:relative)
       antes   el lienzo de tinta: la capa va justo debajo
       ancho() alto()  medidas de la hoja en sus propias unidades
       lista()  devuelve los stickers de la hoja (o null si no hay hoja)
       cambia(lista)  guarda
     capa.boton() · capa.pintar() · capa.modo(sí/no) · capa.dibujar(ctx, lista)

   Cada sticker: {id, ref | mio, x, y, w, h, rot, gif, fix, op, url}
   ========================================================= */
(function(){
'use strict';
if(window.StkCapa)return;
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7),r1=v=>Math.round(v*10)/10,cl=(v,a,b)=>Math.max(a,Math.min(b,v)),esc=StkArt.esc;
const css=`
.skc{position:absolute;left:0;top:0;transform-origin:0 0;pointer-events:none;overflow:visible}
.skc .p{position:absolute;-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}.skc .p img{width:100%;height:100%;display:block;pointer-events:none;-webkit-user-drag:none}
.skc-on>*{pointer-events:none!important}.skc-on>.skc.a{pointer-events:auto!important;touch-action:pan-x pan-y}.skc-on>.skc.a .p{pointer-events:auto;touch-action:none;cursor:move}
.skc .cj{position:absolute;border:calc(2px*var(--i)) dashed #6F8068;pointer-events:none}
.skc .hh{position:absolute;pointer-events:auto;touch-action:none;width:calc(38px*var(--i));height:calc(38px*var(--i));border-radius:50%;background:#6F8068;color:#fff;border:calc(2.5px*var(--i)) solid #fff;box-sizing:border-box;display:flex;align-items:center;justify-content:center;font:600 calc(17px*var(--i))/1 -apple-system,sans-serif;box-shadow:0 2px 6px rgba(0,0,0,.28)}
.skc .hh.s{right:calc(-24px*var(--i));bottom:calc(-24px*var(--i))}.skc .hh.r{left:50%;margin-left:calc(-19px*var(--i));top:calc(-50px*var(--i));background:#7E97A8}.skc .hh.x{left:calc(-24px*var(--i));top:calc(-24px*var(--i));background:#A65E55}.skc .hh.l{right:calc(-24px*var(--i));top:50%;margin-top:calc(-19px*var(--i));background:#B98A82}
.skc .lk{position:absolute;pointer-events:auto;transform:translate(-50%,-50%) scale(var(--i));width:40px;height:40px;border-radius:50%;background:rgba(255,253,248,.96);border:2px solid #6F8068;font-size:18px;padding:0}
.skc-on .skc .lk{display:none}
#skcb{position:fixed;left:50%;bottom:calc(14px + env(safe-area-inset-bottom,0px));transform:translateX(-50%);z-index:2147470000;display:flex;gap:4px;align-items:center;padding:6px;border-radius:22px;background:rgba(255,253,248,.98);border:1px solid rgba(56,51,46,.14);box-shadow:0 10px 30px rgba(60,45,30,.24);max-width:calc(100vw - 16px);overflow-x:auto;scrollbar-width:none;font-family:"DM Sans",-apple-system,sans-serif;color:#38332E}
#skcb::-webkit-scrollbar{display:none}#skcb button{font:600 14.5px/1 "DM Sans",-apple-system,sans-serif;color:inherit;border:0;background:none;height:44px;padding:0 12px;border-radius:15px;flex:none;white-space:nowrap;cursor:pointer}#skcb button:active{background:#EDE5D8}
#skcb .pr{background:#D9B5AE}#skcb .ok,#skcb .ok:active{background:#38332E;color:#fff;position:sticky;right:0;box-shadow:-8px 0 10px rgba(255,253,248,.95)}#skcb span{font-size:14px;color:#6b655d;padding:0 8px;white-space:nowrap}#skcb button:disabled{opacity:.35}
#skcd{position:fixed;inset:0;z-index:2147475000;background:rgba(40,30,20,.34);display:flex;align-items:center;justify-content:center;padding:16px;font-family:"DM Sans",-apple-system,sans-serif;color:#38332E}
#skcd>div{background:#FFFDF8;border-radius:20px;padding:20px;width:min(440px,100%);max-height:90%;overflow:auto}#skcd h3{margin:0 0 14px;font-size:20px}#skcd .g{display:flex;gap:10px;flex-wrap:wrap}
#skcd .g button{width:46px;height:46px;border-radius:50%;border:1px solid rgba(56,51,46,.2);cursor:pointer}#skcd .t{height:44px;padding:0 16px;border-radius:22px;border:1px solid rgba(56,51,46,.2);background:#fff;font:600 15px "DM Sans",-apple-system,sans-serif;color:inherit;cursor:pointer}
#skcd .f{display:flex;justify-content:flex-end;gap:8px;margin-top:18px}#skcd input[type=url]{width:100%;box-sizing:border-box;height:46px;border-radius:12px;border:1px solid rgba(56,51,46,.2);padding:0 12px;font-size:16px;background:#fff;color:inherit}#skcd input[type=range]{width:100%;accent-color:#6F8068;height:38px}
body:has(#skcb) #repro-b{display:none!important}
@media print{#skcb,#skcd{display:none!important}}`;
function dialogo(h){const d=document.createElement('div');d.id='skcd';d.innerHTML='<div>'+h+'</div>';document.body.appendChild(d);d.addEventListener('click',e=>{if(e.target===d||e.target.closest('[data-no]'))d.remove();});return d;}
/* los stickers propios se usan por referencia: se marcan para que la papelera no los borre del todo */
async function usado(id){try{const r=await Stk.leer('col',id);if(r&&!r.usado){r.usado=1;await Stk.escribir('col',r);}}catch(e){}}

window.StkCapa=function(o){
  if(!document.getElementById('skc-css')){const s=document.createElement('style');s.id='skc-css';s.textContent=css;document.head.appendChild(s);}
  const P=o.pagina,a=document.createElement('div'),u=document.createElement('div');a.className='skc a';u.className='skc u';P.insertBefore(a,o.antes);P.appendChild(u);
  let on=false,sel=null,des=[],esc1=1;const L=()=>o.lista()||[];const aviso=o.aviso||(()=>{});
  const foto=()=>JSON.stringify(L());const guarda=()=>o.cambia(L());const paso=f=>{des.push(f||foto());if(des.length>50)des.shift();};
  const it=()=>L().find(x=>x.id===sel);
  function medir(){const W=o.ancho(),H=o.alto();if(!W||!P.clientWidth)return;esc1=P.clientWidth/W;for(const c of[a,u]){c.style.width=W+'px';c.style.height=H+'px';c.style.transform=`scale(${esc1})`;c.style.setProperty('--i',1/esc1);}}
  new ResizeObserver(medir).observe(P);
  const elDe=id=>[...a.children].find(x=>x.dataset.id===id);
  function pon(e,s){e.style.left=s.x+'px';e.style.top=s.y+'px';e.style.width=s.w+'px';e.style.height=s.h+'px';e.style.transform=s.rot?`rotate(${s.rot}deg)`:'';e.style.opacity=s.op??1;}
  function src(e,s){const im=e.firstChild;if(s.ref){const q=StkArt.url(s.ref,s.w,s.h);if(im.getAttribute('src')!==q)im.src=q;}else(s.fix?Stk.urlFija(s.mio):Stk.urlDe(s.mio)).then(q=>{if(q&&im.src!==q)im.src=q;});}
  function pintar(){a.innerHTML='';if(sel&&!it())sel=null;if(!o.lista()){u.innerHTML='';return;}medir();for(const s of L()){const e=document.createElement('div');e.className='p';e.dataset.id=s.id;const im=new Image();im.alt='';im.draggable=false;e.appendChild(im);pon(e,s);src(e,s);a.appendChild(e);}asas();}
  function asas(){u.innerHTML='';
    for(const s of L())if(s.url){const b=document.createElement('button');b.className='lk';b.textContent='🔗';b.setAttribute('aria-label','Abrir enlace');const g=(s.rot||0)*Math.PI/180;b.style.left=cl(s.x+s.w/2+s.w/2*Math.cos(g)+s.h/2*Math.sin(g),24,o.ancho()-24)+'px';b.style.top=cl(s.y+s.h/2+s.w/2*Math.sin(g)-s.h/2*Math.cos(g),24,o.alto()-24)+'px';b.onpointerdown=e=>e.stopPropagation();b.onclick=e=>{e.stopPropagation();if(/^https?:/i.test(s.url))window.open(s.url,'_blank','noopener');};u.appendChild(b);}
    const s=on&&it();if(!s)return;const c=document.createElement('div');c.className='cj';pon(c,s);c.style.opacity=1;
    const H=(k,t,f)=>{const h=document.createElement('div');h.className='hh '+k;h.textContent=t;h.addEventListener('pointerdown',e=>{e.preventDefault();e.stopPropagation();if(k!=='x')f(e);});if(k==='x')h.addEventListener('click',f);c.appendChild(h);};
    H('x','✕',eliminar);H('s','⤡',e=>asa(e,'s'));H('r','⟳',e=>asa(e,'r'));if(s.ref&&['w','no'].includes(s.ref.k))H('l','↔',e=>asa(e,'l'));u.appendChild(c);}
  function mover(e,f,fin){const id=e.pointerId,ant=foto();let m=false;const mv=ev=>{if(ev.pointerId!==id)return;ev.preventDefault();if(!m&&Math.hypot(ev.clientX-e.clientX,ev.clientY-e.clientY)<4)return;m=true;f(ev);};const up=ev=>{if(ev.pointerId!==id)return;window.removeEventListener('pointermove',mv);window.removeEventListener('pointerup',up);window.removeEventListener('pointercancel',up);if(m){paso(ant);guarda();asas();barra();}};window.addEventListener('pointermove',mv,{passive:false});window.addEventListener('pointerup',up);window.addEventListener('pointercancel',up);}
  const viva=s=>{const e=elDe(s.id);if(e){pon(e,s);if(s.ref&&['w','no'].includes(s.ref.k))src(e,s);}const c=u.querySelector('.cj');if(c){pon(c,s);c.style.opacity=1;}};
  function asa(e,k){const s=it();if(!s)return;const q={...s},g=(s.rot||0)*Math.PI/180,r=P.getBoundingClientRect(),cx=r.left+(s.x+s.w/2)*esc1,cy=r.top+(s.y+s.h/2)*esc1;
    mover(e,ev=>{if(k==='r'){let v=Math.atan2(ev.clientY-cy,ev.clientX-cx)*180/Math.PI+90;const n=((v%45)+45)%45;if(n<4)v-=n;else if(n>41)v+=45-n;s.rot=r1(((v%360)+360)%360);return viva(s);}
      const dx=(ev.clientX-e.clientX)/esc1,dy=(ev.clientY-e.clientY)/esc1,lx=dx*Math.cos(g)+dy*Math.sin(g);const w=Math.max(28,q.w+lx),h=k==='l'?q.h:q.h*w/q.w;const dw=(w-q.w)/2,dh=(h-q.h)/2;s.w=r1(w);s.h=r1(h);s.x=r1(q.x+q.w/2+dw*Math.cos(g)-dh*Math.sin(g)-w/2);s.y=r1(q.y+q.h/2+dw*Math.sin(g)+dh*Math.cos(g)-h/2);viva(s);});}
  a.addEventListener('pointerdown',e=>{if(!on)return;const el=e.target.closest('.p');if(!el){sel=null;asas();barra();return;}e.preventDefault();e.stopPropagation();sel=el.dataset.id;const s=it();if(!s)return;asas();barra();const x=s.x,y=s.y;mover(e,ev=>{s.x=r1(cl(x+(ev.clientX-e.clientX)/esc1,30-s.w,o.ancho()-30));s.y=r1(cl(y+(ev.clientY-e.clientY)/esc1,30-s.h,o.alto()-30));viva(s);});});
  function centro(){const r=P.getBoundingClientRect(),t=Math.max(r.top,0),b=Math.min(r.bottom,innerHeight),l=Math.max(r.left,0),d=Math.min(r.right,innerWidth);return[cl(((l+d)/2-r.left)/esc1,60,o.ancho()-60),cl(((t+b)/2-r.top)/esc1,60,o.alto()-60)];}
  function anadir(){Stk.abrir({aviso,alElegir:async r=>{const l=o.lista();if(!l)return;paso();const k=o.ancho()/1000,w=r1(r.w*k),h=r1(r.h*k),[x,y]=centro();const s={id:uid(),x:r1(cl(x-w/2,8,Math.max(8,o.ancho()-w-8))),y:r1(cl(y-h/2,8,Math.max(8,o.alto()-h-8))),w,h};while(l.some(z=>Math.abs(z.x-s.x)<14&&Math.abs(z.y-s.y)<14)){s.x+=24*k;s.y+=24*k;if(s.y>o.alto()-60)break;}
      if(r.mio){s.mio=r.mio.id;if(r.mio.gif)s.gif=1;usado(r.mio.id);}else{s.ref=r.ref;if(r.ref.k==='se')s.rot=354;}l.push(s);sel=s.id;modo(true);pintar();guarda();barra();}});}
  function eliminar(){const s=it();if(!s)return;paso();const l=L();l.splice(l.indexOf(s),1);sel=null;pintar();guarda();barra();}
  function barra(){let b=document.getElementById('skcb');if(!on){if(b)b.remove();return;}if(!b){b=document.createElement('div');b.id='skcb';document.body.appendChild(b);b.addEventListener('click',accion);}
    const s=it(),B=(k,t,c='')=>`<button data-k="${k}" class="${c}"${k==='des'&&!des.length?' disabled':''}>${t}</button>`;
    b.innerHTML=B('mas','🎀 Añadir','pr')+(s?(s.gif?B('gif',s.fix?'▶️ Animar':'⏸ Dejar fijo'):'')+(s.ref&&s.ref.k!=='em'?B('col','🎨 Color'):'')+(s.ref&&s.ref.k==='s'?B('est','✨ Estilo'):'')+B('url',s.url?'🔗 Enlace ✓':'🔗 Enlace')+B('dup','⧉ Duplicar')+B('up','⬆️ Delante')+B('dn','⬇️ Detrás')+B('op','◐ Transparencia')+B('del','🗑 Eliminar'):`<span>${L().length?'Toca un sticker para cambiarlo':'Aún no hay stickers en esta hoja'}</span>`)+B('des','↶')+B('ok','✓ Listo','ok');b.scrollLeft=0;}
  function accion(e){const b=e.target.closest('[data-k]');if(!b)return;const k=b.dataset.k,s=it(),l=L();if(k==='mas')return anadir();if(k==='ok')return modo(false);
    if(k==='des'){if(!des.length)return;const v=JSON.parse(des.pop());l.splice(0,l.length,...v);pintar();guarda();return barra();}
    if(!s)return;if(k==='del')return eliminar();
    if(k==='col'){const t=Stk.tonos(),d=dialogo(`<h3>🎨 Color</h3><div class="g">${t.map((x,i)=>`<button data-i="${i}" title="${esc(x.n)}" aria-label="${esc(x.n)}" style="background:linear-gradient(135deg,${x.c[0]} 0 38%,${x.c[1]} 38% 70%,${x.c[2]} 70%)"></button>`).join('')}</div><div class="f"><button class="t" data-o>Color original</button><button class="t" data-no>Listo</button></div>`);paso();d.addEventListener('click',ev=>{const q=ev.target.closest('button');if(!q||(!q.dataset.i&&!('o'in q.dataset)))return;s.ref=Stk.recolorear(s.ref,q.dataset.i?t[+q.dataset.i].c:null);pintar();guarda();});return;}
    if(k==='op'){paso();const d=dialogo(`<h3>Transparencia</h3><input type="range" min="15" max="100" value="${Math.round((s.op??1)*100)}"><div class="f"><button class="t" data-no>Listo</button></div>`);d.querySelector('input').oninput=ev=>{s.op=+ev.target.value/100;viva(s);guarda();};return;}
    if(k==='url'){const d=dialogo(`<h3>🔗 Enlace de este sticker</h3><input type="url" placeholder="https://…" autocapitalize="off" value="${esc(s.url||'')}"><div class="f">${s.url?'<button class="t" data-q>Quitar</button>':''}<button class="t" data-no>Cancelar</button><button class="t" data-ok style="background:#38332E;color:#fff">Guardar</button></div>`),i=d.querySelector('input');setTimeout(()=>i.focus(),60);
      const fin=v=>{d.remove();paso();if(v)s.url=v;else delete s.url;asas();guarda();barra();};d.querySelector('[data-ok]').onclick=()=>{let v=i.value.trim();if(v&&!/^https?:/i.test(v))v='https://'+v;try{if(v)new URL(v);}catch(x){return aviso('Ese enlace no es válido');}fin(v);};const q=d.querySelector('[data-q]');if(q)q.onclick=()=>fin('');return;}
    paso();if(k==='gif')s.fix=s.fix?0:1;if(k==='est'){const z=StkArt.ESTILOS.map(x=>x[0]);s.ref=Object.assign({},s.ref,{e:z[(z.indexOf(s.ref.e||'plano')+1)%z.length]});}
    if(k==='dup'){const n=JSON.parse(JSON.stringify(s));n.id=uid();n.x=r1(n.x+24);n.y=r1(n.y+24);l.push(n);sel=n.id;}if(k==='up'){l.splice(l.indexOf(s),1);l.push(s);}if(k==='dn'){l.splice(l.indexOf(s),1);l.unshift(s);}
    pintar();guarda();barra();}
  function modo(v){v=!!v;if(v===on)return;on=v;P.classList.toggle('skc-on',on);if(!on){sel=null;des=[];}asas();barra();if(o.alModo)o.alModo(on);}
  async function dibujar(x,l){for(const s of l||[]){try{x.save();x.globalAlpha=s.op??1;x.translate(s.x+s.w/2,s.y+s.h/2);x.rotate((s.rot||0)*Math.PI/180);if(s.ref)await Stk.dibujar(x,s.ref,-s.w/2,-s.h/2,s.w,s.h);else{const q=await Stk.urlDe(s.mio);if(q)x.drawImage(await Stk.cargar(q),-s.w/2,-s.h/2,s.w,s.h);}}catch(e){}finally{x.restore();}}}
  return{pintar,modo,dibujar,anadir,hojaNueva(){sel=null;des=[];pintar();barra();},boton(){if(on)return modo(false);if(!o.lista())return;if(L().length)modo(true);else anadir();},get activo(){return on;}};
};
})();
