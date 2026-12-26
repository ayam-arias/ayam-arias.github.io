/* TOPOBLOX by GeoIAN · cuentas (apodo + PIN), partida en la nube y ranking semanal.
   Usa la API REST de Supabase (funciones RPC tb_*) sin librerías externas.
   Sin configuración (supabase-config.js vacío) el juego sigue guardando en el navegador.
   Autor: Ian Arias Carrasco (GeoIAN) · Licencia MIT */
(function () {
  'use strict';
  const CFG = Object.assign({ supabaseUrl: '', supabaseAnonKey: '', metaSemanal: 300, cursos: [] }, window.TOPOBLOX_CONFIG || {});
  const ON = !!(CFG.supabaseUrl && CFG.supabaseAnonKey);
  const KS = 'topoblox.sesion', KP = 'topoblox.pendientes';
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ls = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v) } catch (e) { return d } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)) } catch (e) { } }, del(k) { try { localStorage.removeItem(k) } catch (e) { } } };
  let S = ls.get(KS, null); // {token, apodo, curso}
  let semana = null;        // {total, faenas}

  async function rpc(fn, args) {
    const r = await fetch(CFG.supabaseUrl.replace(/\/$/, '') + '/rest/v1/rpc/' + fn, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: CFG.supabaseAnonKey, Authorization: 'Bearer ' + CFG.supabaseAnonKey },
      body: JSON.stringify(args || {})
    });
    const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null } catch (e) { }
    if (!r.ok) {
      const m = (j && (j.message || j.hint)) || 'Error de conexión (' + r.status + ')';
      if (/Sesión expirada/.test(m)) { S = null; ls.del(KS); render(); }
      throw new Error(m);
    }
    return j;
  }
  const toast = m => { const t = $('#toast'); if (!t) return; t.textContent = m; t.classList.add('show'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('show'), 2800); };

  /* ---------- estado de juego que se sincroniza ---------- */
  function snapshot() {
    try { if (window.TopobloxJuego && TopobloxJuego.guardarCurso) TopobloxJuego.guardarCurso(); } catch (e) { }
    const o = {};
    try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.indexOf('geoian.') === 0) o[k] = localStorage.getItem(k); } } catch (e) { }
    return { v: 1, ls: o, guardado: new Date().toISOString() };
  }
  function restore(est) {
    if (!est || !est.ls) return;
    Object.keys(est.ls).forEach(k => {
      if (k.indexOf('geoian.') !== 0) return;
      let v = est.ls[k];
      // faenas a medias: gana la versión más reciente entre la nube y este equipo
      if (k.indexOf('geoian.curso.') === 0) { try { const a = JSON.parse(localStorage.getItem(k) || 'null'), b = JSON.parse(v); if (a && a.ts >= b.ts) return; } catch (e) { } }
      if (k.indexOf('geoian.best.') === 0) { const cur = +localStorage.getItem(k) || 0; v = String(Math.max(cur, +v || 0)); }
      try { localStorage.setItem(k, v) } catch (e) { }
    });
    if (window.TopobloxJuego && TopobloxJuego.refrescar) TopobloxJuego.refrescar();
  }
  async function guardar(silencioso) {
    if (!ON || !S) { if (!silencioso) toast('Tu avance, incluida la faena a medias, queda guardado en este navegador.'); return; }
    try { await rpc('tb_guardar_partida', { p_token: S.token, p_estado: snapshot() }); if (!silencioso) toast('Partida guardada en la nube ☁, incluida la faena a medias.'); }
    catch (e) { if (!silencioso) toast(e.message); }
  }
  async function cargar() {
    try { const r = await rpc('tb_cargar_partida', { p_token: S.token }); restore(r && r.estado); } catch (e) { }
  }

  /* ---------- puntajes ---------- */
  async function enviarPendientes() {
    if (!ON || !S) return;
    const p = ls.get(KP, []); if (!p.length) return;
    let i = 0;
    for (; i < p.length; i++) {
      const x = p[i];
      if (x.apodo !== S.apodo) continue;               // pendientes de otra cuenta: se descartan
      if (i) await new Promise(r => setTimeout(r, 21000)); // respeta el límite de 1 registro cada 20 s
      try { const r = await rpc('tb_registrar_puntaje', { p_token: S.token, p_faena: x.faena, p_puntos: x.puntos }); semana = { total: r.total_semana, faenas: r.faenas }; }
      catch (e) { if (/Faena no válida/.test(e.message)) continue; break; }
    }
    ls.set(KP, p.slice(i));
    render();
  }
  document.addEventListener('topoblox:mision', async ev => {
    const d = ev.detail || {}; if (d.demo || !d.puntos) return;
    if (!ON || !S) { setTimeout(() => toast('Crea tu cuenta para entrar al ranking semanal 🏆'), 2800); return; }
    try {
      const r = await rpc('tb_registrar_puntaje', { p_token: S.token, p_faena: d.faena, p_puntos: d.puntos });
      semana = { total: r.total_semana, faenas: r.faenas };
      setTimeout(() => toast(`Ranking semanal: ★ ${r.total_semana} en ${r.faenas} faena(s)`), 2800);
      if (CFG.metaSemanal && r.total_semana >= CFG.metaSemanal) setTimeout(() => toast('🎉 ¡Meta semanal lograda! Muéstrale el ranking a tu profe.'), 5600);
    } catch (e) {
      const p = ls.get(KP, []); p.push({ apodo: S.apodo, faena: d.faena, puntos: d.puntos, t: Date.now() }); ls.set(KP, p.slice(-30));
    }
    guardar(true); render();
  });

  async function cargarSemana() {
    if (!ON || !S) return;
    try {
      const r = await rpc('tb_ranking_semanal', { p_semana: null, p_curso: null, p_limite: 200 });
      const me = (r || []).find(x => x.apodo.toLowerCase() === S.apodo.toLowerCase());
      semana = me ? { total: +me.puntos, faenas: +me.faenas, puesto: +me.puesto } : { total: 0, faenas: 0 };
      render();
    } catch (e) { }
  }

  /* ---------- interfaz ---------- */
  const css = `
  #tbAcc{margin:0 0 16px;padding:12px 14px;border:2px solid #000;border-radius:8px;background:rgba(12,20,36,.92);box-shadow:inset 0 0 0 1px rgba(34,211,238,.25)}
  #tbAcc h3{margin:0 0 6px;font:700 15px/1.2 'Pixelify Sans',Inter,sans-serif;letter-spacing:.5px;color:#22d3ee;text-transform:uppercase}
  #tbAcc .f{display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end}
  #tbAcc label{display:flex;flex-direction:column;gap:3px;font-size:12px;color:#9fb3d6;flex:1 1 120px;min-width:0}
  #tbAcc input,#tbAcc select{font:inherit;font-size:15px;padding:8px 9px;border-radius:6px;border:2px solid #000;background:#0b1220;color:#e9eef7;min-width:0;width:100%;box-sizing:border-box;-webkit-user-select:text;user-select:text}
  #tbAcc .bt{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
  #tbAcc small{color:#8ea1c0}
  #tbAcc .me{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
  #tbAcc .me b{font-size:16px}
  #tbAcc .bar{height:12px;border-radius:6px;background:#0b1220;border:2px solid #000;overflow:hidden;margin:8px 0 4px}
  #tbAcc .bar i{display:block;height:100%;background:linear-gradient(90deg,#22d3ee,#ff8a1f)}
  #tbAcc .msg{margin-top:6px;font-size:13px;color:#ffb4b4}
  #tbRank{z-index:12} #toast{z-index:14}
  #tbRank .tabs{display:flex;gap:6px;flex-wrap:wrap;margin:8px 0}
  #tbRank .tabs .on{outline:2px solid #22d3ee}
  #tbRank table{width:100%;border-collapse:collapse;font-size:14px}
  #tbRank th,#tbRank td{padding:6px 8px;border-bottom:1px solid rgba(255,255,255,.08);text-align:left}
  #tbRank td.n,#tbRank th.n{text-align:right}
  #tbRank tr.yo td{background:rgba(34,211,238,.12)}
  #tbRank .tw{max-height:55vh;overflow:auto;-webkit-overflow-scrolling:touch;touch-action:pan-y}
  #tbRank .med{font-size:16px}`;
  function mountUI() {
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    let box = $('#tbAcc'); if (!box) { box = document.createElement('section'); box.id = 'tbAcc'; const z = $('#zones'); z && z.parentNode.insertBefore(box, z); }
    const m = document.createElement('div'); m.id = 'tbRank'; m.className = 'modal'; m.hidden = true;
    m.innerHTML = `<div class="pn" role="dialog" aria-label="Ranking semanal" style="width:min(640px,100%)">
      <button class="x" data-tb="rankX">Cerrar</button><b class="px" style="font-size:22px">🏆 Ranking Topoblox</b>
      <small id="tbRkSem" style="display:block;color:#8ea1c0"></small>
      <div class="tabs"><button data-tb="rkS" class="on">Esta semana</button><button data-tb="rkH">Histórico</button>
      <select id="tbRkCur" aria-label="Filtrar por curso" style="margin-left:auto"><option value="">Todos los cursos</option>${(CFG.cursos || []).map(c => `<option>${esc(c)}</option>`).join('')}</select></div>
      <div class="tw"><table><thead><tr><th>#</th><th>Jugador/a</th><th>Curso</th><th class="n">Faenas</th><th class="n">★ Puntos</th></tr></thead><tbody id="tbRkB"></tbody></table></div>
      <small id="tbRkMeta" style="display:block;margin-top:8px;color:#8ea1c0"></small></div>`;
    document.body.appendChild(m);
    const g = $('#menu .grid');
    if (g) { g.insertAdjacentHTML('beforeend', '<button data-tb="rank">🏆 Ranking semanal</button><button data-tb="save">☁ Guardar partida</button>'); }
    const w = $('#win .pn > div:last-child');
    if (w) w.insertAdjacentHTML('afterbegin', '<button data-tb="rank">🏆 Ranking</button>');
    document.addEventListener('click', onClick);
    $('#tbRkCur').addEventListener('change', () => rank(modo));
    render();
  }
  function lunes() {
    const d = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Santiago' }));
    const k = (d.getDay() + 6) % 7; d.setDate(d.getDate() - k);
    return d.toLocaleDateString('es-CL', { day: 'numeric', month: 'long' });
  }
  function render() {
    const b = $('#tbAcc'); if (!b) return;
    if (!ON) {
      b.innerHTML = '<h3>Cuenta y ranking</h3><small>Tu avance se guarda en este navegador. El ranking semanal se activará pronto.</small>';
      return;
    }
    if (!S) {
      b.innerHTML = `<h3>Juega con tu cuenta · ranking semanal</h3>
        <div class="f"><label>Apodo<input id="tbAp" maxlength="20" autocomplete="nickname" placeholder="ej. TopoMaster"></label>
        <label>PIN (4 a 6 números)<input id="tbPin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="6" autocomplete="current-password" placeholder="••••"></label>
        <label>Curso (al crear cuenta)<select id="tbCur"><option value="">—</option>${(CFG.cursos || []).map(c => `<option>${esc(c)}</option>`).join('')}</select></label></div>
        <div class="bt"><button class="ac" data-tb="in">Ingresar</button><button data-tb="reg">Crear cuenta</button><button data-tb="rank">🏆 Ver ranking</button></div>
        <small>Usa un apodo (no tu nombre completo) y un PIN que recuerdes. Tu partida queda en la nube y la puedes seguir en otro equipo.</small>
        <div class="msg" id="tbMsg" hidden></div>`;
      return;
    }
    const cu = window.TopobloxJuego && TopobloxJuego.enCurso ? TopobloxJuego.enCurso() : [], pc0 = cu.reduce((a, b) => a + (b.pts || 0), 0);
    const meta = +CFG.metaSemanal || 0, tot = semana ? semana.total : 0, pc = meta ? Math.min(100, Math.round(tot / meta * 100)) : 0;
    b.innerHTML = `<h3>Topoblox · semana del ${esc(lunes())}</h3>
      <div class="me"><b>👷 <span data-no>${esc(S.apodo)}</span></b>${S.curso ? `<small>${esc(S.curso)}</small>` : ''}<span style="margin-left:auto">★ ${tot} esta semana${semana && semana.puesto ? ` · puesto ${semana.puesto}` : ''}</span></div>
      ${meta ? `<div class="bar" title="Meta semanal"><i style="width:${pc}%"></i></div><small>${tot >= meta ? '🎉 ¡Meta semanal lograda! Ganaste el adhesivo Topoblox: muéstrale tu puesto a tu profe.' : `Meta semanal para el adhesivo Topoblox: ★ ${meta} (te faltan ${meta - tot}).`}</small>` : ''}
      ${cu.length ? `<small style="display:block;margin-top:6px;color:#ffd9bf">Tienes ★ ${pc0} en ${cu.length} faena(s) a medias. Se suman al ranking cuando terminas la faena.</small>` : ''}
      <div class="bt"><button data-tb="rank" class="ac">🏆 Ranking semanal</button><button data-tb="save">☁ Guardar partida</button><button data-tb="out">Salir</button></div>`;
  }
  function msg(t) { const m = $('#tbMsg'); if (m) { m.hidden = !t; m.textContent = t || ''; } }
  async function entrar(reg) {
    const ap = ($('#tbAp').value || '').trim(), pin = ($('#tbPin').value || '').trim(), cur = $('#tbCur').value || null;
    if (ap.length < 3) return msg('Escribe un apodo de al menos 3 caracteres.');
    if (!/^\d{4,6}$/.test(pin)) return msg('El PIN debe tener entre 4 y 6 números.');
    if (reg && !cur && (CFG.cursos || []).length) return msg('Elige tu curso para crear la cuenta.');
    msg('Conectando…');
    try {
      const r = reg ? await rpc('tb_registrar', { p_apodo: ap, p_pin: pin, p_curso: cur }) : await rpc('tb_ingresar', { p_apodo: ap, p_pin: pin });
      S = { token: r.token, apodo: r.apodo, curso: r.curso || null }; ls.set(KS, S);
      if (reg) await guardar(true); else await cargar();
      semana = null; render(); toast((reg ? '¡Cuenta creada! ' : '¡Hola de nuevo! ') + S.apodo);
      enviarPendientes(); cargarSemana();
    } catch (e) { msg(e.message); }
  }
  async function salir() {
    await guardar(true);
    try { await rpc('tb_salir', { p_token: S.token }) } catch (e) { }
    S = null; semana = null; ls.del(KS); render(); toast('Sesión cerrada. Tu partida quedó en la nube.');
  }
  let modo = 's';
  async function rank(m) {
    modo = m || 's';
    const R = $('#tbRank'); R.hidden = false; const mn = $('#menu'); if (mn) mn.hidden = true;
    R.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('on', (b.dataset.tb === 'rkS') === (modo === 's')));
    $('#tbRkSem').textContent = modo === 's' ? `Semana del lunes ${lunes()} (se reinicia cada lunes, hora de Chile). Cuenta el mejor puntaje de cada faena.` : 'Todas las semanas: mejor puntaje de cada faena, sumado.';
    $('#tbRkMeta').textContent = CFG.metaSemanal ? `Meta semanal para el adhesivo Topoblox: ★ ${CFG.metaSemanal}.` : '';
    const tb = $('#tbRkB');
    if (!ON) { tb.innerHTML = '<tr><td colspan="5">El ranking aún no está activado.</td></tr>'; return; }
    tb.innerHTML = '<tr><td colspan="5">Cargando…</td></tr>';
    try {
      const cur = $('#tbRkCur').value || null;
      const r = modo === 's' ? await rpc('tb_ranking_semanal', { p_semana: null, p_curso: cur, p_limite: 100 }) : await rpc('tb_ranking_historico', { p_curso: cur, p_limite: 100 });
      if (!r || !r.length) { tb.innerHTML = '<tr><td colspan="5">Aún no hay puntajes. ¡Completa una faena y sé el primero!</td></tr>'; return; }
      const med = ['🥇', '🥈', '🥉'];
      tb.innerHTML = r.map(x => `<tr${S && x.apodo.toLowerCase() === S.apodo.toLowerCase() ? ' class="yo"' : ''}><td class="med">${med[x.puesto - 1] || x.puesto}</td><td>${esc(x.apodo)}${modo === 's' && CFG.metaSemanal && +x.puntos >= CFG.metaSemanal ? ' ⭐' : ''}</td><td><small>${esc(x.curso || '')}</small></td><td class="n">${x.faenas}</td><td class="n"><b>${x.puntos}</b></td></tr>`).join('');
    } catch (e) { tb.innerHTML = `<tr><td colspan="5">${esc(e.message)}</td></tr>`; }
  }
  function onClick(e) {
    const b = e.target.closest('[data-tb]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    const a = b.dataset.tb;
    if (a === 'in') entrar(false); else if (a === 'reg') entrar(true); else if (a === 'out') salir();
    else if (a === 'save') { const mn = $('#menu'); if (mn) mn.hidden = true; guardar(false); }
    else if (a === 'rank') { const w = $('#win'); if (w) w.hidden = true; rank('s'); }
    else if (a === 'rkS') rank('s'); else if (a === 'rkH') rank('h');
    else if (a === 'rankX') { $('#tbRank').hidden = true; }
  }
  document.addEventListener('topoblox:inicio', render);
  // guardar al salir de la página
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') guardar(true); });

  function init() { mountUI(); if (ON && S) { cargar(); enviarPendientes(); cargarSemana(); } }
  window.Topoblox = { guardar, rank, get sesion() { return S && { apodo: S.apodo, curso: S.curso } } };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
