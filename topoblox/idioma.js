/* Topoblox by GeoIAN · idiomas: español (original), inglés y portugués de Brasil.
   El juego se escribe en español; aquí se traduce lo que se ve. Los números se reemplazan por # para que una frase sirva con cualquier valor.
   Para agregar una frase: "texto en español":["English","Português (Brasil)"]. Un texto sin traducción queda en español. */
(function () {
  'use strict';
  const L = { es: ['Español', 'ES', 'es-CL'], en: ['English', 'EN', 'en'], pt: ['Português (Brasil)', 'PT-BR', 'pt-BR'] };
  const D = window.TB_TEXTOS || {}, K = 'geoian.idioma', NUM = /[−-]?\d+(?:[.,\u00a0 ]\d+)*/g, INL = new Set(['B', 'I', 'STRONG', 'BR', 'SUB', 'SUP', 'KBD', 'U']);
  let lg = 'es'; const miss = new Set(), hecho = new WeakMap(), hechoA = new WeakMap(), cache = new Map();
  const guarda = v => { try { localStorage.setItem(K, v); } catch (e) { } };
  function ini() { const q = new URLSearchParams(location.search).get('lang'); if (q) { const k = q.toLowerCase().slice(0, 2); if (L[k]) return k; } try { const s = localStorage.getItem(K); if (L[s]) return s; } catch (e) { } return 'es'; }
  const nor = s => s.replace(/\s+/g, ' ').trim();
  /* inglés: 1.234,5 pasa a 1,234.5; el portugués usa el mismo formato que el español */
  const cifra = n => lg === 'en' && /,\d|\.\d{3}(?!\d)/.test(n) ? n.replace(/[.,]/g, c => c === ',' ? '.' : ',') : n;
  const LET = /[A-Za-zÁÉÍÓÚÑáéíóúñ]/, col = () => lg === 'en' ? 0 : 1;
  const PAT = Object.keys(D).filter(k => k.includes('*')).sort((a, b) => b.length - a.length).map(k => { const tk = k.match(/[#*]/g); return [new RegExp('^' + k.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/[#*]/g, c => c === '*' ? '(.+)' : '([−-]?\\d+(?:[.,\\u00a0 ]\\d+)*)') + '$'), tk, D[k]]; });
  function tr(s) {
    if (lg === 'es' || !s || !/[\dA-Za-zÁÉÍÓÚÑáéíóúñ]/.test(s)) return s;
    const c = cache.get(s); if (c !== undefined) return c;
    const a = s.match(/^\s*/)[0], z = s.match(/\s*$/)[0], t = nor(s); let r = LET.test(t) ? uno(t) : null;
    if (r === null) { if (LET.test(t)) miss.add(t.replace(NUM, '#')); r = t.replace(NUM, cifra); }
    r = a + r + z; if (cache.size > 4000) cache.clear(); cache.set(s, r); return r;
  }
  /* devuelve la traducción de una frase, o null si no la conoce */
  function uno(t) {
    const i = col(); if (D[t]) return D[t][i];
    const n = [], k = t.replace(NUM, m => { n.push(m); return '#'; }); if (D[k]) { let j = 0; return D[k][i].replace(/#/g, () => cifra(n[j++] || '')); }
    for (const p of PAT) { const m = t.match(p[0]); if (m) { const q = { '#': [], '*': [] }; p[1].forEach((c, j) => q[c].push(c === '#' ? cifra(m[j + 1]) : suave(m[j + 1]))); return p[2][i].replace(/[#*]/g, c => q[c].shift()); } }
    for (const sep of [' · ', ' — ', ': ']) if (t.includes(sep)) { let ok = false; const o = t.split(sep).map(x => { const y = LET.test(x) ? uno(x) : null; if (y !== null) { ok = true; return y; } return x.replace(NUM, cifra); }); if (ok) return o.join(sep); }
    return null;
  }
  const suave = x => { const y = uno(x); return y === null ? x.replace(NUM, cifra) : y; };
  const fuera = e => e.closest && e.closest('[data-no],script,style,svg,canvas,textarea');
  const hoja = e => { if (!e.firstChild) return false; let txt = false; for (const n of e.childNodes) { if (n.nodeType === 3) { if (n.data.trim()) txt = true; } else if (n.nodeType === 1) { if (!INL.has(n.tagName) || n.attributes.length || [...n.childNodes].some(x => x.nodeType === 1 && (!INL.has(x.tagName) || x.attributes.length))) return false; txt = true; } } return txt; };
  const ATR = ['placeholder', 'aria-label', 'title', 'alt'];
  function atr(e) { let m = hechoA.get(e); for (const a of ATR) { const v = e.getAttribute(a); if (v === null) continue; if (!m) hechoA.set(e, m = {}); const h = m[a]; if (h && h[1] === v && h[2] === lg) continue; const src = h && h[1] === v ? h[0] : v, o = tr(src); m[a] = [src, o, lg]; if (o !== v) e.setAttribute(a, o); } }
  function nodo(e) {
    if (e.nodeType === 3) { const p = e.parentElement; if (!p || fuera(p)) return; let q = p; while (q && INL.has(q.tagName) && !q.attributes.length && q.parentElement) { if (hoja(q.parentElement)) { q = q.parentElement; break; } if (!INL.has(q.parentElement.tagName)) break; q = q.parentElement; } if (hoja(q) && q.children.length) return elem(q); return texto(e); }
    if (e.nodeType !== 1 || fuera(e)) return; let q = e; if (INL.has(e.tagName) && !e.attributes.length && e.parentElement && hoja(e.parentElement)) q = e.parentElement; rec(q);
  }
  function rec(e) { if (e.nodeType === 3) return texto(e); if (e.nodeType !== 1 || /^(SCRIPT|STYLE|CANVAS|TEXTAREA)$/.test(e.tagName) || e.hasAttribute('data-no')) return; atr(e); if (e.tagName === 'svg') return; if (hoja(e) && e.children.length) return elem(e); for (const n of [...e.childNodes]) rec(n); }
  function texto(n) { const v = n.data; if (!v.trim()) return; const h = hecho.get(n); if (h && h[1] === v && h[2] === lg) return; const src = h && h[1] === v ? h[0] : v, o = tr(src); hecho.set(n, [src, o, lg]); if (o !== v) n.data = o; }
  function elem(e) { const v = e.innerHTML, h = hecho.get(e); if (h && h[1] === v && h[2] === lg) return; const src = h && h[1] === v ? h[0] : v, o = tr(src); if (o !== v) e.innerHTML = o; hecho.set(e, [src, e.innerHTML, lg]); }
  const ob = new MutationObserver(ms => { for (const m of ms) { if (m.type === 'attributes') { if (!fuera(m.target)) atr(m.target); } else if (m.type === 'characterData') nodo(m.target); else if (m.addedNodes.length) { if (m.target.isConnected && !fuera(m.target)) { if (hoja(m.target) && m.target.children.length) elem(m.target); else m.addedNodes.forEach(nodo); } } } });
  let act = false; function escucha(v) { if (v && !act) { ob.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATR }); act = true; } else if (!v && act) { ob.disconnect(); act = false; } }
  const tit = document.title;
  function pon(k, sin) {
    if (!L[k]) return; lg = k; cache.clear(); document.documentElement.lang = L[k][2]; if (!sin) guarda(k);
    escucha(false); const I = window.TBI; if (I && I.relabel) { try { I.relabel(); } catch (e) { } } rec(document.body); document.title = tr(tit); if (k !== 'es') escucha(true); botones();
    dispatchEvent(new CustomEvent('topoblox:idioma', { detail: k }));
  }
  function botones() { document.querySelectorAll('#lang,[data-lang]').forEach(c => { c.setAttribute('data-no', ''); if (!c.firstChild) { for (const k in L) { const b = document.createElement('button'); b.type = 'button'; b.dataset.l = k; b.textContent = L[k][1]; b.title = L[k][0]; b.lang = L[k][2]; b.setAttribute('aria-label', L[k][0]); b.onclick = e => { e.stopPropagation(); pon(k); }; c.append(b); } } c.querySelectorAll('button').forEach(b => { const s = b.dataset.l === lg; b.classList.toggle('on', s); b.setAttribute('aria-pressed', s); }); }); }
  window.TBIdioma = { tr, pon, miss, cifra, get actual() { return lg; } };
  pon(ini(), true);
})();
