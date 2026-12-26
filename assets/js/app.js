/* GeoIAN: contenido, mapa y navegación. Los textos salen de data/*.json */
(() => {
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const norm = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches, movil = matchMedia('(max-width: 760px)').matches;
const raiz = document.documentElement, num = n => n.toLocaleString('es-CL');
const I = (d, r = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/>${r}</svg>`;

/* ---------- escena 3D ---------- */
let escena = null;
const CLASES = [['Suelo', '#E6B880'], ['Vegetación', '#6BD178'], ['Edificación', '#EDEDF2'], ['Agua', '#40C7F2'], ['Roca y nieve', '#D1E0F7'], ['Faena minera', '#FA9E4D']];
let sel = -1, previo = -1;
$('#clases').innerHTML = CLASES.map(([n, c], i) => `<button type="button" data-c="${i}" aria-pressed="false"><i style="background:${c}"></i>${n}</button>`).join('');
$('#clases').onclick = e => { const b = e.target.closest('button'); if (!b) return; sel = sel === +b.dataset.c ? -1 : +b.dataset.c; $$('#clases button').forEach(x => x.setAttribute('aria-pressed', +x.dataset.c === sel)); escena?.clase(sel); };
function alClasificar(t, total) { const n = t.reduce((a, b) => a + b, 0); if (n === previo) return; previo = n; $('#b-n').textContent = num(n); $('#b-i').style.transform = `scaleX(${n / total})`; }
try { escena = window.EscenaGeoIAN?.crear($('#escena'), { movil, quieto, dia: raiz.dataset.tema === 'dia', alClasificar }); } catch (e) { console.warn('Escena 3D no disponible', e); }
if (!escena) { $('#escena').remove(); $('.barrido').remove(); }
window.__escena = escena;

/* ---------- tema ---------- */
const bTema = $('#tema');
const pintaTema = () => { const d = raiz.dataset.tema === 'dia'; bTema.innerHTML = d ? I('M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z') : I('M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4', '<circle cx="12" cy="12" r="4"/>'); bTema.setAttribute('aria-label', d ? 'Cambiar a atardecer' : 'Cambiar a día'); bTema.title = bTema.getAttribute('aria-label'); };
pintaTema(); bTema.onclick = () => { raiz.dataset.tema = raiz.dataset.tema === 'dia' ? 'noche' : 'dia'; try { localStorage.setItem('geoian.tema', raiz.dataset.tema); } catch (e) {} pintaTema(); escena?.dia(raiz.dataset.tema === 'dia'); };

/* ---------- dock y niveles ---------- */
const DOCK = [['inicio', 'Inicio', I('m3 19 6-11 4 7 2.5-4L21 19z')], ['proyectos', 'Proyectos', I('M4 5h16v14H4zM4 9h16')], ['docencia', 'Docencia', I('m2 9 10-5 10 5-10 5zM6 11.5V17c3.5 2.6 8.500 2.600 12 0v-5.500M22 9v6')], ['territorio', 'Mapa', I('M12 21s7-6.200 7-11.500A7 7 0 0 0 5 9.500C5 14.800 12 21 12 21z', '<circle cx="12" cy="9.500" r="2.500"/>')], ['publicaciones', 'Publicaciones', I('M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h5')], ['curriculum', 'Currículum', I('M12 3v12m0 0-4.500-4.500M12 15l4.500-4.500M4 20h16')], ['contacto', 'Contacto', I('M3 6h18v12H3zM3 7l9 6 9-6')]];
$('#dock').innerHTML = DOCK.map(([id, n, ic]) => `<a href="#${id}" aria-label="${n}">${ic}<span>${n}</span></a>`).join('');
const dock = $('#dock'), secs = $$('main > section');
if (matchMedia('(hover: hover)').matches && !quieto) {
  dock.addEventListener('pointermove', e => $$('#dock a').forEach(a => { const r = a.getBoundingClientRect(), d = Math.abs(e.clientX - r.left - r.width / 2); a.style.setProperty('--e', 1 + .42 * Math.max(0, 1 - d / 120)); }));
  dock.addEventListener('pointerleave', () => $$('#dock a').forEach(a => a.style.setProperty('--e', 1)));
}
let nivAct = -1, nivT = 0;
function alBajar() {
  const m = innerHeight * .5; let k = 0;
  const tops = secs.map(s => s.getBoundingClientRect());
  for (let i = 0; i < secs.length; i++) { const r = tops[i], a = i ? r.top : -1e9; if (a <= m) k = i; }
  // entre una sección y la siguiente la cámara avanza de forma continua durante el tramo libre
  let f = k; if (k < secs.length - 1) { const sig = tops[k + 1].top, tramo = innerHeight * 1.3; f = k + Math.max(0, Math.min(1, 1 - (sig - m * .3) / tramo)) * .999; }
  if (k > 0) { const r = tops[k], tramo = innerHeight * 1.3, av = 1 - (r.top - m * .3) / tramo; if (av < 1) f = k - 1 + Math.max(0, av); }
  escena?.nivel(f);
  if (k !== nivAct) { nivAct = k; $('#nivel').textContent = `Nivel ${k + 1} de ${secs.length}: ${secs[k].dataset.nivel}`; $$('#dock a').forEach((a, i) => a.setAttribute('aria-current', i === k)); const n = $('#nivel'); n.classList.remove('fuera'); clearTimeout(nivT); nivT = setTimeout(() => n.classList.add('fuera'), 2600); }
}
let pend = false; addEventListener('scroll', () => { if (!pend) { pend = true; requestAnimationFrame(() => { pend = false; alBajar(); }); } }, { passive: true }); addEventListener('resize', alBajar); alBajar();
addEventListener('pointermove', e => { const b = e.target.closest?.('.boton'); if (!b) return; const r = b.getBoundingClientRect(); b.style.setProperty('--px', e.clientX - r.left + 'px'); b.style.setProperty('--py', e.clientY - r.top + 'px'); }, { passive: true });

let avT; const avisar = t => { const a = $('#aviso'); a.textContent = t; a.hidden = false; clearTimeout(avT); avT = setTimeout(() => a.hidden = true, 2600); };
async function copiar(t, ok) { try { await navigator.clipboard.writeText(t); } catch (e) { const x = document.createElement('textarea'); x.value = t; document.body.append(x); x.select(); document.execCommand('copy'); x.remove(); } avisar(ok); }

/* ---------- ventana con vista en vivo ---------- */
const V = $('#ventana'); let volver;
function abrirVentana(titulo, url, img, acc) {
  volver = document.activeElement; $('#v-t').textContent = titulo; $('#v-acc').innerHTML = acc;
  $('#v-cuerpo').style.backgroundImage = img ? `url("${img}")` : '';
  $('#v-cuerpo').innerHTML = `<iframe src="${esc(url)}" title="${esc(titulo)}" allow="fullscreen; geolocation; clipboard-write" loading="eager"></iframe>`;
  V.showModal(); escena?.pausa(true);
}
$('#v-cerrar').onclick = () => V.close(); $('#v-ampliar').onclick = () => V.classList.toggle('llena');
V.addEventListener('close', () => { $('#v-cuerpo').innerHTML = ''; V.classList.remove('llena'); escena?.pausa(false); volver?.focus?.(); });
V.addEventListener('click', e => { if (e.target === V) V.close(); });

const j = u => fetch(u, { cache: 'no-cache' }).then(r => { if (!r.ok) throw Error(u); return r.json(); });
Promise.all([j('data/cv.json'), j('data/ecosistema.json'), j('data/certificados.json'), j('data/arbol.json').catch(() => null)]).then(([cv, eco, certs, pos]) => {
  LOGOS = cv.logos_instituciones || {}; proyectos(eco); docencia(cv); arbol(cv, certs, pos); publicaciones(eco); formatos(); contacto(cv); mapa(cv);
  $('#actualizado').textContent = (cv.actualizado || '').toLowerCase(); alBajar();
  if (location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}).catch(e => { console.error(e); $('#lista-proyectos').innerHTML = '<p class="panel vidrio" style="grid-column:1/-1">No se pudieron cargar los datos. Recarga la página para intentarlo de nuevo.</p>'; });

/* ---------- proyectos ---------- */
function proyectos(eco) {
  const cont = $('#lista-proyectos'), fil = $('#filtros'); let cat = '';
  const abre = id => { const p = eco.proyectos.find(x => x.id === id); if (p) abrirVentana(p.nombre, p.url, p.img, `<a class="boton chico" href="${esc(p.url)}" target="_blank" rel="noopener">Abrir en pestaña</a>`); };
  fil.innerHTML = [['', 'Todos'], ...eco.categorias].map(([k, n]) => `<button type="button" data-k="${k}" aria-pressed="${!k}">${n}</button>`).join('');
  const pinta = () => { cont.innerHTML = eco.proyectos.filter(p => !cat || p.cat.includes(cat)).map(p => `<article class="proy vidrio${p.destacado && !cat ? ' grande' : ''}">
    <div class="proy-barra" aria-hidden="true"><i></i><i></i><i></i></div>
    <button class="proy-img" type="button" data-abrir="${p.id}" aria-label="Abrir ${esc(p.nombre)} aquí"><img src="${p.img}" alt="" width="880" height="550" loading="lazy"></button>
    <div class="proy-txt"><h3>${esc(p.nombre)}</h3><p>${esc(p.desc)}</p><div class="fila"><button class="boton chico" type="button" data-abrir="${p.id}">Abrir aquí</button><a class="boton chico" href="${esc(p.repo)}" target="_blank" rel="noopener">Código</a>${p.doi ? `<a class="boton chico" href="https://doi.org/${p.doi}" target="_blank" rel="noopener">DOI</a>` : ''}</div></div></article>`).join(''); };
  pinta(); fil.onclick = e => { const b = e.target.closest('button'); if (!b) return; cat = b.dataset.k; [...fil.children].forEach(x => x.setAttribute('aria-pressed', x === b)); pinta(); alBajar(); };
  document.addEventListener('click', e => { const b = e.target.closest('[data-abrir]'); if (b) abre(b.dataset.abrir); });
}

/* ---------- logos: placa blanca con el logo oficial; si no carga, las iniciales ---------- */
let LOGOS = {};
const iniciales = n => /^[A-ZÑ-]{2,5}$/.test(n) ? n : n.replace(/[^\p{L}\s]/gu, ' ').split(/\s+/).filter(w => w.length > 2 && !/^(para|del|las|los|una|instituto|universidad|profesional)$/i.test(w)).slice(0, 3).map(w => w[0].toUpperCase()).join('') || n.slice(0, 2).toUpperCase();
const logoDe = n => { const k = Object.keys(LOGOS).sort((a, b) => b.length - a.length).find(k => n.includes(k)); return k ? LOGOS[k] : ''; };
const placa = (n, l = logoDe(n)) => `<span class="placa">${l ? `<img src="${esc(l)}" alt="" loading="lazy" referrerpolicy="no-referrer" data-i="${esc(iniciales(n))}">` : esc(iniciales(n))}</span>`;
document.addEventListener('error', e => { const t = e.target; if (t.tagName === 'IMG' && t.dataset.i) t.replaceWith(t.dataset.i); }, true);

/* ---------- docencia ---------- */
const logo = l => l ? `<img src="${esc(l)}" alt="" loading="lazy" onerror="this.style.visibility='hidden'">` : '<span></span>';
function docencia(cv) {
  const D = [['Instituto Profesional AIEP', 'Técnico en Topografía', 'Topografía, cartografía digital, dibujo y cubicación, catastro, modelamiento digital y fotogrametría.', 'topoblox', 'Jugar Topoblox'], ['Instituto Profesional Santo Tomás', 'Ingeniería en Geomensura', 'Sistemas globales de navegación por satélite: posicionamiento, datum y control geodésico.', 'gnss-cti00335', 'Abrir material GNSS'], ['IPLACEX', 'Geomensura, Topografía y Construcción', 'Talleres de métodos topográficos y de topografía aplicada en dos sedes de Santiago.', 'mensuralab', 'Abrir MensuraLab'], ['Aerocursos CG', 'Fotogrametría aérea con drones', 'Curso presencial, también dictado para SQM en Coya Sur, Región de Antofagasta.', 'fotogrametria-aerocursos', 'Abrir el curso']];
  $('#aulas').innerHTML = D.map(([o, c, t, id, b]) => { const x = cv.experiencia.find(y => y.organizacion === o); if (!x) return ''; return `<article class="aula vidrio">${logo(x.logo)}<h3>${esc(o.replace('Instituto Profesional', 'IP'))}</h3><p class="cuando">${esc(c)}<br>${esc(x.cargos[0].periodo.replace('–', 'a').replace('Actualidad', 'hoy'))}</p><p>${esc(t)}</p><button class="boton chico" type="button" data-abrir="${id}">${b}</button></article>`; }).join('');
  const M = cv.experiencia.flatMap(x => [[x.organizacion, x.logo], ...(x.cliente ? [[x.cliente.nombre, x.cliente.logo]] : [])]);
  $('#marcas').innerHTML = M.map(([n, l]) => `<li>${placa(n, l)}${esc(n.replace('Instituto Profesional', 'IP'))}</li>`).join('');
  const f = cv.formacion, li = (t, i, d, l) => `<li>${logo(l)}<div><b>${esc(t)}</b><small>${esc(i)}${d ? ', ' + esc(d) : ''}</small></div></li>`;
  $('#titulos').innerHTML = f.en_curso.map(x => li(x.titulo, x.institucion, x.detalle.split(' · ').slice(0, 2).join(', ').toLowerCase(), x.logo)).join('') + f.titulos.map(x => li(x.titulo, x.institucion, x.detalle, x.logo)).join('');
  $('#premios').innerHTML = cv.reconocimientos.filter(x => !x.titulo.startsWith('Primer lugar')).map(x => li(x.titulo.replace(' – ', ': '), x.detalle.replace(' · ', ', '), '', x.logo)).join('') + f.licencias.slice(0, 1).map(x => li(x.titulo, x.institucion, x.detalle.split(' · ')[0].toLowerCase(), x.logo)).join('');
}

/* ---------- árbol de la vida: cada fruto es un certificado ----------
   data/arbol.json guarda la posición de cada fruto y cupos libres por área para los certificados nuevos */
function arbol(cv, certs, pos) {
  const limpio = t => t.replace(/\s*\((?:con distinción,?\s*)?(\d{4})?\)/i, (m, a) => a ? ` (${a})` : '').replace(/,?\s*con distinción/i, '');
  const C = certs.filter(c => c.tipo !== 'documento').map(c => ({ ...c, titulo: limpio(c.titulo), institucion: c.institucion.replace(/[«»]/g, '"') }));
  const areas = [...new Set(C.flatMap(c => c.areas || []))].sort((a, b) => a.localeCompare(b, 'es')), caja = $('#arbol'), url = c => 'certificados/' + encodeURIComponent(c.archivo);
  const corto = { 'Medio Ambiente, Cambio Climático y SEIA': 'Medio ambiente', 'Teledetección y Observación de la Tierra': 'Teledetección', 'Negocios, Emprendimiento y Marca Personal': 'Emprendimiento', 'RPAS y Operaciones Aéreas': 'Drones', 'GeoAI y Programación Geoespacial': 'GeoIA', 'Gestión del Riesgo de Desastres': 'Riesgo de desastres', 'Territorio, Agro y Gestión Pública': 'Territorio y agro', 'Recursos Hídricos y Modelamiento': 'Recursos hídricos', 'Habilidades Transversales y Desarrollo Profesional': 'Habilidades', 'Topografía, Geodesia e Instrumental': 'Topografía', 'Desarrollo Web, UX y Programación': 'Desarrollo web', 'BIM y Diseño de Infraestructura (AEC)': 'BIM', 'Ciencia de Datos e IA': 'Datos e IA', 'Educación y Docencia': 'Educación', 'Minería y Geología': 'Minería', 'Geomática y SIG': 'SIG' };
  if (pos) {
    const libres = Object.fromEntries(pos.areas.map(a => [a.area, a])), usados = {};
    const fr = C.filter(c => c.tipo !== 'titulo').map(c => { let p = pos.frutos[c.archivo]; if (!p) { const a = (c.areas || []).map(x => libres[x]).find(x => x && (usados[x.area] || 0) < x.libres.length); if (!a) return ''; const k = usados[a.area] = (usados[a.area] || 0) + 1; p = [...a.libres[k - 1], a.color]; }
      return `<a class="fruto ${p[2]}" style="left:${(p[0] * 100).toFixed(2)}%;top:${(p[1] * 100).toFixed(2)}%" href="${url(c)}" target="_blank" rel="noopener" data-k="${esc(c.archivo)}" aria-label="${esc(c.titulo)}" tabindex="-1"></a>`; }).join('');
    const nb = pos.areas.map(a => `<button class="nube" type="button" aria-pressed="false" data-a="${esc(a.area)}" style="left:${(a.x * 100).toFixed(1)}%;top:${(a.y * 100).toFixed(1)}%">${esc(corto[a.area] || a.area)}</button>`).join('');
    const T = [['Aerofotogrametría', '2015'], ['Ingeniería en Geomensura', '2025'], ['Técnico en Geomensura', '2022']];
    caja.insertAdjacentHTML('beforeend', fr + nb + pos.raices.map(([x, y], i) => `<span class="raiz" style="left:${x * 100}%;top:${y * 100}%">${T[i][0]}<small>${T[i][1]}</small></span>`).join(''));
  }
  const porK = Object.fromEntries(C.map(c => [c.archivo, c])); let dato;
  const quita = () => { dato?.remove(); dato = null; };
  caja.addEventListener('pointerover', e => { const f = e.target.closest('.fruto'); quita(); if (!f) return; const c = porK[f.dataset.k]; dato = document.createElement('div'); dato.className = 'dato'; dato.innerHTML = `${placa(c.institucion)}<div>${esc(c.titulo)}<small>${esc(c.institucion)}</small></div>`; dato.style.top = f.style.top; const x = parseFloat(f.style.left); dato.style.left = Math.max(16, Math.min(84, x)) + '%'; caja.append(dato); });
  caja.addEventListener('pointerleave', quita);
  $('#area').innerHTML = `<option value="">Todas las áreas</option>` + areas.map(a => `<option>${esc(a)}</option>`).join('');
  const lista = () => { const a = $('#area').value, q = norm($('#buscar').value), l = C.filter(c => (!a || c.areas.includes(a)) && (!q || norm(c.titulo + ' ' + c.institucion).includes(q))), si = new Set(l.map(c => c.archivo));
    $('#hojas-n').textContent = l.length ? `${l.length} ${l.length === 1 ? 'certificado' : 'certificados'}` : 'Ningún certificado coincide. Prueba con otra palabra o área.';
    $('#hojas').innerHTML = l.map(c => `<li><a href="${url(c)}" target="_blank" rel="noopener">${placa(c.institucion)}<div>${esc(c.titulo)}<small>${esc(c.institucion)}</small></div></a></li>`).join('');
    caja.classList.toggle('filtra', !!(a || q)); caja.querySelectorAll('.fruto').forEach(f => f.classList.toggle('si', si.has(f.dataset.k))); caja.querySelectorAll('.nube').forEach(n => n.setAttribute('aria-pressed', n.dataset.a === a)); };
  caja.addEventListener('click', e => { const n = e.target.closest('.nube'); if (!n) return; $('#area').value = $('#area').value === n.dataset.a ? '' : n.dataset.a; $('#buscar').value = ''; lista(); });
  $('#area').onchange = lista; $('#buscar').oninput = lista; lista();
}

/* ---------- publicaciones y ponencias ---------- */
function publicaciones(eco) {
  const apa = p => `Arias-Carrasco, I. (${p.anio}). ${p.titulo}${p.tipo === 'Software' ? ' (Versión 4.0.0) [Software]' : ' [Preprint]'}. Zenodo. https://doi.org/${p.doi}`;
  const bib = p => `@${p.tipo === 'Software' ? 'software' : 'misc'}{${p.clave},\n  author    = {Arias-Carrasco, Ian},\n  title     = {${p.titulo}},\n  year      = {${p.anio}},\n  publisher = {Zenodo},${p.tipo === 'Software' ? '\n  version   = {4.0.0},' : '\n  note      = {Preprint},'}\n  doi       = {${p.doi}},\n  url       = {https://doi.org/${p.doi}}\n}`;
  $('#obras').innerHTML = eco.publicaciones.map((p, i) => `<article class="obra vidrio"><a class="obra-img" href="${esc(p.pdf || p.pagina)}" target="_blank" rel="noopener" aria-label="Abrir ${esc(p.titulo)}"><img src="${p.img}" alt="" loading="lazy"></a><div><p class="meta">${p.tipo}, ${p.anio}. ${p.estado}</p><h3>${esc(p.titulo)}</h3><p>${esc(p.resumen)}</p><a class="doi" href="https://doi.org/${p.doi}" target="_blank" rel="noopener">https://doi.org/${p.doi}</a><div class="fila">${p.pdf ? `<button class="boton chico" type="button" data-pdf="${i}">Leer aquí</button>` : `<button class="boton chico" type="button" data-abrir="topoblox">Jugar</button>`}<button class="boton chico" type="button" data-apa="${i}">Copiar cita APA</button><button class="boton chico" type="button" data-bib="${i}">Copiar BibTeX</button></div></div></article>`).join('');
  $('#obras').onclick = e => { const b = e.target.closest('button'); if (!b) return; const d = b.dataset, p = eco.publicaciones[d.pdf ?? d.apa ?? d.bib]; if (!p) return;
    if (d.apa) copiar(apa(p), 'Cita APA copiada'); else if (d.bib) copiar(bib(p), 'BibTeX copiado'); else if (movil) open(p.pdf, '_blank', 'noopener'); else abrirVentana(p.titulo, p.pdf, '', `<a class="boton chico" href="${p.pdf}" download>Descargar PDF</a>`); };
  const M = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  $('#lista-ponencias').innerHTML = eco.ponencias.map(p => { const [, m, d] = p.fecha.split('-'); return `<li class="vidrio" data-tema="${p.tema}"><time datetime="${p.fecha}">${+d} de ${M[m - 1]}</time><div><h3>${esc(p.titulo)}</h3><p>${esc(p.evento)}. ${esc(p.organiza)}.</p></div>${p.enlace ? `<a class="boton chico" href="${esc(p.enlace)}" target="_blank" rel="noopener">Ver el trabajo</a>` : ''}</li>`; }).join('');
}

/* ---------- exportar el currículum ---------- */
function formatos() {
  const b = 'cv/Ian-Arias-Carrasco_CV-', tex = new URL(b + 'LaTeX.tex', location.href).href;
  const F = [['ATS', 'Para postular', 'Una columna y texto simple, para que lo lean bien los sistemas de selección (ATS).', [['PDF', 'ATS.pdf'], ['Word', 'ATS.docx'], ['Texto', 'ATS.txt']]], ['LaTeX', 'Académico, en LaTeX', 'Con publicaciones, ponencias y docencia. Incluye el código fuente para editarlo.', [['PDF', 'LaTeX.pdf'], ['Código .tex', 'LaTeX.tex']]], ['Color', 'A color', 'Diseño con la identidad GeoIAN, para enviar o imprimir. El PDF se puede importar en Canva.', [['PDF', 'Color.pdf']]]];
  $('#formatos').innerHTML = F.map(([k, t, d, a]) => `<article class="formato vidrio"><div class="hojita"><img src="assets/previews/cv-${k.toLowerCase()}.webp" alt="Primera página del currículum ${t.toLowerCase()}" width="620" height="877" loading="lazy"></div><h3>${t}</h3><p>${d}</p><div class="fila">${a.map(([n, f], i) => `<a class="boton chico${i ? '' : ' principal'}" href="${b + f}" download>${n}</a>`).join('')}${k === 'LaTeX' && /^https:/.test(tex) ? `<a class="boton chico" href="https://www.overleaf.com/docs?snip_uri=${encodeURIComponent(tex)}" target="_blank" rel="noopener">Abrir en Overleaf</a>` : ''}</div></article>`).join('');
}
function contacto(cv) { const c = cv.contacto; $('#canales').innerHTML = [['Escribir un correo', 'mailto:' + c.correo, 1], ['LinkedIn', c.linkedin], ['WhatsApp', 'https://wa.me/' + c.whatsapp.join('')], ['GitHub', c.github], ['Instagram', c.instagram], ['ORCID', 'https://orcid.org/0009-0000-6518-7572']].map(([n, u, p]) => `<a class="boton${p ? ' principal' : ''}" href="${esc(u)}"${p ? '' : ' target="_blank" rel="noopener"'}>${n}</a>`).join(''); }

/* ---------- mapa inmersivo ---------- */
function mapa(cv) {
  const P = { saf: [-33.41139, -70.79649, 'Pudahuel, Santiago'], aiepB: [-33.43489, -70.63407, 'Sede Bellavista, Providencia'], ust: [-33.44868, -70.66103, 'Casa Central, Santiago'], ipx: [-33.44946, -70.64938, 'Sede Arturo Prat, Santiago'], ipxB: [-33.43981, -70.66502, 'Sede Barrio Brasil, Santiago'], aero: [-33.42627, -70.61858, 'Santa Beatriz, Providencia'], sqm: [-22.3972, -69.628, 'Coya Sur, María Elena, Región de Antofagasta'], corvus: [-33.04585, -71.61967, 'Valparaíso'], inel: [-12.09584, -77.02349, 'San Isidro, Lima, Perú'], chil: [-33.04251, -71.60466, 'Valparaíso'], qi: [-33.43116, -70.62326, 'Providencia'], maipu: [-33.5103, -70.7568, 'Maipú'], ubo: [-33.47458, -70.65468, 'Casa Central, Santiago'], eesp: [-33.55675, -70.67853, 'El Bosque'], umc: [-33.43839, -70.64711, 'Santiago'], uandes: [-33.40424, -70.5066, 'Las Condes'], unab: [-33.4475, -70.6686, 'Santiago'], uch: [-33.44456, -70.65095, 'Casa Central, Santiago'], upla: [-33.02391, -71.64083, 'Valparaíso'], bronces: [-33.1505, -70.2838, 'Cordillera de la Región Metropolitana'], stgo: [-33.4378, -70.6505, 'Plaza de Armas, Santiago'] };
  const COL = { exp: '#E8772A', doc: '#21A9D8', cli: '#F2CF63', for: '#B79CF2', pro: '#76CF86' }, NOM = [['exp', 'Trabajo'], ['doc', 'Docencia'], ['cli', 'Clientes'], ['for', 'Formación'], ['pro', 'Proyectos']];
  const E = Object.fromEntries(cv.experiencia.flatMap(x => [[x.organizacion, x.logo], ...(x.cliente ? [[x.cliente.nombre, x.cliente.logo]] : [])])), logoMapa = (n, id) => { if (id && n !== 'SQM') return 'assets/marca/geoian-favicon.svg'; const m = n.replace(/^IP /, ''), k = Object.keys(E).find(k => k.includes(m.split(',')[0])); return k ? E[k] : logoDe(m); };
  const ex = o => cv.experiencia.find(e => e.organizacion === o)?.cargos.map(c => `${c.cargo} (${c.periodo})`).join('. ') || '';
  const L = [['exp', 'Servicio Aerofotogramétrico', 'saf', ex('Servicio Aerofotogramétrico')], ['doc', 'IP AIEP', 'aiepB', ex('Instituto Profesional AIEP')], ['doc', 'IP Santo Tomás', 'ust', ex('Instituto Profesional Santo Tomás')], ['doc', 'IPLACEX, Arturo Prat', 'ipx', 'Taller de Métodos Topográficos Aplicados'], ['doc', 'IPLACEX, Barrio Brasil', 'ipxB', 'Taller de Topografía Aplicada'], ['doc', 'Aerocursos CG', 'aero', ex('Aerocursos CG')], ['cli', 'SQM', 'sqm', 'Curso de fotogrametría aérea con drones, con Aerocursos CG', 'geo-sqm', 'Abrir SQM 3D'], ['doc', 'Corvus Group', 'corvus', ex('Corvus Group SpA')], ['cli', 'Chilquinta Energía', 'chil', 'Capacitación en LiPowerline, LiDAR para líneas eléctricas, con Inel'], ['doc', 'Inel', 'inel', ex('Inel (Perú)')], ['doc', 'Quality & Improvement', 'qi', ex('Quality & Improvement')], ['cli', 'Municipalidad de Maipú', 'maipu', 'Curso de ArcGIS Pro para funcionarios municipales'], ['for', "Universidad Bernardo O'Higgins", 'ubo', 'Ingeniería en Geomensura y Cartografía (2025), Técnico de Nivel Superior (2022) y Magíster en Estadística Aplicada y Ciencia de Datos (en curso)'], ['for', 'Universidad Miguel de Cervantes', 'umc', 'Magíster en Educación (en curso)'], ['for', 'Universidad de los Andes', 'uandes', 'Diplomado en Innovación Estratégica con Uso de Inteligencia Artificial (en curso)'], ['for', 'Universidad Andrés Bello', 'unab', 'Diplomado en SIG y Teledetección Aplicados a la Gestión de los Recursos Naturales y la Minería (2025)'], ['for', 'Universidad de Chile', 'uch', 'Diplomado en Inteligencia en Clientes y Big Data (2025)'], ['for', 'Universidad de Playa Ancha', 'upla', 'Diplomados en educación, gestión y programación (2024 y 2025)'], ['for', 'Escuela de Especialidades, FACh', 'eesp', 'Técnico de Nivel Superior en Aerofotogrametría (2015)'], ['pro', 'Los Bronces: de la mina al mar', 'bronces', 'Seguimiento con datos públicos: lo medido, lo modelado y lo que falta confirmar.', 'geo-los-bronces', 'Abrir el visor'], ['pro', 'Santiago a Bordo', 'stgo', 'Gemelo digital jugable de la Región Metropolitana.', 'santiago-a-bordo', 'Abrir Santiago a Bordo']]
    .map(([t, n, p, d, id, b], i) => ({ i, t, n, logo: logoMapa(n, id), lat: P[p][0], lon: P[p][1], lugar: P[p][2], d, id, b }));
  const vis = new Set(Object.keys(COL)), lista = $('#mapa-lista'), ficha = $('#mapa-ficha'), marco = $('#mapa-marco'); let m = null, act = -1, tour = 0, listo = false;
  $('#capas').innerHTML = NOM.map(([k, n]) => `<button type="button" data-k="${k}" aria-pressed="true">${n}</button>`).join('');
  const visibles = () => L.filter(x => vis.has(x.t));
  const pinta = () => { lista.innerHTML = visibles().map(x => `<button type="button" data-i="${x.i}" aria-current="${x.i === act}"><span style="--k:${COL[x.t]};display:contents">${placa(x.n, x.logo)}</span><span>${esc(x.n)}<small>${esc(x.lugar)}</small></span></button>`).join(''); L.forEach(x => x.el && (x.el.style.display = vis.has(x.t) ? '' : 'none')); };
  function ir(i, vuelo = 3200) {
    const x = L[i]; act = i; ficha.hidden = false; ficha.innerHTML = `<h3>${esc(x.n)}</h3><p>${esc(x.d)}</p><p>${esc(x.lugar)}</p>${x.id ? `<div class="fila"><button class="boton chico" type="button" data-abrir="${x.id}">${x.b}</button></div>` : ''}`;
    lista.querySelectorAll('button').forEach(b => { const on = +b.dataset.i === i; b.setAttribute('aria-current', on); if (on) lista.scrollTo({ top: b.offsetTop - 60, left: b.offsetLeft - 20, behavior: quieto ? 'auto' : 'smooth' }); });
    L.forEach(y => y.el?.classList.toggle('on', y.i === i));
    m?.flyTo({ center: [x.lon, x.lat], zoom: x.id === 'geo-los-bronces' ? 11.3 : x.t === 'cli' && x.id ? 12.3 : 14.3, pitch: x.id === 'geo-los-bronces' ? 52 : 60, bearing: (i * 47) % 360 - 180, duration: quieto ? 0 : vuelo, curve: 1.5, padding: movil ? { bottom: 200 } : { left: 300 } });
  }
  function parar() { clearTimeout(tour); tour = 0; $('#recorrer').textContent = 'Iniciar recorrido'; }
  function paso(k) { const v = visibles(); if (k >= v.length) { parar(); return general(); } ir(v[k].i, 4200); tour = setTimeout(() => paso(k + 1), 7600); }
  const general = () => { act = -1; ficha.hidden = true; m?.flyTo({ center: [-70.62, -33.42], zoom: movil ? 8.6 : 9.6, pitch: 62, bearing: 58, duration: quieto ? 0 : 3000 }); };
  lista.onclick = e => { const b = e.target.closest('button'); if (b) { parar(); ir(+b.dataset.i); } };
  $('#capas').onclick = e => { const b = e.target.closest('button'); if (!b) return; const k = b.dataset.k; vis.has(k) ? vis.delete(k) : vis.add(k); b.setAttribute('aria-pressed', vis.has(k)); parar(); pinta(); };
  $('#recorrer').onclick = () => { if (tour) return parar(); $('#recorrer').textContent = 'Detener recorrido'; tour = 1; paso(0); };
  const lleno = v => { marco.classList.toggle('lleno', v); $('#sumergir').textContent = v ? 'Salir del mapa' : 'Entrar al mapa'; $('#sumergir').setAttribute('aria-pressed', v); document.body.style.overflow = v ? 'hidden' : ''; if (m) { v ? m.scrollZoom.enable() : m.scrollZoom.disable(); m.resize(); } escena?.pausa(v); };
  $('#sumergir').onclick = () => lleno(!marco.classList.contains('lleno'));
  addEventListener('keydown', e => { if (e.key === 'Escape' && marco.classList.contains('lleno') && !V.open) lleno(false); });
  pinta();
  const carga = (t, a) => new Promise((ok, no) => { const x = document.createElement(t); Object.assign(x, a); x.onload = ok; x.onerror = no; document.head.append(x); });
  async function iniciar() {
    if (listo) return; listo = true;
    try {
      await Promise.all([carga('link', { rel: 'stylesheet', href: 'assets/lib/maplibre-gl.css' }), carga('script', { src: 'assets/lib/maplibre-gl.js' })]);
      m = new maplibregl.Map({ container: 'mapa', center: [-70.62, -33.42], zoom: movil ? 8.6 : 9.6, pitch: 62, bearing: 58, maxPitch: 78, attributionControl: { compact: true }, cooperativeGestures: false, style: { version: 8,
        sources: { sat: { type: 'raster', tiles: ['https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}'], tileSize: 256, maxzoom: 18, attribution: 'Imagen © Esri, Maxar, Earthstar Geographics' }, dem: { type: 'raster-dem', encoding: 'terrarium', tiles: ['https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'], tileSize: 256, maxzoom: 13, attribution: 'Relieve: Terrain Tiles (AWS)' } },
        layers: [{ id: 'fondo', type: 'background', paint: { 'background-color': '#1b2a4a' } }, { id: 'sat', type: 'raster', source: 'sat', paint: { 'raster-saturation': .08, 'raster-contrast': .06 } }], terrain: { source: 'dem', exaggeration: 1.35 } } });
      m.scrollZoom.disable(); if (movil) m.dragPan.disable(); m.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right'); m.once('load', () => marco.querySelector('.maplibregl-ctrl-attrib')?.classList.remove('maplibregl-compact-show'));
      try { m.on('style.load', () => m.setSky({ 'sky-color': '#3f5f8f', 'horizon-color': '#f0c3a0', 'fog-color': '#c9ccd6', 'fog-ground-blend': .6, 'horizon-fog-blend': .6, 'sky-horizon-blend': .8 })); } catch (e) {}
      if (movil) $('#sumergir').addEventListener('click', () => marco.classList.contains('lleno') ? m.dragPan.enable() : m.dragPan.disable());
      L.forEach(x => { const b = document.createElement('button'); b.type = 'button'; b.className = 'marca'; b.style.setProperty('--k', COL[x.t]); b.innerHTML = placa(x.n, x.logo).replace('<span class="placa">', '').replace('</span>', '').replace(' loading="lazy"', ''); b.setAttribute('aria-label', x.n); b.title = x.n; b.onclick = e => { e.stopPropagation(); parar(); ir(x.i, 1800); }; x.el = b; new maplibregl.Marker({ element: b }).setLngLat([x.lon, x.lat]).addTo(m); });
      pinta(); window.__mapa = m; let fallos = 0; m.on('error', () => { if (++fallos === 12 && !m.areTilesLoaded()) aviso(); });
    } catch (e) { console.warn(e); aviso(); }
  }
  function aviso() { if ($('.sin-mapa')) return; const p = document.createElement('p'); p.className = 'sin-mapa'; p.textContent = 'La imagen satelital no cargó. Revisa tu conexión; la lista de lugares sigue disponible.'; marco.append(p); }
  new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting)) { o.disconnect(); iniciar(); } }, { rootMargin: '900px' }).observe(marco);
}
})();
