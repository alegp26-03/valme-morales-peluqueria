'use strict';
/* Configuración (cambiar aquí al pasar a la versión real) */
const CFG = {
  whatsapp: '34685300627',
  zona: 'Europe/Madrid',
  paso: 30,            // minutos entre huecos
  antelacion: 60,      // no se ofrecen huecos de hoy con menos de 60 min de antelación
  diasVista: 14,
};

/* Horario: [inicio, fin] en minutos. 0 = domingo … 6 = sábado */
const HORARIO = { 0: [], 1: [], 2: [[570, 1140]], 3: [[570, 1140]], 4: [[570, 1140]], 5: [[570, 1140]], 6: [[540, 840]] };
const DIAS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const ORDEN = [1, 2, 3, 4, 5, 6, 0];

/* Servicios de PRUEBA (precios ficticios) */
const CATS = [
  { id: 'corte', nombre: 'Corte y peinado' },
  { id: 'color', nombre: 'Color' },
  { id: 'trat', nombre: 'Tratamientos' },
  { id: 'novias', nombre: 'Novias y eventos' },
];
const SERVICIOS = [
  { id: 'corte', cat: 'corte', nombre: 'Lavado, corte y secado', desc: 'Corte a tu medida con lavado y secado.', min: 60, precio: 22, img: 'corte' },
  { id: 'puntas', cat: 'corte', nombre: 'Corte de puntas', desc: 'Para mantener la forma y la salud.', min: 30, precio: 12, img: 'corte' },
  { id: 'marcado', cat: 'corte', nombre: 'Lavado y marcado', desc: 'Con secador y cepillo, brillo y volumen.', min: 30, precio: 14, img: 'peinado' },
  { id: 'ondas', cat: 'corte', nombre: 'Peinado con ondas o plancha', desc: 'Para el finde o una cena.', min: 60, precio: 20, img: 'peinado' },
  { id: 'raiz', cat: 'color', nombre: 'Color de raíz', desc: 'Retoque de raíces con diagnóstico.', min: 90, precio: 32, img: 'color' },
  { id: 'tinte', cat: 'color', nombre: 'Tinte completo', desc: 'Cambio de tono o color uniforme.', min: 120, precio: 42, img: 'color' },
  { id: 'mechas', cat: 'color', nombre: 'Mechas', desc: 'Luz y dimensión, a tu ritmo.', min: 150, precio: 55, desde: true, img: 'color' },
  { id: 'balayage', cat: 'color', nombre: 'Balayage', desc: 'Degradado natural con crecimiento suave.', min: 180, precio: 85, desde: true, img: 'estilo-natural' },
  { id: 'matiz', cat: 'color', nombre: 'Matiz y brillo', desc: 'Refresca el tono entre colores.', min: 30, precio: 20, img: 'estilo-cobrizo' },
  { id: 'hidrata', cat: 'trat', nombre: 'Tratamiento hidratante', desc: 'Nutrición intensa para pelo seco.', min: 30, precio: 18, img: 'lavado' },
  { id: 'botox', cat: 'trat', nombre: 'Botox capilar', desc: 'Reduce el encrespado y devuelve cuerpo.', min: 90, precio: 60, img: 'lavado' },
  { id: 'keratina', cat: 'trat', nombre: 'Keratina / alisado', desc: 'Pelo liso, suave y manejable.', min: 150, precio: 90, desde: true, img: 'ondas' },
  { id: 'recogido', cat: 'novias', nombre: 'Recogido', desc: 'Moño, trenzas o semirrecogido.', min: 60, precio: 35, img: 'novia-recogido' },
  { id: 'invitada', cat: 'novias', nombre: 'Peinado de invitada', desc: 'Para bodas, comuniones y celebraciones.', min: 60, precio: 40, img: 'novia-perlas' },
  { id: 'novia', cat: 'novias', nombre: 'Peinado de novia + prueba', desc: 'Incluye una prueba previa.', min: 120, precio: 90, desde: true, img: 'novia-velo' },
  { id: 'extens', cat: 'novias', nombre: 'Extensiones', desc: 'Largo y volumen. Valoración previa.', min: 120, precio: null, img: 'extensiones' },
];
const ESTILOS = {
  natural: ['mechas', 'balayage', 'matiz'],
  cobrizo: ['raiz', 'tinte', 'matiz'],
  elegante: ['recogido', 'invitada', 'novia'],
  fresco: ['corte', 'marcado', 'ondas'],
};

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const dosd = n => String(n).padStart(2, '0');
const hora = m => `${Math.floor(m / 60)}:${dosd(m % 60)}`;
const durTxt = m => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) + ' min' : ''}` : `${m} min`);

/* ---------- Fecha y hora de Madrid (no la del dispositivo ni la del servidor) ---------- */
function ahoraMadrid() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {
    timeZone: CFG.zona, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(new Date()).map(x => [x.type, x.value]));
  return { y: +p.year, m: +p.month, d: +p.day, min: +p.hour * 60 + +p.minute };
}
const isoDe = (y, m, d) => `${y}-${dosd(m)}-${dosd(d)}`;
function sumaDias(y, m, d, n) { const f = new Date(Date.UTC(y, m - 1, d + n)); return { y: f.getUTCFullYear(), m: f.getUTCMonth() + 1, d: f.getUTCDate() }; }
const dowDe = ({ y, m, d }) => new Date(Date.UTC(y, m - 1, d)).getUTCDay();
const fmt = (f, opts) => new Intl.DateTimeFormat('es-ES', { timeZone: 'UTC', ...opts }).format(new Date(Date.UTC(f.y, f.m - 1, f.d, 12)));

function huecos(f, dur, esHoy, minAhora) {
  const out = [];
  for (const [a, b] of HORARIO[dowDe(f)]) {
    for (let t = a; t + dur <= b; t += CFG.paso) {
      if (esHoy && t < minAhora + CFG.antelacion) continue;
      out.push(t);
    }
  }
  return out;
}
function diasAbiertos(dur) {
  const n = ahoraMadrid(); const res = [];
  for (let i = 0; i < 40 && res.length < CFG.diasVista; i++) {
    const f = sumaDias(n.y, n.m, n.d, i);
    if (!HORARIO[dowDe(f)].length) continue;
    const hs = huecos(f, dur, i === 0, n.min);
    if (hs.length) res.push({ ...f, iso: isoDe(f.y, f.m, f.d), hoy: i === 0, hs });
  }
  return res;
}
const etiquetaDia = f => (f.hoy ? 'hoy' : fmt(f, { weekday: 'long', day: 'numeric', month: 'long' }));

/* ---------- Estado abierto / cerrado ---------- */
function estado() {
  const n = ahoraMadrid(); const f = { y: n.y, m: n.m, d: n.d };
  for (const [a, b] of HORARIO[dowDe(f)]) if (n.min >= a && n.min < b) return { abierto: true, texto: `Abierto ahora · cierra a las ${hora(b)}` };
  for (let i = 0; i < 8; i++) {
    const g = sumaDias(n.y, n.m, n.d, i);
    for (const [a] of HORARIO[dowDe(g)]) {
      if (i === 0 && n.min >= a) continue;
      return { abierto: false, texto: `Cerrado · abre ${i === 0 ? 'hoy' : i === 1 ? 'mañana' : DIAS[dowDe(g)].toLowerCase()} a las ${hora(a)}` };
    }
  }
  return { abierto: false, texto: 'Cerrado' };
}
function pintarEstado() {
  const e = estado();
  $('#estadoTexto').textContent = e.texto;
  $('#estadoPunto').classList.toggle('abierto', e.abierto);
}
function pintarHorario() {
  const hoy = dowDe(ahoraMadrid());
  $('#horarioTabla').innerHTML = ORDEN.map(d => {
    const b = HORARIO[d];
    return `<tr class="${d === hoy ? 'hoy' : ''}"><td>${DIAS[d]}</td><td>${b.length ? b.map(([x, y]) => `${hora(x)} – ${hora(y)}`).join(' · ') : 'Cerrado'}</td></tr>`;
  }).join('');
}

/* ---------- WhatsApp ---------- */
const urlWA = txt => `https://wa.me/${CFG.whatsapp}?text=${encodeURIComponent(txt)}`;
const abrirWA = txt => window.open(urlWA(txt), '_blank', 'noopener');

/* ---------- Servicios ---------- */
let filtro = 'todos';
let resaltados = [];
function pintarFiltros() {
  const caja = $('#filtros');
  caja.innerHTML = [{ id: 'todos', nombre: 'Todos' }, ...CATS].map(c => `<button class="filtro ${c.id === filtro ? 'activo' : ''}" data-f="${c.id}" role="tab" aria-selected="${c.id === filtro}">${c.nombre}</button>`).join('');
}
function pintarServicios() {
  const lista = SERVICIOS.filter(s => filtro === 'todos' || s.cat === filtro);
  $('#serviciosLista').innerHTML = lista.map((s, n) => `
    <article class="servicio ${resaltados.includes(s.id) ? 'resalta' : ''}" data-id="${s.id}" style="--i:${n}">
      <img src="fotos/${s.img}.jpg" alt="" loading="lazy">
      <div><h3>${s.nombre}</h3><p>${s.desc}</p></div>
      <div class="precio">${s.precio === null ? 'Consultar' : (s.desde ? 'desde ' : '') + s.precio + ' €'}<small>${durTxt(s.min)}</small><button class="mini" data-reservar-servicio="${s.id}">Reservar</button></div>
    </article>`).join('');
}

/* ---------- Reserva ---------- */
const R = { serv: null, dia: null, hora: null };
function pintarReserva(desdeCambioServicio = false) {
  $('#rServicios').innerHTML = SERVICIOS.map(s => `<button class="chip ${R.serv === s.id ? 'sel' : ''}" data-s="${s.id}">${s.nombre}<small>${durTxt(s.min)}</small></button>`).join('');
  const serv = SERVICIOS.find(s => s.id === R.serv);
  const dias = serv ? diasAbiertos(serv.min) : [];
  if (desdeCambioServicio && R.dia && !dias.some(d => d.iso === R.dia)) { R.dia = null; R.hora = null; }
  $('#rDias').innerHTML = serv
    ? dias.map(d => `<button class="chip ${R.dia === d.iso ? 'sel' : ''}" data-d="${d.iso}"><span>${d.hoy ? 'Hoy' : fmt(d, { weekday: 'short' })}</span><b>${d.d}</b><span>${fmt(d, { month: 'short' })}</span></button>`).join('') || '<p class="vacio">No hay huecos disponibles estos días.</p>'
    : '<p class="vacio">Primero elige el servicio.</p>';
  const dia = dias.find(d => d.iso === R.dia);
  if (dia && R.hora && !dia.hs.includes(R.hora)) R.hora = null;
  $('#rHoras').innerHTML = dia ? dia.hs.map(h => `<button class="chip ${R.hora === h ? 'sel' : ''}" data-h="${h}">${hora(h)}</button>`).join('') : '<p class="vacio">Elige un día.</p>';
  pintarResumen(serv, dia);
}
function pintarResumen(serv, dia) {
  const nombre = $('#rNombre').value.trim();
  let t = 'Elige un servicio para empezar.';
  if (serv) t = `${serv.nombre}`;
  if (serv && dia) t += ` · ${etiquetaDia(dia)}`;
  if (serv && dia && R.hora !== null) t += ` · ${hora(R.hora)}`;
  if (serv && dia && R.hora !== null && !nombre) t += ' — escribe tu nombre';
  const caja = $('#rResumen');
  if (caja.textContent !== t) { caja.textContent = t; caja.classList.remove('nuevo'); void caja.offsetWidth; if (serv) caja.classList.add('nuevo'); }
  $('#rEnviar').disabled = !(serv && dia && R.hora !== null && nombre);
}
function enviarReserva() {
  const serv = SERVICIOS.find(s => s.id === R.serv);
  const dia = diasAbiertos(serv.min).find(d => d.iso === R.dia);
  if (!serv || !dia || R.hora === null) return;
  const nombre = $('#rNombre').value.trim(); const nota = $('#rNota').value.trim();
  const cuando = dia.hoy ? 'hoy' : `el ${fmt(dia, { weekday: 'long', day: 'numeric', month: 'long' })}`;
  abrirWA(`Hola Valme, soy ${nombre}. Quiero reservar: ${serv.nombre} (${durTxt(serv.min)}) ${cuando} a las ${hora(R.hora)}.${nota ? ' ' + nota.replace(/[.!?]*$/, '.') : ''} ¿Te viene bien?`);
}
function irAReserva() { $('#reservar').scrollIntoView({ behavior: 'smooth' }); }

function pintarHuecosHero() {
  const serv = SERVICIOS.find(s => s.id === 'corte');
  const lista = diasAbiertos(serv.min).slice(0, 3).map(d => ({ d, h: d.hs[0] }));
  $('#huecosLista').innerHTML = lista.map(({ d, h }) => `<button class="hueco" data-dia="${d.iso}" data-hora="${h}"><span>${d.hoy ? 'Hoy' : fmt(d, { weekday: 'short', day: 'numeric', month: 'short' })}</span><b>${hora(h)}</b></button>`).join('') || '<p class="vacio">Consulta disponibilidad por WhatsApp.</p>';
}

/* ---------- Eventos ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('button, a'); if (!t) return;
  if (t.dataset.f) { filtro = t.dataset.f; resaltados = []; pintarFiltros(); $('#serviciosLista').classList.add('anim'); pintarServicios(); return; }
  if (t.dataset.reservarServicio) { R.serv = t.dataset.reservarServicio; R.dia = null; R.hora = null; pintarReserva(); irAReserva(); return; }
  if (t.dataset.estilo) { resaltados = ESTILOS[t.dataset.estilo]; filtro = 'todos'; pintarFiltros(); $('#serviciosLista').classList.remove('anim'); pintarServicios(); $('#servicios').scrollIntoView({ behavior: 'smooth' }); return; }
  if (t.dataset.s) { R.serv = t.dataset.s; pintarReserva(true); return; }
  if (t.dataset.d) { R.dia = t.dataset.d; R.hora = null; pintarReserva(); return; }
  if (t.dataset.h) { R.hora = +t.dataset.h; pintarReserva(); return; }
  if (t.dataset.dia) { R.serv = 'corte'; R.dia = t.dataset.dia; R.hora = +t.dataset.hora; pintarReserva(); irAReserva(); return; }
  if (t.dataset.wa) { e.preventDefault(); abrirWA(t.dataset.wa); return; }
  if (t.dataset.regalo !== undefined) { const v = +t.dataset.regalo; abrirWA(v ? `Hola Valme, quiero comprar una tarjeta regalo de ${v} €.` : 'Hola Valme, quiero comprar una tarjeta regalo. ¿Qué importes tenéis?'); return; }
  if (t.id === 'rEnviar') { enviarReserva(); return; }
  if (t.matches('.menu a')) { $('#menu').classList.remove('abierto'); $('#burger').setAttribute('aria-expanded', 'false'); }
});
$('#rNombre').addEventListener('input', () => pintarReserva());
$('#burger').addEventListener('click', () => {
  const ab = $('#menu').classList.toggle('abierto');
  $('#burger').setAttribute('aria-expanded', String(ab));
});

/* Comparador antes / después */
const rango = $('#cmpRango');
function moverCmp() {
  $('#cmpAntes').style.clipPath = `inset(0 ${100 - rango.value}% 0 0)`;
  $('#cmpAsa').style.left = rango.value + '%';
}
rango.addEventListener('input', moverCmp); moverCmp();

/* Aparición al hacer scroll */
const io = new IntersectionObserver(es => es.forEach(x => { if (x.isIntersecting) { x.target.classList.add('visto'); io.unobserve(x.target); } }), { threshold: .12 });
$$('.reveal').forEach(el => io.observe(el));

/* Arranque */
pintarFiltros(); pintarServicios(); pintarReserva(); pintarHuecosHero(); pintarEstado(); pintarHorario();
setInterval(() => { pintarEstado(); pintarHuecosHero(); }, 60000);
