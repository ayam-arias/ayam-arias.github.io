/* TOPOBLOX by GeoIAN · ficha del lugar real, patrimonio e imagen satelital.
   Usa datos.js y geo.js. Autor: Ian Arias-Carrasco (GeoIAN) · Licencia MIT */
(function () {
  'use strict';
  const $ = s => document.querySelector(s), I = () => window.TBI, G = window.TopoGeo, L = window.TB_LUGAR, P = window.TB_PATRIMONIO;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const n = (v, d) => v.toLocaleString('es-CL', { minimumFractionDigits: d, maximumFractionDigits: d });
  const com = (f, w) => 'https://commons.wikimedia.org/wiki/Special:FilePath/' + encodeURIComponent(f) + '?width=' + w;
  const pag = f => 'https://commons.wikimedia.org/wiki/File:' + encodeURIComponent(f.replace(/ /g, '_'));
  const li = a => '<ul>' + a.map(t => `<li>${esc(t)}</li>`).join('') + '</ul>';
  function patrimonio(p) {
    return `<h3 class="px" style="font-size:20px;margin:16px 0 2px">${esc(p.n)}</h3><b style="color:#7fd0ea">${esc(p.cat)}</b>
      <dl>${p.dec ? `<dt>Protección</dt><dd>${esc(p.dec)}</dd>` : ''}${p.cod ? `<dt>Código CMN</dt><dd>${esc(p.cod)}</dd>` : ''}${p.per ? `<dt>Construcción</dt><dd>${esc(p.per)}</dd>` : ''}${p.mat ? `<dt>Material</dt><dd>${esc(p.mat)}</dd>` : ''}${p.val ? `<dt>Valor</dt><dd>${esc(p.val)}</dd>` : ''}</dl>
      ${p.h.map(t => `<p style="margin:6px 0">${esc(t)}</p>`).join('')}
      <div class="gal">${p.img.map(m => `<figure><a href="${pag(m.f)}" target="_blank" rel="noopener"><img loading="lazy" src="${com(m.f, 520)}" alt="${esc(m.t)}" onerror="this.style.display='none'"></a><figcaption>${esc(m.t)}. <span>${esc(m.y)}</span><small data-no>${esc(m.a)} · ${esc(m.l)} · Wikimedia Commons</small></figcaption></figure>`).join('')}</div>
      ${p.nota ? `<small style="display:block">${esc(p.nota)}</small>` : ''}
      ${p.m3 ? `<p style="margin:10px 0"><a href="patrimonio3d.html#${p.m3}" target="_blank" rel="noopener"><b>Ver maqueta 3D detallada</b></a></p>` : ''}
      <small style="display:block"><span>Registro:</span> <span>${esc(p.ent)}</span> <span>Fuentes:</span> ${p.src.map(s => `<a href="${s[1]}" target="_blank" rel="noopener">${esc(s[0])}</a>`).join(' · ')}</small>`;
  }
  function open(k) {
    const l = L[k], u = G.aUTM(l.lat, l.lon, l.h), e = G.escala(l.lat, l.lon, l.h), p = P[k];
    $('#lugB').innerHTML = `<b class="px" style="font-size:22px">${esc(l.lugar)}</b>
      <dl><dt>Latitud y longitud</dt><dd>${G.gms(l.lat, 'N', 'S')}, ${G.gms(l.lon, 'E', 'W')}</dd><dt>UTM</dt><dd><span>${'E ' + n(u.E, 1) + ' m, N ' + n(u.N, 1) + ' m'}</span>, <span>huso ${l.h} Sur, SIRGAS-Chile</span></dd>
      <dt>Factor de escala</dt><dd>${n(e.k, 6)}</dd><dt>Escala del juego</dt><dd>1 bloque = ${l.k} m</dd></dl>
      <div class="dos"><div><b style="color:#7ff0a0">Dato real</b>${li(l.real)}</div><div><b style="color:#ffc48f">Modelado para jugar</b>${li(l.mod)}</div></div>
      <p style="margin:10px 0 0"><a href="https://www.openstreetmap.org/?mlat=${l.lat}&mlon=${l.lon}#map=17/${l.lat}/${l.lon}" target="_blank" rel="noopener">Ver en el mapa</a> · <a href="https://ayam-arias.github.io/chile-3d/" target="_blank" rel="noopener">Abrir Chile 3D</a></p>
      ${p ? patrimonio(p) : ''}<small style="display:block;margin-top:10px"><b>Fuentes de los datos.</b> ${l.fu.map(t => `<span>${esc(t)}</span>`).join(' ')}</small>`;
    $('#lug').hidden = false; $('#lug .pn').scrollTop = 0;
  }
  /* imagen satelital real (Esri World Imagery), norte arriba, con el área de juego encima */
  const mp = (la, lo, z) => { const t = 256 * 2 ** z; return [(lo + 180) / 360 * t, (1 - Math.asinh(Math.tan(la * Math.PI / 180)) / Math.PI) / 2 * t]; };
  let turno = 0;
  async function sat(c, txt, pint) {
    const T = I(), Z = T.Z, l = Z.L, id = ++turno, S = 768, N = Z.N, cen = T.EN(N / 2, N / 2), cg = G.aGeo(cen[0], cen[1], l.h);
    const lado = N * Z.k * (Math.abs(l.azX % 90) > 1 ? 1.3 : 1.12); let z = l.mz; const m0 = 156543.034 * Math.cos(cg.lat * Math.PI / 180);
    while (z > 14 && lado / (m0 / 2 ** z) > 1400) z--;
    const esc2 = S / (lado / (m0 / 2 ** z)), o = mp(cg.lat, cg.lon, z), x0 = o[0] - S / 2 / esc2, y0 = o[1] - S / 2 / esc2;
    c.width = c.height = S; const g = c.getContext('2d'); g.fillStyle = '#16212b'; g.fillRect(0, 0, S, S);
    txt.textContent = 'Cargando la imagen satelital…';
    const q = [], a0 = Math.floor(x0 / 256), a1 = Math.floor((x0 + S / esc2) / 256), b0 = Math.floor(y0 / 256), b1 = Math.floor((y0 + S / esc2) / 256); let ok = 0;
    for (let i = a0; i <= a1; i++) for (let j = b0; j <= b1; j++) q.push(new Promise(r => {
      const im = new Image(); im.onload = () => { if (id === turno) { g.drawImage(im, (i * 256 - x0) * esc2, (j * 256 - y0) * esc2, 256 * esc2 + 1, 256 * esc2 + 1); ok++; } r(); }; im.onerror = r;
      im.src = `https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${j}/${i}`;
    }));
    await Promise.race([Promise.all(q), new Promise(r => setTimeout(r, 9000))]); if (id !== turno) return;
    const pt = (x, zz) => { const e = T.EN(x, zz), p = G.aGeo(e[0], e[1], l.h), m = mp(p.lat, p.lon, z); return [(m[0] - x0) * esc2, (m[1] - y0) * esc2]; };
    g.strokeStyle = '#21a9d8'; g.lineWidth = 3; g.beginPath();[[0, 0], [N, 0], [N, N], [0, N]].forEach((v, i) => { const p = pt(...v); i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]); }); g.closePath(); g.stroke(); pint(g, 2, pt);
    txt.innerHTML = (ok ? '<span>Imagen real, norte arriba. El recuadro celeste es el área de juego. Punto blanco: tu posición. Naranja: puntos pendientes.</span>' : '<span>No se pudo cargar la imagen. Revisa tu conexión o usa "Modelo del juego".</span>') + ' <span data-no>© Esri, Maxar, Earthstar Geographics.</span>';
  }
  window.TBLugar = { open, sat, para() { turno++; } };
})();
