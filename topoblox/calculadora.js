/* TOPOBLOX by GeoIAN · calculadora geodésica dentro del juego.
   Fórmulas de MensuraLab, ObraLab y el curso de fotogrametría, con los datos de la faena en curso.
   Autor: Ian Arias-Carrasco (GeoIAN) · Licencia MIT */
(function () {
  'use strict';
  const $ = s => document.querySelector(s), G = window.TopoGeo, I = () => window.TBI, B = $('#cBody');
  const TAB = [['nivel', 'Nivelación'], ['vuelo', 'Plan de vuelo'], ['coord', 'Coordenadas'], ['geod', 'Distancia y acimut'], ['area', 'Área'], ['num', 'Básica']];
  const n = (v, d = 3) => isFinite(v) ? v.toLocaleString('es-CL', { minimumFractionDigits: d, maximumFractionDigits: d }) : '—';
  const num = t => I().num(t), v = id => num($('#' + id).value), F = (id, t, val = '', ph = '') => `<div><label for="${id}">${t}</label><input type="text" id="${id}" inputmode="decimal" autocomplete="off" value="${val}" placeholder="${ph}"></div>`;
  const plain = (x, d = 3) => x == null || !isFinite(x) ? '' : (window.TBIdioma && TBIdioma.actual === 'en' ? x.toFixed(d) : x.toFixed(d).replace('.', ','));
  const husoS = (id, h) => `<div><label for="${id}">Huso</label><select id="${id}">${[18, 19, 12].map(z => `<option value="${z}"${z === h ? ' selected' : ''}>${z} Sur</option>`).join('')}</select></div>`;
  let cur = 'nivel';
  const pos = () => { const T = I(), Z = T.Z; if (!Z) return null; const p = T.mode === 'dron' ? T.D : T.mode === 'sonda' ? T.B : T.P0, e = T.EN(p.x, p.z); return { E: e[0], N: e[1], h: Z.L.h, H: T.mode === 'sonda' ? 0 : T.CT(p.y) }; };
  const ult = t => { const T = I(); return T.REC.filter(r => T.Z && r.key === T.Z.key && r.tipo.startsWith(t)); };
  const V = {
    nivel() {
      const T = I(), Z = T.Z, nv = Z && Z.key === 'obra' ? T.s.nv : null, cb = nv ? T.CT(T.W.tf[Z.bm[1] * Z.N + Z.bm[0]]) : null, li = nv && nv.LA != null && nv.LB != null && !nv.cota;
      B.innerHTML = `<p style="margin:0 0 8px;color:#cfdde6">${li ? 'Ya tienes las dos lecturas. Completa los dos cálculos y comprueba.' : 'Desde un punto de cota conocida, calcula la cota de otro con las lecturas de la mira.'}</p>
      <div class="g">${F('nA', 'Cota conocida, BM (m)', plain(cb))}${F('nLA', 'Lectura atrás (m)', nv ? plain(nv.LA) : '')}${F('nLB', 'Lectura adelante (m)', nv ? plain(nv.LB) : '')}</div>
      <table><tbody><tr><td>1. Cota instrumental = cota BM + lectura atrás</td><td>${li ? `<input type="text" id="nI" inputmode="decimal" autocomplete="off" aria-label="Cota instrumental">` : '<b id="nIr">—</b>'}</td></tr>
      <tr><td>2. Cota nueva = cota instrumental − lectura adelante</td><td>${li ? `<input type="text" id="nC" inputmode="decimal" autocomplete="off" aria-label="Cota nueva">` : '<b id="nCr">—</b>'}</td></tr></tbody></table>
      ${li ? '<button class="ac" id="nOk">Comprobar cota</button> <button id="nHe">Mostrar el primer paso</button><div class="msg" id="nM" hidden></div>' : ''}
      <div class="g" style="margin-top:12px">${F('nD', 'Distancia a la mira (m)', nv && nv.inst ? plain(Math.hypot(Z.bm[0] + .5 - nv.ix, Z.bm[1] + .5 - nv.iz), 2) : '50')}<div class="res" id="nCR" style="margin:0"></div></div>
      <p class="fx">Curvatura y refracción: C = (1 − k) · D² / (2R), con k = 0,13 y R = 6.371 km. Si las dos visuales miden lo mismo, este error se anula.</p>`;
      const c = () => { const A = v('nA'), a = v('nLA'), b = v('nLB'); if (!li) { $('#nIr').textContent = n(A + a) + ' m'; $('#nCr').textContent = n(A + a - b) + ' m'; } $('#nCR').innerHTML = `Error por curvatura y refracción: <b>${n(G.curvRef(v('nD')) * 1000, 2)} mm</b>`; };
      B.oninput = c; c();
      if (li) {
        const m = (ok, t) => { const e = $('#nM'); e.hidden = false; e.className = 'msg ' + (ok ? 'ok' : 'bad'); e.textContent = t; };
        $('#nHe').onclick = () => { $('#nI').value = plain(cb + nv.LA); m(true, 'La cota instrumental es la altura de la visual horizontal del nivel. Ahora réstale la lectura adelante.'); };
        $('#nOk').onclick = () => { const i = v('nI'), k = v('nC'); if (!isNaN(i) && Math.abs(i - cb - nv.LA) > .002) return m(false, 'Revisa el paso 1: suma la cota del BM y la lectura atrás.'); if (isNaN(k)) return m(false, 'Escribe la cota nueva, en metros y con tres decimales.'); if (T.checkCota(k)) { m(true, '¡Correcto! Cota del PR-2 = ' + n(k) + ' m.'); setTimeout(() => { $('#calc').hidden = true; }, 1300); } else m(false, 'Revisa el paso 2: cota instrumental menos lectura adelante.'); };
      }
    },
    vuelo() {
      const T = I(), Z = T.Z, puede = Z && Z.modes.includes('dron') && T.epp, k = Z ? Z.k : 1, H0 = k === 4 ? 50 : 25;
      B.innerHTML = `<div class="g">${F('vH', 'Altura sobre el terreno (m)', plain(H0, 0))}${F('vF', 'Traslape frontal (%)', '75')}${F('vL', 'Traslape lateral (%)', '65')}</div><div class="res" id="vR"></div>
      <p class="fx">Cámara de ejemplo: sensor de 13,2 × 8,8 mm, focal de 8,8 mm y 5.472 px de ancho. GSD = sensor × altura / (focal × píxeles). Base entre fotos = alto de la huella × (1 − traslape frontal). Separación entre líneas = ancho de la huella × (1 − traslape lateral).</p>
      ${puede ? '<button class="ac" id="vGo" style="margin-top:8px">Volar este plan con piloto automático</button><div class="msg bad" id="vM" hidden></div>' : '<small>Para volar un plan, entra a una faena con dron.</small>'}`;
      const c = () => { const H = v('vH'), f = v('vF'), l = v('vL'), q = G.vuelo(H, f, l), p = puede && H > 0 && f < 96 && l < 96 ? T.planWP(H, f, l) : null; $('#vR').innerHTML = `<div>GSD: <b>${n(q.gsd, 2)} cm/px</b></div><div>Huella de cada foto: <b>${n(q.w, 1)} × ${n(q.h, 1)} m</b></div><div>Base entre fotos: <b>${n(q.base, 1)} m</b></div><div>Separación entre líneas: <b>${n(q.sep, 1)} m</b></div>${p ? `<div>Fotos para esta faena: <b>${p.wp.length}</b></div><div>Líneas de vuelo: <b>${p.nx}</b></div>` : ''}`; };
      B.oninput = c; c();
      if (puede) $('#vGo').onclick = () => {
        const H = v('vH'), f = v('vF'), l = v('vL'), m = t => { $('#vM').hidden = false; $('#vM').textContent = t; };
        if (!(H > 0) || H > 120) return m('La altura debe ser de 120 m o menos.'); { const [a, b] = T.HR(); if (H < a * k || H > b * k) return m(`En esta faena vuela a ${T.HTX()} sobre el terreno o la estructura.`); }
        if (!(f >= 60 && f <= 85)) return m('El traslape frontal debe estar entre 60 % y 85 %.'); if (!(l >= 60 && l <= 85)) return m('El traslape lateral debe estar entre 60 % y 85 %.');
        const r = T.volarPlan(H, f, l); if (r) return m(`El plan pide ${r} fotos; el máximo del juego es 60. Sube la altura o baja el traslape.`); $('#calc').hidden = true;
      };
    },
    coord() {
      const p = pos() || { E: 350598.023, N: 6301359.764, h: 19 }, g = G.aGeo(p.E, p.N, p.h);
      B.innerHTML = `<b>De UTM a geográficas</b><div class="g">${F('cE', 'Este (m)', plain(p.E))}${F('cN', 'Norte (m)', plain(p.N))}${husoS('cH', p.h)}${F('cA', 'Altura (m)', plain(p.H || 0, 1))}</div><div class="res" id="c1"></div>
      <b style="display:block;margin-top:14px">De geográficas a UTM</b><div class="g">${F('cLa', 'Latitud (grados, sur negativo)', plain(g.lat, 8))}${F('cLo', 'Longitud (grados, oeste negativo)', plain(g.lon, 8))}${husoS('cH2', p.h)}</div><div class="res" id="c2"></div>
      <p class="fx">Elipsoide GRS80 y proyección UTM, la base de SIRGAS-Chile. El factor combinado pasa una distancia medida en terreno a distancia en la cuadrícula. Huso 12: Isla de Pascua.</p>`;
      const c = () => { const h = +$('#cH').value, E = v('cE'), N = v('cN'), a = G.aGeo(E, N, h), e = G.escala(a.lat, a.lon, h), ka = G.fAltura(a.lat, v('cA') || 0); $('#c1').innerHTML = isFinite(a.lat) ? `<div>Latitud: <b >${G.gms(a.lat, 'N', 'S')} (${n(a.lat, 8)}°)</b></div><div>Longitud: <b >${G.gms(a.lon, 'E', 'W')} (${n(a.lon, 8)}°)</b></div><div>Factor de escala: <b>${n(e.k, 8)}</b></div><div>Factor de altura: <b>${n(ka, 8)}</b></div><div>Factor combinado: <b>${n(e.k * ka, 8)}</b></div><div>100 m en terreno equivalen a <b>${n(100 * e.k * ka, 4)} m</b> en la cuadrícula</div><div>Convergencia de meridianos: <b >${G.gms(e.conv)}</b></div>` : 'Revisa las coordenadas.'; const u = G.aUTM(v('cLa'), v('cLo'), +$('#cH2').value); $('#c2').innerHTML = isFinite(u.E) ? `<div>Este: <b>${n(u.E)} m</b></div><div>Norte: <b>${n(u.N)} m</b></div>` : 'Revisa las coordenadas.'; };
      B.oninput = c; c();
    },
    geod() {
      const T = I(), r = T.REC.filter(x => T.Z && x.key === T.Z.key).slice(-2), p = pos(), a = r[0] || p || { E: 350598, N: 6301360 }, b = r[1] || (p ? { E: p.E + 50, N: p.N + 50 } : { E: 350698, N: 6301460 }), h = T.Z ? T.Z.L.h : 19;
      B.innerHTML = `<p style="margin:0 0 8px;color:#cfdde6">Usa los dos últimos puntos de tu libreta o escribe otros.</p><div class="g">${F('gE1', 'Este A (m)', plain(a.E))}${F('gN1', 'Norte A (m)', plain(a.N))}${F('gE2', 'Este B (m)', plain(b.E))}${F('gN2', 'Norte B (m)', plain(b.N))}${husoS('gH', h)}</div><div class="res" id="g1"></div>
      <b style="display:block;margin-top:14px">Radiación: de A, con acimut y distancia</b><div class="g">${F('gAz', 'Acimut (grados)', '45')}${F('gD', 'Distancia horizontal (m)', '100')}</div><div class="res" id="g2"></div>
      <p class="fx">Distancia en la cuadrícula: raíz de ΔE² + ΔN². Acimut: arcotangente de ΔE / ΔN. Distancia geodésica: fórmula inversa de Vincenty sobre GRS80. Radiación: E = Eₐ + D · sen Az; N = Nₐ + D · cos Az.</p>`;
      const c = () => { const A = { E: v('gE1'), N: v('gN1') }, C = { E: v('gE2'), N: v('gN2') }, h = +$('#gH').value, q = G.plano(A, C), g = G.inverso(G.aGeo(A.E, A.N, h), G.aGeo(C.E, C.N, h)); $('#g1').innerHTML = isFinite(q.d) && g ? `<div>Distancia en la cuadrícula: <b>${n(q.d)} m</b></div><div>Acimut de cuadrícula: <b >${G.gms(q.az)}</b></div><div>Distancia geodésica: <b>${n(g.s)} m</b></div><div>Acimut geodésico: <b >${G.gms(g.az12)}</b></div><div >ΔE <b>${n(q.dE)} m</b> · ΔN <b>${n(q.dN)} m</b></div>` : 'Revisa las coordenadas.'; const r = G.radiar(A, v('gAz'), v('gD')); $('#g2').innerHTML = `<div>Este: <b>${n(r.E)} m</b></div><div>Norte: <b>${n(r.N)} m</b></div>`; };
      B.oninput = c; c();
    },
    area() {
      const T = I(), s = T.s, mj = s && s.mj && s.mj.every(Boolean) ? s.mj : null, r = mj || ult('GNSS').slice(-8).map(x => [x.E, x.N]), t = (r.length >= 3 ? r : [[676950, 5424700], [677020, 5424705], [677015, 5424780], [676945, 5424775]]).map(p => plain(p[0]) + ' ; ' + plain(p[1])).join('\n');
      B.innerHTML = `<label for="aT">Vértices en orden, uno por línea: Este ; Norte</label><textarea id="aT">${t}</textarea><div class="res" id="aR"></div><p class="fx">Fórmula de Gauss: A = |Σ (Eᵢ · Nᵢ₊₁ − Eᵢ₊₁ · Nᵢ)| / 2. Superficie mínima de un predio rústico: 0,5 ha (DL 3.516).</p>`;
      const c = () => { const P = $('#aT').value.split('\n').map(l => l.split(/;|\t/).map(num)).filter(p => p.length > 1 && isFinite(p[0]) && isFinite(p[1])).map(p => ({ E: p[0], N: p[1] })); if (P.length < 3) { $('#aR').textContent = 'Escribe al menos tres vértices.'; return; } const q = G.area(P); $('#aR').innerHTML = `<div>Área: <b>${n(q.A, 2)} m²</b></div><div>Hectáreas: <b>${n(q.A / 1e4, 4)} ha</b></div><div>Perímetro: <b>${n(q.per)} m</b></div>`; };
      B.oninput = c; c();
    },
    num() {
      const K = ['7', '8', '9', '÷', '(', '4', '5', '6', '×', ')', '1', '2', '3', '−', 'C', '0', ',', '⌫', '+', '='];
      B.innerHTML = `<input type="text" id="kI" aria-label="Operación" inputmode="none" autocomplete="off" style="font-size:22px;text-align:right"><div class="res" style="text-align:right;font-size:22px"><b id="kR">0</b></div><div class="keys">${K.map(k => `<button data-k="${k}"${k === '=' ? ' class="ac"' : ''}>${k}</button>`).join('')}</div>`;
      const i = $('#kI'), c = () => { const r = calc(i.value); $('#kR').textContent = r == null ? '…' : r.toLocaleString('es-CL', { maximumFractionDigits: 6 }); return r; };
      B.oninput = c; B.querySelector('.keys').onclick = e => { const k = e.target.dataset.k; if (!k) return; if (k === 'C') i.value = ''; else if (k === '⌫') i.value = i.value.slice(0, -1); else if (k === '=') { const r = c(); if (r != null) i.value = String(+r.toFixed(9)).replace('.', ','); } else i.value += k; c(); };
    }
  };
  /* evaluador aritmético sin eval: suma, resta, multiplicación, división y paréntesis */
  function calc(t) {
    const s = t.replace(/,/g, '.').replace(/×/g, '*').replace(/÷/g, '/').replace(/−/g, '-').replace(/\s/g, ''); let p = 0; if (!s) return 0;
    const at = () => { if (s[p] === '-') { p++; return -at(); } if (s[p] === '+') { p++; return at(); } if (s[p] === '(') { p++; const r = ex(); if (s[p++] !== ')') throw 0; return r; } const m = /^\d*\.?\d+|^\d+\.?/.exec(s.slice(p)); if (!m) throw 0; p += m[0].length; return +m[0]; };
    const te = () => { let r = at(); while (s[p] === '*' || s[p] === '/') r = s[p++] === '*' ? r * at() : r / at(); return r; }, ex = () => { let r = te(); while (s[p] === '+' || s[p] === '-') r = s[p++] === '+' ? r + te() : r - te(); return r; };
    try { const r = ex(); return p === s.length && isFinite(r) ? r : null; } catch (e) { return null; }
  }
  function tab(k) { cur = k; $('#cTabs').innerHTML = TAB.map(([i, t]) => `<button data-c="${i}" class="${i === k ? 'on' : ''}" aria-pressed="${i === k}">${t}</button>`).join(''); B.oninput = null; V[k](); }
  $('#cTabs').addEventListener('click', e => { const b = e.target.closest('[data-c]'); if (b) tab(b.dataset.c); });
  const def = () => { const T = I(), m = T.mode; if (!T.Z) return cur; return m === 'nivel' ? 'nivel' : m === 'dron' ? 'vuelo' : T.Z.key === 'sur' ? 'area' : m === 'et' || m === 'ctrl' ? 'geod' : m === 'pie' || m === 'sonda' ? 'coord' : cur; };
  window.TBCalc = { open(k) { $('#calc').hidden = false; tab(k || def()); $('#calc .pn').scrollTop = 0; }, calc };
})();
