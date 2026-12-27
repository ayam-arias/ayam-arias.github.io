/* Topoblox by GeoIAN · comentarios y contacto desde la pantalla de inicio.
   El mensaje se guarda en Supabase (tb_comentar). El aviso al autor llega por correo vía FormSubmit
   y NO incluye nombre, correo ni teléfono: esos datos quedan solo en la base. */
(function () {
  'use strict';
  const MAIL = 'ian.arias.carrasco@gmail.com', IG = '_geoia.n';
  const C = window.TOPOBLOX_CONFIG || {}, ini = document.getElementById('start'), sub = ini && ini.querySelector('.sub');
  if (!sub) return;
  const css = document.createElement('style');
  css.textContent = `#fbLine{margin:-6px 0 14px;font-size:13.5px;color:#cfdde6}#fbLine a,#fb a{color:#7fd0ea;font-weight:600;overflow-wrap:anywhere}
  #fb{z-index:20;touch-action:pan-y;-webkit-user-select:text;user-select:text}#fb>.pn{width:min(520px,100%);touch-action:pan-y}
  #fb label{display:block;margin-top:10px;font-size:12.5px;color:var(--mut)}
  #fb input,#fb textarea,#fb select{font:16px Inter,sans-serif;width:100%;margin-top:4px;min-height:42px;padding:6px 10px;background:#0a1118;color:#fff;border:2px solid #000;border-radius:5px;-webkit-user-select:text;user-select:text}
  #fb textarea{min-height:96px;resize:vertical}`;
  document.head.append(css);

  const btn = document.createElement('button');
  btn.type = 'button'; btn.id = 'fbB'; btn.textContent = 'Comentarios y contacto';
  sub.querySelector('#demoB').after(btn);
  const line = document.createElement('p');
  line.id = 'fbLine';
  line.innerHTML = `<span>¿Ideas o problemas con el juego?</span> <a href="mailto:${MAIL}?subject=Topoblox">${MAIL}</a> · <a href="https://www.instagram.com/${IG}/" target="_blank" rel="noopener">Instagram @${IG}</a>`;
  sub.after(line);

  const m = document.createElement('div');
  m.id = 'fb'; m.className = 'modal'; m.hidden = true;
  m.innerHTML = `<div class="pn" role="dialog" aria-modal="true" aria-label="Comentarios y contacto"><button type="button" class="x" id="fbX">Cerrar</button><b class="px" style="font-size:22px">Comentarios y contacto</b>
  <form id="fbF"><label><span>Tipo</span><select name="tipo"><option value="Sugerencia">Sugerencia</option><option value="Problema">Problema</option><option value="Consulta">Consulta</option><option value="Felicitación">Felicitación</option></select></label>
  <label><span>Mensaje</span><textarea name="mensaje" required minlength="3" maxlength="1000"></textarea></label>
  <label><span>Nombre (opcional)</span><input name="nombre" maxlength="60" autocomplete="name"></label>
  <label><span>Correo (opcional)</span><input name="correo" type="email" maxlength="120" autocomplete="email"></label>
  <label><span>Teléfono (opcional)</span><input name="telefono" type="tel" maxlength="20" autocomplete="tel"></label>
  <p><small>Tus datos solo se usan para responderte y no se publican. El mensaje también se envía por correo al autor mediante FormSubmit, así que no escribas datos personales en él.</small></p>
  <div id="fbM" class="msg" role="status" hidden></div>
  <div style="display:flex;justify-content:flex-end"><button id="fbS" class="ac">Enviar</button></div></form></div>`;
  document.body.append(m);

  const $ = s => m.querySelector(s), f = $('#fbF'), msg = $('#fbM'), send = $('#fbS');
  const aviso = (t, ok) => { msg.textContent = t; msg.className = 'msg ' + (ok ? 'ok' : 'bad'); msg.hidden = false; };
  const cierra = () => { m.hidden = true; btn.focus(); };
  btn.onclick = () => { m.hidden = false; msg.hidden = true; f.mensaje.focus(); };
  $('#fbX').onclick = cierra;
  // las teclas del formulario no deben llegar al juego
  m.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') cierra(); });

  async function guarda(d) {
    const r = await fetch(C.supabaseUrl + '/rest/v1/rpc/tb_comentar', {
      method: 'POST',
      headers: { apikey: C.supabaseAnonKey, Authorization: 'Bearer ' + C.supabaseAnonKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ p_tipo: d.tipo, p_mensaje: d.mensaje, p_nombre: d.nombre, p_correo: d.correo, p_telefono: d.telefono, p_idioma: document.documentElement.lang })
    });
    if (!r.ok) throw new Error('no guardado');
  }
  async function avisa(d) {
    const contacto = d.nombre || d.correo || d.telefono ? 'Sí: revisa la tabla tb_comentarios en Supabase' : 'No dejó datos';
    const r = await fetch('https://formsubmit.co/ajax/' + MAIL, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({ _subject: 'Topoblox · ' + d.tipo, _captcha: 'false', Tipo: d.tipo, Mensaje: d.mensaje, Contacto: contacto })
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || String(j.success) !== 'true') throw new Error('sin aviso');
  }
  f.onsubmit = async e => {
    e.preventDefault();
    const d = Object.fromEntries([...new FormData(f)].map(([k, v]) => [k, v.trim()]));
    if (d.mensaje.length < 3) return aviso('Escribe tu mensaje.', false);
    send.disabled = true; msg.hidden = true;
    const [g, a] = await Promise.allSettled([guarda(d), avisa(d)]);
    send.disabled = false;
    if (g.status === 'fulfilled' || a.status === 'fulfilled') { f.reset(); aviso('¡Gracias! Tu mensaje fue enviado.', true); }
    else aviso('No se pudo enviar. Escríbeme al correo o por Instagram.', false);
  };
})();
