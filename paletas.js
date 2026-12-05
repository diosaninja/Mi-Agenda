/* =========================================================
   Mi Agenda · Paletas compartidas (paletas.js)
   Un solo sitio para tus paletas: Colorear, Lettering y
   Mi Libreta leen y guardan aquí. Se sincroniza con el resto
   de Mi Agenda (iPad, iPhone y Mac).
   Incluye el Creador de paletas: desde un color o desde una foto.
   ========================================================= */
(function () {
  'use strict';
  if (window.Paletas) return;

  const KEY = 'ma-paletas';
  const MIG = 'ma-paletas-mig:';

  /* ---------- colores ---------- */
  function hex(h) {
    if (typeof h !== 'string') return null;
    h = h.trim().toLowerCase();
    if (/^#?[0-9a-f]{3}$/.test(h)) { h = h.replace('#', ''); h = '#' + h[0] + h[0] + h[1] + h[1] + h[2] + h[2]; }
    if (/^[0-9a-f]{6}$/.test(h)) h = '#' + h;
    return /^#[0-9a-f]{6}$/.test(h) ? h : null;
  }
  function toHsl(h) {
    h = hex(h) || '#888888';
    let r = parseInt(h.slice(1, 3), 16) / 255, g = parseInt(h.slice(3, 5), 16) / 255, b = parseInt(h.slice(5, 7), 16) / 255;
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2;
    let H = 0, S = 0;
    if (mx !== mn) {
      const d = mx - mn;
      S = l > .5 ? d / (2 - mx - mn) : d / (mx + mn);
      H = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
      H *= 60;
    }
    return [H, S * 100, l * 100];
  }
  function fromHsl(H, S, L) {
    H = ((H % 360) + 360) % 360; S = Math.max(0, Math.min(100, S)) / 100; L = Math.max(0, Math.min(100, L)) / 100;
    const k = n => (n + H / 30) % 12, a = S * Math.min(L, 1 - L);
    const f = n => L - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
    return '#' + [f(0), f(8), f(4)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('');
  }
  const lum = h => toHsl(h)[2];
  function hueName(H, S, L) {
    if (S < 12) return L > 70 ? 'Neutros claros' : L < 30 ? 'Neutros oscuros' : 'Grises';
    const n = [[15, 'Rojo'], [40, 'Naranja'], [65, 'Amarillo'], [160, 'Verde'], [195, 'Turquesa'], [250, 'Azul'], [290, 'Violeta'], [335, 'Rosa'], [360, 'Rojo']];
    for (const [lim, name] of n) if (H < lim) return name;
    return 'Rojo';
  }

  /* ---------- almacén ---------- */
  const uid = () => 'p' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  function clean(p) {
    const seen = new Set(), colors = [];
    for (const c of (p.colors || [])) {
      const o = typeof c === 'string' ? { hex: c } : c || {};
      const h = hex(o.hex); if (!h || seen.has(h)) continue; seen.add(h);
      colors.push(o.name ? { hex: h, name: String(o.name).slice(0, 60) } : { hex: h });
    }
    return { id: String(p.id || uid()), name: String(p.name || 'Mi paleta').trim().slice(0, 40) || 'Mi paleta', colors };
  }
  let lastRaw = null;
  function raw() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function list() {
    try { const d = JSON.parse(raw() || 'null'); return d && Array.isArray(d.list) ? d.list.filter(p => p && p.id).map(clean) : []; }
    catch (e) { return []; }
  }
  function setAll(arr) {
    const v = JSON.stringify({ v: 1, list: (arr || []).map(clean) });
    if (v === raw()) return;
    try { localStorage.setItem(KEY, v); } catch (e) { alert('No hay espacio para guardar la paleta.'); return; }
    fire();
  }
  function get(id) { return list().find(p => p.id === id) || null; }
  function upsert(p) {
    p = clean(p); const all = list(); const i = all.findIndex(x => x.id === p.id);
    if (i >= 0) all[i] = p; else all.push(p);
    setAll(all); return p;
  }
  function remove(id) { setAll(list().filter(p => p.id !== id)); }
  const subs = new Set();
  function fire() { lastRaw = raw(); const l = list(); subs.forEach(f => { try { f(l); } catch (e) { console.error(e); } }); }
  function onChange(f) { subs.add(f); return () => subs.delete(f); }
  lastRaw = raw();
  window.addEventListener('storage', e => { if (e.key === KEY) fire(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden && raw() !== lastRaw) fire(); });

  /* Pasa una sola vez las paletas que ya tenía cada app al almacén común */
  function migrate(app, arr) {
    try { if (localStorage.getItem(MIG + app)) return false; } catch (e) { return false; }
    const all = list();
    for (const p0 of (arr || [])) {
      const p = clean(p0); if (!p.colors.length) continue;
      const same = all.find(x => x.id === p.id || x.name.toLocaleLowerCase('es') === p.name.toLocaleLowerCase('es'));
      if (same) {
        const have = new Set(same.colors.map(c => c.hex));
        p.colors.forEach(c => { if (!have.has(c.hex)) same.colors.push(c); });
      } else all.push(p);
    }
    setAll(all);
    try { localStorage.setItem(MIG + app, String(Date.now())); } catch (e) { }
    return true;
  }

  /* ---------- generador ---------- */
  const MODES = [
    ['mono', 'Monocromática', 'Un color, de claro a oscuro'],
    ['analoga', 'Análoga', 'Colores vecinos, armoniosa'],
    ['comple', 'Complementaria', 'Opuestos, mucho contraste'],
    ['triada', 'Triádica', 'Tres colores equilibrados'],
    ['pastel', 'Pastel', 'Suave y luminosa'],
    ['tierra', 'Tierra', 'Apagada y natural'],
    ['acuarela', 'Acuarela', 'Transparente y ligera']
  ];
  function generate(base, mode, opts) {
    opts = opts || {};
    const [H, S0] = toHsl(base);
    const S = Math.max(30, Math.min(85, S0 < 8 ? 45 : S0));
    const j = opts.seed ? (() => { let s = opts.seed; return a => { s = (s * 9301 + 49297) % 233280; return (s / 233280 - .5) * 2 * a; }; })() : () => 0;
    const out = [];
    const add = (h, s, l) => out.push(fromHsl(h + j(8), s + j(8), l + j(4)));
    const tones = (h, ls, s) => ls.forEach(l => add(h, (s || S) * (l > 80 ? .8 : 1), l));
    switch (mode) {
      case 'mono': tones(H, [93, 82, 70, 58, 46, 35, 25, 16]); break;
      case 'analoga': [-30, 0, 30].forEach(d => tones(H + d, [80, 58, 36])); break;
      case 'comple': [0, 180].forEach(d => tones(H + d, [85, 65, 45, 28])); break;
      case 'triada': [0, 120, 240].forEach(d => tones(H + d, [78, 55, 33])); break;
      case 'pastel': for (let k = 0; k < 8; k++) add(H + k * 45, 62, k % 2 ? 82 : 87); break;
      case 'tierra': [[-20, 30, 78], [0, 38, 62], [15, 35, 45], [-10, 30, 30], [40, 25, 55], [60, 22, 38], [25, 40, 70], [0, 20, 20]].forEach(([d, s, l]) => add(H + d, s, l)); break;
      case 'acuarela': [-40, -20, 0, 20, 40, 60].forEach((d, i) => add(H + d, S * .75, i % 2 ? 70 : 78)); tones(H, [55, 40], S * .8); break;
      default: tones(H, [80, 60, 40]);
    }
    let res = fit([...new Set(out)], opts.count);
    if (opts.neutros) res.push(fromHsl(H, 30, 95), fromHsl(H, 12, 18));
    return [...new Set(res)];
  }

  /* Ajusta una lista al número de colores pedido: añade tonos intermedios o quita de forma repartida */
  function mix(a, b) { const x = toHsl(a), y = toHsl(b); let dh = y[0] - x[0]; if (dh > 180) dh -= 360; if (dh < -180) dh += 360; return fromHsl(x[0] + dh / 2, (x[1] + y[1]) / 2, (x[2] + y[2]) / 2); }
  function fit(list, n) {
    if (!n || !list.length || list.length === n) return list;
    let l = list.slice();
    while (l.length < n) {
      let bi = 0, bd = -1;
      for (let i = 0; i < l.length - 1; i++) { const a = toHsl(l[i]), b = toHsl(l[i + 1]); const d = Math.abs(a[2] - b[2]) + Math.min(Math.abs(a[0] - b[0]), 360 - Math.abs(a[0] - b[0])) / 3; if (d > bd) { bd = d; bi = i; } }
      if (l.length < 2) { const [h, s, L] = toHsl(l[0]); l.push(fromHsl(h, s, L > 50 ? L - 25 : L + 25)); continue; }
      l.splice(bi + 1, 0, mix(l[bi], l[bi + 1]));
    }
    if (l.length > n) l = Array.from({ length: n }, (_, i) => l[Math.round(i * (l.length - 1) / (n - 1))]);
    return l;
  }

  /* Saca los colores principales de una foto */
  function fromImage(file, n) {
    n = n || 8;
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(file), img = new Image();
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('No pude abrir la foto')); };
      img.onload = () => {
        const sc = Math.min(1, 140 / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * sc)), h = Math.max(1, Math.round(img.height * sc));
        const c = document.createElement('canvas'); c.width = w; c.height = h;
        const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, w, h);
        URL.revokeObjectURL(url);
        const d = x.getImageData(0, 0, w, h).data, px = [];
        for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 200) px.push([d[i], d[i + 1], d[i + 2]]);
        if (!px.length) { rej(new Error('La foto no tiene colores')); return; }
        const dist = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
        const cs = [px[Math.floor(px.length / 2)].slice()];
        while (cs.length < n) {
          let best = null, bd = -1;
          for (let i = 0; i < px.length; i += 7) { const m = Math.min(...cs.map(cc => dist(cc, px[i]))); if (m > bd) { bd = m; best = px[i]; } }
          if (!best || bd < 30) break; cs.push(best.slice());
        }
        for (let it = 0; it < 10; it++) {
          const sum = cs.map(() => [0, 0, 0, 0]);
          for (const p of px) { let bi = 0, bd = Infinity; cs.forEach((cc, i) => { const dd = dist(cc, p); if (dd < bd) { bd = dd; bi = i; } }); const s = sum[bi]; s[0] += p[0]; s[1] += p[1]; s[2] += p[2]; s[3]++; }
          sum.forEach((s, i) => { if (s[3]) cs[i] = [s[0] / s[3], s[1] / s[3], s[2] / s[3]]; });
        }
        const hx = cs.map(cc => '#' + cc.map(v => Math.round(v).toString(16).padStart(2, '0')).join(''));
        res([...new Set(hx)].sort((a, b) => lum(b) - lum(a)));
      };
      img.src = url;
    });
  }

  /* ---------- Creador (ventana) ---------- */
  const CSS = `
.pc-ov{position:fixed;inset:0;z-index:2147483000;background:rgba(20,18,16,.38);display:flex;align-items:flex-end;justify-content:center;font:15px/1.4 -apple-system,BlinkMacSystemFont,"Helvetica Neue",sans-serif;-webkit-text-size-adjust:100%}
@media(min-width:620px){.pc-ov{align-items:center}}
.pc-box{--bg:#fbfaf7;--fg:#2b2a28;--mut:#7a746c;--line:rgba(0,0,0,.1);--chip:#efebe4;--acc:#2b2a28;--onacc:#fff;background:var(--bg);color:var(--fg);width:100%;max-width:560px;max-height:92vh;overflow:auto;border-radius:20px 20px 0 0;padding:16px 18px calc(16px + env(safe-area-inset-bottom));box-sizing:border-box;-webkit-overflow-scrolling:touch}
@media(min-width:620px){.pc-box{border-radius:20px}}
.pc-dark .pc-box{--bg:#232220;--fg:#f1ede6;--mut:#a59e94;--line:rgba(255,255,255,.12);--chip:#34322f;--acc:#f1ede6;--onacc:#232220}
@media(prefers-color-scheme:dark){.pc-auto .pc-box{--bg:#232220;--fg:#f1ede6;--mut:#a59e94;--line:rgba(255,255,255,.12);--chip:#34322f;--acc:#f1ede6;--onacc:#232220}}
.pc-box *{box-sizing:border-box}
.pc-hd{display:flex;align-items:center;justify-content:space-between;margin-bottom:12px}
.pc-hd b{font-size:18px;font-weight:600}
.pc-x{border:0;background:var(--chip);color:var(--fg);width:36px;height:36px;border-radius:50%;font-size:16px}
.pc-tabs{display:flex;gap:6px;background:var(--chip);padding:4px;border-radius:12px;margin-bottom:14px}
.pc-tabs button{flex:1;border:0;background:transparent;color:var(--fg);padding:9px;border-radius:9px;font:inherit}
.pc-tabs button.on{background:var(--bg);font-weight:600;box-shadow:0 1px 3px rgba(0,0,0,.12)}
.pc-base{display:flex;align-items:center;gap:12px;margin-bottom:12px}
.pc-base input[type=color]{width:56px;height:56px;border:0;padding:0;border-radius:14px;background:none;-webkit-appearance:none;appearance:none}
.pc-base input[type=color]::-webkit-color-swatch-wrapper{padding:0}.pc-base input[type=color]::-webkit-color-swatch{border:1px solid var(--line);border-radius:14px}
.pc-base code{color:var(--mut);font-size:13px}
.pc-sub{font-size:12px;color:var(--mut);text-transform:uppercase;letter-spacing:.04em;margin:12px 0 6px}
.pc-modes{display:flex;flex-wrap:wrap;gap:6px}
.pc-modes button{border:1px solid var(--line);background:var(--bg);color:var(--fg);border-radius:999px;padding:8px 13px;font:inherit;font-size:14px}
.pc-modes button.on{background:var(--acc);color:var(--onacc);border-color:var(--acc)}
.pc-desc{font-size:13px;color:var(--mut);min-height:18px;margin-top:6px}
.pc-row{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin-top:10px}
.pc-row label{display:flex;align-items:center;gap:6px;font-size:14px}
.pc-btn{border:1px solid var(--line);background:var(--chip);color:var(--fg);border-radius:10px;padding:9px 14px;font:inherit;font-size:14px}
.pc-btn.pri{background:var(--acc);color:var(--onacc);border-color:var(--acc);font-weight:600}
.pc-photo{display:flex;gap:12px;align-items:center}
.pc-photo img{width:72px;height:72px;object-fit:cover;border-radius:12px;display:none}
.pc-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(54px,1fr));gap:8px;margin-top:6px}
.pc-sw{position:relative;aspect-ratio:1;border-radius:12px;border:1px solid var(--line);padding:0}
.pc-sw span{position:absolute;left:0;right:0;bottom:3px;font-size:10px;font-family:ui-monospace,Menlo,monospace;text-align:center}
.pc-sw i{position:absolute;top:-6px;right:-6px;width:22px;height:22px;border-radius:50%;background:var(--bg);color:var(--fg);border:1px solid var(--line);font-style:normal;font-size:12px;line-height:20px;text-align:center}
.pc-add{aspect-ratio:1;border-radius:12px;border:1.5px dashed var(--line);background:transparent;color:var(--mut);font-size:22px}
.pc-name{width:100%;border:1px solid var(--line);background:var(--bg);color:var(--fg);border-radius:10px;padding:11px 12px;font:inherit;font-size:16px}
.pc-ft{display:flex;gap:8px;justify-content:flex-end;margin-top:16px}
.pc-hint{font-size:12px;color:var(--mut);margin-top:6px}
.pc-hide{display:none!important}`;
  function css() {
    if (document.getElementById('pc-css')) return;
    const s = document.createElement('style'); s.id = 'pc-css'; s.textContent = CSS; document.head.appendChild(s);
  }
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /* opts: {base, edit:{id,name,colors}, dark:true|false, onSave(p)} */
  function openCreator(opts) {
    opts = opts || {};
    css();
    const editing = opts.edit ? clean(opts.edit) : null;
    let base = hex(opts.base) || (editing && editing.colors[0] && editing.colors[0].hex) || '#c2697a';
    let mode = editing ? null : 'analoga', neutros = true, seed = 0, tab = 'color', count = 8, photo = null, ncol = 0;
    let colors = editing ? editing.colors.map(c => ({ ...c })) : generate(base, mode, { neutros }).map(h => ({ hex: h }));
    let nameTouched = !!editing;

    const ov = document.createElement('div');
    ov.className = 'pc-ov ' + (opts.dark === true ? 'pc-dark' : opts.dark === false ? '' : 'pc-auto');
    ov.innerHTML = `<div class="pc-box" role="dialog" aria-label="Creador de paletas">
 <div class="pc-hd"><b>${editing ? 'Editar paleta' : 'Creador de paletas'}</b><button class="pc-x" data-a="close" aria-label="Cerrar">✕</button></div>
 <div class="pc-tabs"><button data-t="color" class="on">🎨 Desde un color</button><button data-t="foto">📷 Desde una foto</button></div>
 <div data-p="color">
  <div class="pc-base"><input type="color" value="${base}" aria-label="Color base"><div><div>Color base</div><code>${base}</code></div></div>
  <div class="pc-sub">Combinación</div>
  <div class="pc-modes">${MODES.map(m => `<button data-m="${m[0]}" class="${m[0] === mode ? 'on' : ''}">${m[1]}</button>`).join('')}</div>
  <div class="pc-desc"></div>
  <div class="pc-row"><label>Colores <select data-a="ncol"><option value="0">Automático</option>${[6, 8, 10, 12, 14, 16, 18, 20].map(n => `<option value="${n}">${n}</option>`).join('')}</select></label></div>
  <div class="pc-row"><label><input type="checkbox" data-a="neu" checked> Añadir neutros (fondo y contorno)</label><button class="pc-btn" data-a="otra">↻ Otra versión</button></div>
 </div>
 <div data-p="foto" class="pc-hide">
  <div class="pc-photo"><img alt=""><div><button class="pc-btn" data-a="pick">Elegir foto</button><div class="pc-hint">De la Fototeca, de Archivos o una captura</div></div></div>
  <div class="pc-row"><label>Colores <select data-a="count">${[5, 6, 8, 10, 12, 14, 16, 18, 20].map(n => `<option ${n === 8 ? 'selected' : ''}>${n}</option>`).join('')}</select></label></div>
  <input type="file" accept="image/*" class="pc-hide" data-a="file">
 </div>
 <div class="pc-sub">Tu paleta</div>
 <div class="pc-grid"></div>
 <div class="pc-hint">Toca un color para cambiarlo · ✕ para quitarlo · ＋ para añadir</div>
 <div class="pc-sub">Nombre</div>
 <input class="pc-name" maxlength="40" placeholder="Mi paleta">
 <div class="pc-ft"><button class="pc-btn" data-a="close">Cancelar</button><button class="pc-btn pri" data-a="save">Guardar paleta</button></div>
 <input type="color" class="pc-hide" data-a="edit">
</div>`;
    document.body.appendChild(ov);
    const $ = s => ov.querySelector(s);
    const grid = $('.pc-grid'), nameIn = $('.pc-name'), editIn = $('[data-a=edit]');
    let editIdx = -1;

    function autoName() {
      if (nameTouched) return;
      if (tab === 'foto') { nameIn.value = 'Paleta de foto'; return; }
      const [H, S, L] = toHsl(base), m = MODES.find(x => x[0] === mode);
      nameIn.value = S < 12 ? (m ? m[1] : 'Mi paleta') : hueName(H, S, L) + (m ? ' · ' + m[1].toLowerCase() : '');
    }
    function paint() {
      grid.innerHTML = colors.map((c, i) => `<button class="pc-sw" data-i="${i}" style="background:${c.hex}" title="${esc(c.name || c.hex)}"><span style="color:${lum(c.hex) > 55 ? '#2b2a28' : '#fff'}">${c.hex.slice(1)}</span><i data-del="${i}" aria-label="Quitar">✕</i></button>`).join('') +
        (colors.length < 30 ? '<button class="pc-add" data-add aria-label="Añadir color">＋</button>' : '');
      const m = MODES.find(x => x[0] === mode);
      $('.pc-desc').textContent = m ? m[2] : (editing ? 'Elige una combinación para generar colores nuevos' : '');
      ov.querySelectorAll('.pc-modes button').forEach(b => b.classList.toggle('on', b.dataset.m === mode));
      $('.pc-base code').textContent = base;
    }
    function regen() { if (!mode) return; colors = generate(base, mode, { neutros, seed, count: ncol ? Math.max(1, ncol - (neutros ? 2 : 0)) : 0 }).map(h => ({ hex: h })); autoName(); paint(); }
    function close() { ov.remove(); }

    ov.addEventListener('click', e => {
      if (e.target === ov) { close(); return; }
      const t = e.target.closest('button,[data-del]'); if (!t) return;
      if (t.dataset.del != null) { e.stopPropagation(); colors.splice(+t.dataset.del, 1); paint(); return; }
      if (t.dataset.t) {
        tab = t.dataset.t;
        ov.querySelectorAll('.pc-tabs button').forEach(b => b.classList.toggle('on', b === t));
        $('[data-p=color]').classList.toggle('pc-hide', tab !== 'color'); $('[data-p=foto]').classList.toggle('pc-hide', tab !== 'foto');
        if (tab === 'foto' && !photo) $('[data-a=file]').click();
        return;
      }
      if (t.dataset.m) { mode = t.dataset.m; seed = 0; regen(); return; }
      if (t.hasAttribute('data-add')) { editIdx = colors.length; editIn.value = colors.length ? colors[colors.length - 1].hex : base; editIn.click(); return; }
      if (t.classList.contains('pc-sw')) { editIdx = +t.dataset.i; editIn.value = colors[editIdx].hex; editIn.click(); return; }
      const a = t.dataset.a;
      if (a === 'close') close();
      else if (a === 'otra') { if (!mode) mode = 'analoga'; seed = 1 + Math.floor(Math.random() * 99999); regen(); }
      else if (a === 'pick') $('[data-a=file]').click();
      else if (a === 'save') {
        if (!colors.length) { alert('Añade al menos un color.'); return; }
        const name = nameIn.value.trim() || 'Mi paleta';
        const p = upsert({ id: editing ? editing.id : uid(), name, colors });
        close();
        if (opts.onSave) opts.onSave(p);
      }
    });
    $('.pc-base input').addEventListener('input', e => { base = hex(e.target.value) || base; if (!mode) mode = 'analoga'; regen(); });
    $('[data-a=ncol]').addEventListener('change', e => { ncol = +e.target.value; if (!mode) mode = 'analoga'; regen(); });
    $('[data-a=neu]').addEventListener('change', e => { neutros = e.target.checked; regen(); });
    nameIn.addEventListener('input', () => { nameTouched = true; });
    editIn.addEventListener('change', () => {
      const h = hex(editIn.value); if (!h || editIdx < 0) return;
      if (editIdx >= colors.length) colors.push({ hex: h }); else colors[editIdx] = { hex: h };
      editIdx = -1; paint();
    });
    async function fromPhoto() {
      if (!photo) return;
      try { colors = (await fromImage(photo, count)).map(h => ({ hex: h })); mode = null; autoName(); paint(); }
      catch (err) { alert(err.message); }
    }
    $('[data-a=file]').addEventListener('change', e => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      photo = f; const im = $('.pc-photo img'); im.src = URL.createObjectURL(f); im.style.display = 'block';
      fromPhoto();
    });
    $('[data-a=count]').addEventListener('change', e => { count = +e.target.value; fromPhoto(); });

    if (editing) nameIn.value = editing.name; else autoName();
    paint();
    return { close };
  }

  window.Paletas = { KEY, list, get, setAll, upsert, remove, onChange, migrate, generate, fromImage, openCreator, hex, MODES };
})();
