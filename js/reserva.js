'use strict';
/* Asistente de reserva paso a paso.
   Usa lo definido en app.js: SERVICIOS, CATS, R (estado), diasAbiertos, fmt, hora, durTxt, dosd, abrirWA, etiquetaDia. */
const Reserva = (() => {
  const wz = $('#wz'), pista = $('#wzPista'), vista = $('#wzVista');
  const pasos = $$('.wz-paso', pista);
  const REDUCIDO = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let paso = 0;
  let cat = CATS[0].id;
  let cita = null; // la última cita enviada

  const serv = () => SERVICIOS.find(s => s.id === R.serv) || null;
  const dias = () => (serv() ? diasAbiertos(serv().min) : []);
  const dia = () => dias().find(d => d.iso === R.dia) || null;
  const precioTxt = s => (s.precio === null ? 'Consultar' : (s.desde ? 'desde ' : '') + s.precio + ' €');
  const diaLargo = d => (d.hoy ? 'hoy · ' + fmt(d, { day: 'numeric', month: 'long' }) : fmt(d, { weekday: 'long', day: 'numeric', month: 'long' }));
  const diaCorto = d => (d.hoy ? 'Hoy' : fmt(d, { weekday: 'short', day: 'numeric', month: 'short' }));
  const cap = t => t.charAt(0).toUpperCase() + t.slice(1);

  /* Deja el estado coherente (si cambió el servicio o pasó la hora) */
  function sanear() {
    if (R.serv && !serv()) R.serv = null;
    if (!R.serv) { R.dia = null; R.hora = null; return; }
    const d = dia();
    if (R.dia && !d) { R.dia = null; R.hora = null; }
    else if (d && R.hora !== null && !d.hs.includes(R.hora)) R.hora = null;
  }
  function maxPaso() {
    if (!serv()) return 0;
    if (!dia()) return 1;
    if (R.hora === null) return 2;
    return 3;
  }

  /* ---------- Dibujo ---------- */
  function pintarBarra() {
    const mx = paso === 4 ? 3 : maxPaso();
    $$('#wzBarra li').forEach((li, i) => {
      const b = $('button', li);
      li.className = paso === 4 || i < paso ? 'hecho' : i === paso ? 'activo' : '';
      b.disabled = paso === 4 || i > mx;
      if (i === paso) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current');
      $('i', b).textContent = (paso === 4 || (i < paso && i <= mx)) ? '✓' : i + 1;
    });
    wz.style.setProperty('--prog', paso === 4 ? 1 : Math.min(paso, 3) / 3);
  }
  function pintarResumen() {
    const s = serv(), d = dia();
    const trozos = [];
    if (s) trozos.push(`<button type="button" data-ir="0">${s.nombre}</button>`);
    if (s && d) trozos.push(`<button type="button" data-ir="1">${cap(diaCorto(d))}</button>`);
    if (s && d && R.hora !== null) trozos.push(`<button type="button" data-ir="2">${hora(R.hora)}</button>`);
    $('#wzResumen').innerHTML = trozos.join('');
    $('#wzResumen').hidden = !trozos.length || paso === 4;
  }
  function pintarServicios() {
    $('#wzCats').innerHTML = CATS.map(c => `<button type="button" role="tab" class="${c.id === cat ? 'sel' : ''}" aria-selected="${c.id === cat}" data-wc="${c.id}">${c.nombre}</button>`).join('');
    $('#wzServicios').innerHTML = SERVICIOS.filter(s => s.cat === cat).map(s => `
      <button type="button" class="wz-serv ${R.serv === s.id ? 'sel' : ''}" data-ws="${s.id}">
        <img src="fotos/${s.img}.jpg" alt="" loading="lazy">
        <span class="n"><b>${s.nombre}</b><small>${s.desc}</small></span>
        <span class="p">${precioTxt(s)}<small>${durTxt(s.min)}</small></span>
      </button>`).join('');
  }
  function pintarDias() {
    const s = serv();
    $('#wzSub1').textContent = s ? `${s.nombre} · ${durTxt(s.min)}` : '';
    const lista = dias();
    $('#wzDias').innerHTML = s
      ? (lista.map(d => `
        <button type="button" class="wz-dia ${R.dia === d.iso ? 'sel' : ''}" data-wd="${d.iso}">
          <small>${d.hoy ? 'Hoy' : fmt(d, { weekday: 'short' })}</small><b>${d.d}</b><small>${fmt(d, { month: 'short' })}</small>
          <em>${d.hs.length <= 3 ? 'Últimos huecos' : d.hs.length + ' huecos'}</em>
        </button>`).join('') || '<p class="vacio">No hay huecos disponibles en los próximos días. Escríbenos por WhatsApp.</p>')
      : '<p class="vacio">Primero elige el servicio.</p>';
  }
  function pintarHoras() {
    const d = dia();
    $('#wzSub2').textContent = d ? cap(diaLargo(d)) : '';
    if (!d) { $('#wzHoras').innerHTML = '<p class="vacio">Primero elige el día.</p>'; return; }
    const grupo = (t, hs) => (hs.length ? `<h4>${t}</h4><div class="wz-horas">${hs.map(h => `<button type="button" class="wz-hora ${R.hora === h ? 'sel' : ''}" data-wh="${h}">${hora(h)}</button>`).join('')}</div>` : '');
    $('#wzHoras').innerHTML = grupo('Mañana', d.hs.filter(h => h < 840)) + grupo('Tarde', d.hs.filter(h => h >= 840));
  }
  function ficha(s, d, h, conCambiar) {
    const cambia = n => (conCambiar ? `<button type="button" class="wz-cambiar" data-ir="${n}">Cambiar</button>` : '');
    return `
      <div class="fila"><img src="fotos/${s.img}.jpg" alt=""><div><b>${s.nombre}</b><small>${durTxt(s.min)} · ${precioTxt(s)}</small></div>${cambia(0)}</div>
      <div class="fila"><span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M8 3v4M16 3v4M3 10h18"/></svg></span><div><b>${cap(diaLargo(d))}</b></div>${cambia(1)}</div>
      <div class="fila"><span class="ic"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg></span><div><b>${hora(h)} – ${hora(h + s.min)}</b><small>Duración aproximada</small></div>${cambia(2)}</div>`;
  }
  function pintarFicha() {
    const s = serv(), d = dia();
    $('#wzFicha').innerHTML = s && d && R.hora !== null ? ficha(s, d, R.hora, true) : '';
  }

  function render() {
    sanear();
    pintarBarra(); pintarResumen(); pintarServicios(); pintarDias(); pintarHoras(); pintarFicha();
    pasos.forEach((p, i) => {
      const activo = i === paso;
      p.inert = !activo;
      p.setAttribute('aria-hidden', String(!activo));
    });
    pista.style.transform = `translateX(${-paso * 100}%)`;
    $('#wzAtras').hidden = paso === 0 || paso === 4;
    ajustarAlto();
  }
  function ajustarAlto() { requestAnimationFrame(() => { vista.style.height = pasos[paso].offsetHeight + 'px'; }); }
  new ResizeObserver(() => ajustarAlto()).observe(pista);
  pasos.forEach(p => new ResizeObserver(() => { if (p === pasos[paso]) ajustarAlto(); }).observe(p));

  function ir(n, { foco = true, scroll = true } = {}) {
    sanear();
    paso = Math.max(0, Math.min(n, paso === 4 || n === 4 ? 4 : maxPaso()));
    if (serv()) cat = serv().cat;
    render();
    if (scroll) {
      const r = wz.getBoundingClientRect();
      if (r.top < 70 || r.top > innerHeight * 0.45) wz.scrollIntoView({ behavior: REDUCIDO ? 'auto' : 'smooth', block: 'start' });
    }
    if (foco) setTimeout(() => $('h3', pasos[paso]).focus({ preventScroll: true }), REDUCIDO ? 0 : 350);
  }
  const avanzar = n => setTimeout(() => ir(n), REDUCIDO ? 0 : 280);

  /* ---------- Enviar ---------- */
  function error(txt, campo) {
    const e = $('#wzError');
    e.textContent = txt; e.hidden = false;
    e.classList.remove('sacude'); void e.offsetWidth; e.classList.add('sacude');
    campo?.focus();
  }
  function enviar() {
    const s = serv(), d = dia();
    if (!s || !d || R.hora === null) { ir(maxPaso()); return; }
    const nombre = $('#wzNombre').value.trim().replace(/\s+/g, ' ');
    if (nombre.length < 2) return error('Escribe tu nombre para que Valme sepa quién eres.', $('#wzNombre'));
    $('#wzError').hidden = true;
    const nota = $('#wzNota').value.trim();
    const msg = `Hola Valme, soy ${nombre}. Quiero reservar: ${s.nombre} (${durTxt(s.min)}) ${d.hoy ? 'hoy' : 'el ' + fmt(d, { weekday: 'long', day: 'numeric', month: 'long' })} a las ${hora(R.hora)}.${nota ? ' ' + nota.replace(/[.!?]*$/, '.') : ''} ¿Te viene bien?`;
    cita = { s, d, h: R.hora, nombre, msg };
    abrirWA(msg);
    $('#wzFinTexto').textContent = `Se ha abierto WhatsApp con tu mensaje, ${nombre}. Pulsa «Enviar» y Valme te confirmará la hora.`;
    $('#wzFichaFin').innerHTML = ficha(s, d, cita.h, false);
    R.serv = null; R.dia = null; R.hora = null;
    $('#wzNota').value = '';
    paso = 4;
    render();
    const svg = $('.wz-check', pasos[4]); svg.classList.remove('anima'); void svg.getBoundingClientRect(); svg.classList.add('anima');
    ir(4);
  }
  function descargarIcs() {
    if (!cita) return;
    const { s, d, h } = cita;
    const f = m => `${d.y}${dosd(d.m)}${dosd(d.d)}T${dosd(Math.floor(m / 60))}${dosd(m % 60)}00`;
    const t = new Date();
    const sello = `${t.getUTCFullYear()}${dosd(t.getUTCMonth() + 1)}${dosd(t.getUTCDate())}T${dosd(t.getUTCHours())}${dosd(t.getUTCMinutes())}00Z`;
    const txt = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Valme Morales//Reserva//ES', 'BEGIN:VEVENT',
      `UID:${Date.now()}@valme-morales`, `DTSTAMP:${sello}`, `DTSTART:${f(h)}`, `DTEND:${f(h + s.min)}`,
      `SUMMARY:${s.nombre} · Valme Morales (pendiente de confirmar)`,
      'LOCATION:Av. de España 56\\, 41704 Dos Hermanas',
      'DESCRIPTION:Cita pendiente de confirmar por WhatsApp con Valme.', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([txt], { type: 'text/calendar;charset=utf-8' }));
    a.download = 'cita-valme-morales.ics';
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  async function copiar(btn) {
    if (!cita) return;
    try { await navigator.clipboard.writeText(cita.msg); }
    catch { const t = document.createElement('textarea'); t.value = cita.msg; document.body.append(t); t.select(); document.execCommand('copy'); t.remove(); }
    const antes = btn.textContent; btn.textContent = '¡Copiado!';
    setTimeout(() => { btn.textContent = antes; }, 1600);
  }

  /* ---------- Eventos ---------- */
  wz.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.ir !== undefined) { ir(+b.dataset.ir); return; }
    if (b.dataset.wc) { cat = b.dataset.wc; pintarServicios(); ajustarAlto(); return; }
    if (b.dataset.ws) { R.serv = b.dataset.ws; sanear(); pintarServicios(); pintarBarra(); pintarResumen(); avanzar(1); return; }
    if (b.dataset.wd) { if (R.dia !== b.dataset.wd) R.hora = null; R.dia = b.dataset.wd; pintarDias(); pintarBarra(); pintarResumen(); avanzar(2); return; }
    if (b.dataset.wh) { R.hora = +b.dataset.wh; pintarHoras(); pintarBarra(); pintarResumen(); avanzar(3); return; }
    if (b.id === 'wzAtras') { ir(paso - 1); return; }
    if (b.id === 'wzEnviar') { enviar(); return; }
    if (b.id === 'wzWA') { if (cita) abrirWA(cita.msg); return; }
    if (b.id === 'wzIcs') { descargarIcs(); return; }
    if (b.id === 'wzCopiar') { copiar(b); return; }
    if (b.id === 'wzOtra') { paso = 0; cat = CATS[0].id; render(); ir(0); return; }
  });
  $('#wzNombre').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); enviar(); } });
  $('#wzNombre').addEventListener('input', () => { $('#wzError').hidden = true; });
  setInterval(() => { if (paso < 3) { const antes = JSON.stringify(R); render(); if (JSON.stringify(R) !== antes) ir(maxPaso(), { foco: false, scroll: false }); } }, 60000);

  render();
  /* Llamado desde el resto de la web (botones «Reservar», huecos de portada…) */
  return {
    ir() {
      sanear();
      const n = maxPaso();
      paso = Math.min(n, 3);
      if (serv()) cat = serv().cat;
      render();
      $('#reservar').scrollIntoView({ behavior: REDUCIDO ? 'auto' : 'smooth' });
    },
  };
})();
