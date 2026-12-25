/* Libreta de japonés · prácticas fijas: «Palabra y silabarios» y «Verbos y sus formas».
   El progreso va en localStorage (jlib:pr-*) y lo sincroniza sync.js. */
(function(){
'use strict';
const $=i=>document.getElementById(i);
const get=(k,d)=>{try{const v=JSON.parse(localStorage.getItem('jlib:'+k));return v&&typeof v==='object'?v:d}catch(e){return d}};
const set=(k,v)=>{try{localStorage.setItem('jlib:'+k,JSON.stringify(v))}catch(e){}};
const shuf=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const say=t=>{try{const u=new SpeechSynthesisUtterance(t);u.lang='ja-JP';u.rate=.8;speechSynthesis.cancel();speechSynthesis.speak(u)}catch(e){}};
const SPK='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor"/><path d="M16 8.5a5 5 0 0 1 0 7M18.5 6a8.5 8.5 0 0 1 0 12"/></svg>';
const spk=t=>`<button class="say" data-say="${t}" aria-label="Escuchar ${t}">${SPK}</button>`;
const R={};'あa いi うu えe おo かka きki くku けke こko さsa しshi すsu せse そso たta ちchi つtsu てte とto なna にni ぬnu ねne のno はha ひhi ふfu へhe ほho まma みmi むmu めme もmo やya ゆyu よyo らra りri るru れre ろro わwa をwo んn がga ぎgi ぐgu げge ごgo ざza じji ずzu ぜze ぞzo だda でde どdo ばba びbi ぶbu べbe ぼbo ぱpa ぴpi ぷpu ぺpe ぽpo'.split(' ').forEach(x=>{R[x[0]]=x.slice(1)});
const rom=s=>{let o='',d=0;for(const c of s){if(c==='っ'){d=1;continue}const r=R[c]||c;o+=d?r[0]+r:r;d=0}return o};
const K=c=>String.fromCharCode(c.charCodeAt(0)+96);

/* ---------- palabra y silabarios ---------- */
const W=[['猫','ねこ','gato'],['犬','いぬ','perro'],['水','みず','agua'],['花','はな','flor'],['山','やま','montaña'],['本','ほん','libro'],['桜','さくら','cerezo'],['車','くるま','coche'],['魚','さかな','pez, pescado'],['手紙','てがみ','carta'],['友達','ともだち','amigo, amiga'],['先生','せんせい','profesor, profesora']];
const COLS=['あいうえお','かきくけこ','さしすせそ','たちつてと','なにぬねの','はひふへほ','まみむめも','や ゆ よ','らりるれろ','わ をん '];
/* s.n: aciertos por palabra y signo (2 = dominado); s.d: palabras dominadas */
const s=Object.assign({w:0,n:{},d:[]},get('pr-silabas',{}));
const sw=s.w;if(!W[s.w])s.w=0;
let mode='ver',act=null,kata=false;
const word=()=>W[s.w],cnt=c=>(s.n[word()[1]]||{})[c]||0;
const signs=()=>[...new Set(word()[1])].flatMap(c=>[c,K(c)]);
const hir=c=>c>='ァ'?String.fromCharCode(c.charCodeAt(0)-96):c;
const saveS=()=>set('pr-silabas',s);
function kanaOk(c){return W.some(w=>{const m=s.n[w[1]]||{};return m[c]>1&&m[K(c)]>1})}
function drawWord(){
 const v=word(),ver=mode==='ver'||mode==='fin';
 $('sbW').innerHTML=`<span class="jp sbk">${v[0]}</span> <span class="sbes">${v[2]}</span> ${ver?spk(v[1]):''}`;
 $('sbT').innerHTML=[...v[1]].map(c=>{const a=cnt(c),b=cnt(K(c));return `<div class="sbt"><div class="jp h">${ver||a>1?c:'·'}</div><div class="jp k">${ver||b>1?K(c):'·'}</div><b>${ver?R[c]:'?'}</b><small>Hira ${a}/2<br>Kata ${b}/2</small></div>`}).join('');
 const g=signs(),n=g.reduce((t,c)=>t+cnt(c),0);
 $('sbB').style.width=Math.round(100*n/(g.length*2))+'%';
 $('sbP').textContent=`${n} de ${g.length*2} aciertos · palabras dominadas: ${s.d.length} de ${W.length}`;
 drawTable();
}
function drawTable(){
 const inW=new Set([...word()[1]].map(c=>c.normalize('NFD')[0]));
 $('sbG').innerHTML=COLS.map(co=>[...co].map(c=>c===' '?'<span></span>':`<button class="jp${kanaOk(c)?' hecho':inW.has(c)?' esta':''}" data-sbk="${c}">${kata?K(c):c}</button>`).join('')).join('');
}
function look(){
 mode='ver';act=null;$('sbQ').textContent='Mira cada sílaba y di su sonido en voz alta.';$('sbS').textContent='';$('sbO').innerHTML='';$('sbF').textContent='';
 $('sbGo').hidden=false;$('sbGo').textContent=signs().some(cnt)?'Seguir practicando':'Empezar a practicar';drawWord();
}
function ask(){
 const p=signs().filter(c=>cnt(c)<2);if(!p.length)return fin();
 mode='q';const o=p.filter(c=>!act||hir(c)!==hir(act));act=shuf(o.length?o:p)[0];drawWord();
 const ok=R[hir(act)];
 $('sbGo').hidden=true;$('sbF').textContent='';$('sbQ').textContent=`¿Cómo suena esta sílaba en ${act>='ァ'?'katakana':'hiragana'}?`;$('sbS').textContent=act;
 $('sbO').innerHTML=shuf([ok,...shuf([...new Set(Object.values(R))].filter(x=>x!==ok)).slice(0,3)]).map(x=>`<button data-sbo="${x}">${x}</button>`).join('');
}
function answer(b){
 if(mode!=='q')return;mode='r';const h=hir(act),ok=R[h],good=b.dataset.sbo===ok;
 (s.n[word()[1]]=s.n[word()[1]]||{})[act]=good?cnt(act)+1:0;
 const dw=signs().every(c=>cnt(c)>1);if(dw&&!s.d.includes(word()[1]))s.d.push(word()[1]);
 saveS();
 $('sbO').querySelectorAll('button').forEach(x=>{x.disabled=true;if(x.dataset.sbo===ok)x.className='right'});if(!good)b.className='wrong';
 $('sbF').className='fb '+(good?'ok':'bad');
 $('sbF').textContent=good?`¡Bien! ${h} = ${K(h)} = ${ok}`:`Era «${ok}»: ${h} en hiragana, ${K(h)} en katakana. Volverá a salir.`;
 say(h);drawWord();$('sbGo').hidden=false;$('sbGo').textContent='Siguiente';
}
function fin(){
 mode='fin';drawWord();$('sbQ').textContent='¡Palabra dominada!';$('sbS').textContent=word()[1];$('sbO').innerHTML='';
 $('sbF').className='fb ok';$('sbF').textContent=[...word()[1]].map(c=>R[c]).join('-')+' = '+word()[2];
 $('sbGo').hidden=false;$('sbGo').textContent=s.d.length>=W.length?'Repasar todo desde el principio':'Siguiente palabra';
}
function nextWord(){
 if(s.d.length>=W.length){s.d=[];s.n={}}
 do{s.w=(s.w+1)%W.length}while(s.d.includes(word()[1]));saveS();look();
}

/* ---------- verbos y sus formas ---------- */
const V=[
['食','べる','た','comer',2,[['人','tejado'],['良','bueno']],'Bajo un tejado (人) hay algo bueno (良): ¡a comer!'],
['飲','む','の','beber',1,[['食','comer'],['欠','boca abierta']],'Junto a la comida (食), alguien abre la boca (欠) para beber.'],
['見','る','み','ver, mirar',2,[['目','ojo'],['儿','piernas']],'Un ojo enorme (目) con piernas (儿) que va mirándolo todo.'],
['聞','く','き','escuchar, preguntar',1,[['門','puerta'],['耳','oreja']],'Pegas la oreja (耳) a la puerta (門) para escuchar.'],
['話','す','はな','hablar',1,[['言','palabras'],['舌','lengua']],'Las palabras (言) salen de la lengua (舌): hablar.'],
['読','む','よ','leer',1,[['言','palabras'],['売','vender']],'Donde se venden (売) palabras (言) hay libros para leer.'],
['書','く','か','escribir',1,[['聿','pincel'],['日','como papel']],'Una mano con un pincel (聿) escribe sobre una hoja con renglones (日).'],
['買','う','か','comprar',1,[['罒','red'],['貝','concha']],'Las conchas (貝) eran dinero antiguo: llenas la red (罒) y vas a comprar.'],
['休','む','やす','descansar',1,[['亻','persona'],['木','árbol']],'Una persona (亻) apoyada en un árbol (木): está descansando.'],
['待','つ','ま','esperar',1,[['彳','camino'],['寺','templo']],'Vas por el camino (彳) hasta el templo (寺) y allí esperas.'],
['行','く','い','ir',1,[['彳','calle'],['亍','calle']],'Es el dibujo de un cruce de calles: elige una y ve.'],
['来','る','く','venir',3,[['一','línea'],['米','arroz']],'El arroz (米) con una línea encima (一): viene la cosecha.']];
const G={う:'わいって',く:'かきいて',す:'さしして',つ:'たちって',む:'まみんで',ぐ:'がぎいで',ぶ:'ばびんで',ぬ:'なにんで',る:'らりって'};
const f=Object.assign({k:{}},get('pr-verbos',{}));/* f.k[verbo]=[formas sabidas] */
let vi=0,test=false,seen=new Set();
const known=i=>f.k[V[i][0]]||[];
function forms(v){
 const [k,o,r,,g]=v,b=o.slice(0,-1);let nai,i,te,rn=r,ri=r;
 if(g===1){const e=o.slice(-1),x=G[e];nai=b+x[0];i=b+x[1];te=k==='行'?'って':b+x.slice(2)}
 else{nai=i=b;te=b+'て';if(g===3){rn='こ';ri='き'}}
 const ta=te.slice(0,-1)+(te.endsWith('で')?'だ':'た');
 return [['Diccionario',o,r],['Presente formal',i+'ます',ri],['Negativo formal',i+'ません',ri],['Pasado formal',i+'ました',ri],['Pasado negativo formal',i+'ませんでした',ri],['Forma て (unir, pedir)',te,ri],['Pasado informal',ta,ri],['Negativo informal',nai+'ない',rn],['Querer hacer',i+'たい',ri]];
}
function drawForms(){
 const v=V[vi],kn=known(vi);
 $('vfF').innerHTML=forms(v).map(([n,ok,r],i)=>{
  if(test&&i&&!seen.has(i))return `<button class="vff tapada" data-vfver="${i}"><small>${n}</small><b>?</b><small>Toca para ver</small></button>`;
  return `<div class="vff${kn.includes(i)?' hecho':''}"><small>${n}${kn.includes(i)?' · ✓ sabida':''}</small><b class="jp">${v[0]+ok}</b><small>${r+ok} · ${rom(r+ok)}</small><div class="vfa">${spk(r+ok)}${test&&i?`<button data-vfsi="${i}">La sabía</button><button data-vfno="${i}">Repasar</button>`:''}</div></div>`}).join('');
 $('vfP').textContent=`Formas sabidas de ${v[0]+v[1]}: ${kn.length} de 8 · verbos completos: ${V.filter((_,i)=>known(i).length>7).length} de ${V.length}`;
 $('vfL').innerHTML=V.map((x,i)=>`<button class="jp${known(i).length>7?' hecho':''}" data-vfi="${i}" aria-pressed="${i===vi}">${x[0]+x[1]}</button>`).join('');
}
function drawVerb(){
 const v=V[vi],[k,o,r,m,g,p,t]=v,e=o.slice(-1);seen=new Set();
 $('vfC').innerHTML=`<div class="jp vfk">${k}</div><div class="vfi"><div class="jp vfr">${r+o} ${spk(r+o)}</div><div><b>${m}</b> · ${rom(r+o)}</div><div class="vfg">${['','Grupo 1 (godan)','Grupo 2 (ichidan)','Irregular'][g]}</div></div><div class="vfz">${p.map(x=>`<div><span class="jp">${x[0]}</span>${x[1]}</div>`).join('')}</div><p class="vft"><b>Truco:</b> ${t}</p>`;
 $('vfR').textContent=k==='行'?'Excepción: acaba en く, pero su forma て es 行って (no 行いて).':g===3?'Irregular: la lectura del kanji cambia entre く, き y こ. Apréndelo de memoria.':g===2?'Regla: quita る y añade la terminación. La raíz nunca cambia.':`Regla: ${e} pasa a ${G[e][1]} antes de ます y a ${G[e][0]} antes de ない. En la forma て, ${e} se convierte en ${G[e].slice(2)}.`;
 drawForms();
}
function mark(i,yes){const k=V[vi][0],a=new Set(known(vi));yes?a.add(i):a.delete(i);f.k[k]=[...a];set('pr-verbos',f);if(!yes)seen.delete(i);drawForms()}

document.addEventListener('click',e=>{
 const t=e.target.closest('button');if(!t)return;const d=t.dataset;
 if(d.sbo!=null)answer(t);
 else if(d.sbk){$('sbI').textContent=`${d.sbk} = ${K(d.sbk)} = ${R[d.sbk]}${d.sbk==='を'?' (suena «o»)':''}`;say(d.sbk)}
 else if(t.id==='sbGo')mode==='fin'?nextWord():ask();
 else if(t.id==='sbLook')look();
 else if(t.id==='sbNext')nextWord();
 else if(t.id==='sbSw'){kata=!kata;t.textContent=kata?'Ver en hiragana':'Ver en katakana';drawTable()}
 else if(d.vfi!=null){vi=+d.vfi;drawVerb()}
 else if(d.vfver!=null){seen.add(+d.vfver);drawForms()}
 else if(d.vfsi!=null)mark(+d.vfsi,true);
 else if(d.vfno!=null)mark(+d.vfno,false);
 else if(t.id==='vfTest'){test=!test;seen=new Set();t.textContent=test?'Ver todas las formas':'Ponerme a prueba';drawForms()}
 else if(t.id==='vfNext'){vi=(vi+1)%V.length;drawVerb()}
});
window.__JPR={forms,V,rom,W};
look();drawVerb();
/* un verbo y una palabra nuevos cada mañana (los añade la tarea «Japonés diario») */
fetch('japones-extra.json').then(r=>r.ok?r.json():null).then(x=>{
 if(!x)return;
 (x.palabras||[]).forEach(p=>{if([...p.r].every(c=>R[c])&&!W.some(w=>w[1]===p.r))W.push([p.w,p.r,p.es])});
 (x.verbos||[]).forEach(v=>{if((v.g===2||G[v.o.slice(-1)])&&!V.some(y=>y[0]===v.k))V.push([v.k,v.o,v.r,v.es,v.g,v.p,v.t])});
 if(mode==='ver'){if(W[sw])s.w=sw;look()}else drawWord();
 drawForms();
}).catch(()=>{});
})();
