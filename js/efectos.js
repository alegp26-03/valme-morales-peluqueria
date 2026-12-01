'use strict';
/* Efectos y visor de fotos. Se carga después de app.js. */
(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const REDUCIDO = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const TACTIL = matchMedia('(hover: none)').matches;

  /* ---------- Aparición escalonada ---------- */
  ['.estilos', '.servicios', '.opiniones', '.regalos', '.galeria', '.mosaico', '.comparacion'].forEach(sel =>
    $$(sel + '>*').forEach((el, i) => el.style.setProperty('--d', i * 90 + 'ms')));

  /* ---------- Scroll: progreso, cabecera y parallax de la portada ---------- */
  const progreso = $('#progreso'), cab = $('#cabecera'), hero = $('.hero'), heroImg = $('.hero-foto');
  let pendiente = false;
  function alScroll() {
    pendiente = false;
    const y = scrollY, max = document.documentElement.scrollHeight - innerHeight;
    progreso.style.transform = `scaleX(${max > 0 ? Math.min(1, y / max) : 0})`;
    cab.classList.toggle('fija', y > 40);
    if (!REDUCIDO && y < hero.offsetHeight + 100) heroImg.style.translate = `0 ${Math.min(y * 0.22, hero.offsetHeight * 0.12)}px`;
  }
  addEventListener('scroll', () => { if (!pendiente) { pendiente = true; requestAnimationFrame(alScroll); } }, { passive: true });
  alScroll();

  /* ---------- Contador de la nota ---------- */
  const cuenta = $('#cuenta');
  if (cuenta && !REDUCIDO) {
    const fin = +cuenta.dataset.a;
    const obs = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      obs.disconnect();
      const t0 = performance.now();
      (function paso(t) {
        const p = Math.min(1, (t - t0) / 1400);
        cuenta.textContent = (fin * (1 - Math.pow(1 - p, 3))).toFixed(1).replace('.', ',');
        if (p < 1) requestAnimationFrame(paso);
      })(t0);
    }, { threshold: 0.6 });
    obs.observe(cuenta);
  }

  /* ---------- Onda al pulsar botones ---------- */
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest('.boton');
    if (!b || b.disabled || REDUCIDO) return;
    const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2;
    const s = document.createElement('span');
    s.className = 'rip';
    s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`;
    b.append(s);
    s.addEventListener('animationend', () => s.remove());
  });

  /* ---------- Inclinación 3D de tarjetas (solo con ratón) ---------- */
  if (!TACTIL && !REDUCIDO) {
    $$('.tarjeta-estilo,.tarjeta-regalo').forEach(c => {
      c.addEventListener('pointermove', e => {
        const r = c.getBoundingClientRect();
        c.style.setProperty('--ry', ((e.clientX - r.left) / r.width - 0.5) * 10 + 'deg');
        c.style.setProperty('--rx', -((e.clientY - r.top) / r.height - 0.5) * 10 + 'deg');
      });
      c.addEventListener('pointerleave', () => { c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); });
    });
  }

  /* ---------- Antes/después: se mueve solo una vez para enseñar cómo funciona ---------- */
  const cmp = $('#comparador'), rango = $('#cmpRango');
  if (cmp && rango && !REDUCIDO) {
    let usuario = false;
    ['pointerdown', 'keydown', 'touchstart'].forEach(ev => rango.addEventListener(ev, () => { usuario = true; }, { passive: true }));
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      (function paso(t) {
        if (usuario) return;
        const p = Math.min(1, (t - t0) / 2800);
        rango.value = p < 1 ? 50 + 32 * Math.sin(p * Math.PI * 2) * (1 - p * 0.35) : 50;
        rango.dispatchEvent(new Event('input'));
        if (p < 1) requestAnimationFrame(paso);
      })(t0);
    }, { threshold: 0.55 });
    io.observe(cmp);
  }

  /* ---------- La barra fija «Reservar» se oculta mientras estás reservando ---------- */
  const secReserva = $('#reservar');
  if (secReserva) new IntersectionObserver(([e]) => document.body.classList.toggle('en-reserva', e.isIntersecting), { threshold: 0.25 }).observe(secReserva);

  /* ---------- Menú móvil: se cierra con Escape o al tocar fuera ---------- */
  const cerrarMenu = () => { $('#menu').classList.remove('abierto'); $('#burger').setAttribute('aria-expanded', 'false'); };
  document.addEventListener('click', e => { if (!e.target.closest('.cabecera')) cerrarMenu(); });

  /* ======================= VISOR DE FOTOS ======================= */
  const LB = { el: null, img: null, esc: null, items: [], i: 0, z: 1, x: 0, y: 0, ptrs: new Map(), pan: null, pinch: null, prev: null };
  const ZMAX = 4;

  function lbCrear() {
    if (LB.el) return;
    const el = document.createElement('div');
    el.className = 'lb';
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', 'Visor de fotos');
    el.innerHTML = `
      <button class="lb-btn lb-cerrar" aria-label="Cerrar (Esc)">✕</button>
      <div class="lb-zoom"><button class="lb-btn" data-z="-" aria-label="Alejar">−</button><button class="lb-btn" data-z="+" aria-label="Acercar">+</button></div>
      <button class="lb-btn lb-ant" aria-label="Foto anterior">‹</button>
      <button class="lb-btn lb-sig" aria-label="Foto siguiente">›</button>
      <div class="lb-escena"><img class="lb-img" alt="" draggable="false"></div>
      <p class="lb-pie"><span class="lb-txt"></span><span class="lb-cont"></span></p>`;
    document.body.append(el);
    LB.el = el; LB.img = $('.lb-img', el); LB.esc = $('.lb-escena', el);

    el.addEventListener('click', e => {
      if (e.target === el || e.target === LB.esc) return lbCerrar();
      const b = e.target.closest('button');
      if (!b) return;
      if (b.classList.contains('lb-cerrar')) lbCerrar();
      else if (b.classList.contains('lb-ant')) lbMostrar(LB.i - 1, -1);
      else if (b.classList.contains('lb-sig')) lbMostrar(LB.i + 1, 1);
      else if (b.dataset.z) lbZoom(LB.z * (b.dataset.z === '+' ? 1.5 : 1 / 1.5));
    });
    LB.esc.addEventListener('wheel', e => { e.preventDefault(); lbZoom(LB.z * (e.deltaY < 0 ? 1.2 : 1 / 1.2), e.clientX, e.clientY); }, { passive: false });

    const img = LB.img;
    img.addEventListener('pointerdown', e => {
      img.setPointerCapture(e.pointerId);
      LB.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (LB.ptrs.size === 1) { LB.pan = { x0: e.clientX, y0: e.clientY, bx: LB.x, by: LB.y, mov: 0 }; img.classList.add('arrastra'); }
      else if (LB.ptrs.size === 2) { const [a, b] = [...LB.ptrs.values()]; LB.pinch = { d0: Math.hypot(a.x - b.x, a.y - b.y), z0: LB.z }; LB.pan = null; }
    });
    img.addEventListener('pointermove', e => {
      if (!LB.ptrs.has(e.pointerId)) return;
      LB.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (LB.ptrs.size === 2 && LB.pinch) {
        const [a, b] = [...LB.ptrs.values()];
        lbZoom(LB.pinch.z0 * Math.hypot(a.x - b.x, a.y - b.y) / LB.pinch.d0, (a.x + b.x) / 2, (a.y + b.y) / 2);
      } else if (LB.pan) {
        const dx = e.clientX - LB.pan.x0, dy = e.clientY - LB.pan.y0;
        LB.pan.mov = Math.max(LB.pan.mov, Math.hypot(dx, dy));
        if (LB.z > 1) { LB.x = LB.pan.bx + dx; LB.y = LB.pan.by + dy; lbLimites(); lbTransform(); }
      }
    });
    const fin = e => {
      if (!LB.ptrs.has(e.pointerId)) return;
      LB.ptrs.delete(e.pointerId);
      img.classList.remove('arrastra');
      if (LB.pinch && LB.ptrs.size < 2) LB.pinch = null;
      const p = LB.pan; LB.pan = null;
      if (!p || e.type !== 'pointerup') return;
      const dx = e.clientX - p.x0, dy = e.clientY - p.y0;
      if (p.mov < 6) { LB.z > 1 ? lbZoom(1) : lbZoom(2.5, e.clientX, e.clientY); }
      else if (LB.z === 1 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.3 && LB.items.length > 1) lbMostrar(LB.i + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
      else if (LB.z === 1 && dy > 110 && Math.abs(dy) > Math.abs(dx) * 1.3) lbCerrar();
    };
    img.addEventListener('pointerup', fin);
    img.addEventListener('pointercancel', fin);
  }

  function lbTransform() {
    LB.img.style.transform = `translate(${LB.x}px,${LB.y}px) scale(${LB.z})`;
    LB.img.classList.toggle('zoom', LB.z > 1);
  }
  function lbLimites() {
    const r = LB.esc.getBoundingClientRect();
    const mx = Math.max(0, (LB.img.offsetWidth * LB.z - r.width) / 2), my = Math.max(0, (LB.img.offsetHeight * LB.z - r.height) / 2);
    LB.x = Math.min(mx, Math.max(-mx, LB.x));
    LB.y = Math.min(my, Math.max(-my, LB.y));
  }
  function lbZoom(nz, cx, cy) {
    nz = Math.min(ZMAX, Math.max(1, nz));
    const r = LB.esc.getBoundingClientRect();
    const ox = (cx ?? r.left + r.width / 2) - (r.left + r.width / 2), oy = (cy ?? r.top + r.height / 2) - (r.top + r.height / 2);
    const k = nz / LB.z;
    LB.x = ox - (ox - LB.x) * k; LB.y = oy - (oy - LB.y) * k; LB.z = nz;
    if (nz === 1) { LB.x = 0; LB.y = 0; }
    lbLimites(); lbTransform();
  }
  function lbMostrar(i, dir) {
    const n = LB.items.length;
    LB.i = (i + n) % n;
    const it = LB.items[LB.i];
    LB.z = 1; LB.x = 0; LB.y = 0;
    LB.img.style.transform = ''; LB.img.classList.remove('zoom');
    LB.img.src = it.src; LB.img.alt = it.alt;
    $('.lb-txt', LB.el).textContent = it.alt;
    $('.lb-cont', LB.el).textContent = n > 1 ? `${LB.i + 1} / ${n}` : '';
    if (dir && !REDUCIDO) LB.img.animate([{ opacity: 0, transform: `translateX(${dir * 50}px)` }, { opacity: 1, transform: 'none' }], { duration: 300, easing: 'ease-out' });
    [1, -1].forEach(d => { const v = LB.items[(LB.i + d + n) % n]; if (v) new Image().src = v.src; });
  }
  function lbAbrir(items, i, origen) {
    lbCrear();
    LB.items = items; LB.prev = document.activeElement;
    LB.el.classList.toggle('solo', items.length < 2);
    LB.el.hidden = false;
    document.documentElement.classList.add('lb-abierto');
    lbMostrar(i, 0);
    requestAnimationFrame(() => {
      LB.el.classList.add('on');
      if (origen && !REDUCIDO) {
        const a = origen.getBoundingClientRect(), b = LB.img.getBoundingClientRect();
        if (a.width && b.width) {
          LB.img.animate([
            { transform: `translate(${a.left + a.width / 2 - (b.left + b.width / 2)}px,${a.top + a.height / 2 - (b.top + b.height / 2)}px) scale(${a.width / b.width})`, opacity: 0.5 },
            { transform: 'none', opacity: 1 },
          ], { duration: 450, easing: 'cubic-bezier(.2,.8,.2,1)' });
        }
      }
      $('.lb-cerrar', LB.el).focus({ preventScroll: true });
    });
  }
  function lbCerrar() {
    if (!LB.el || LB.el.hidden) return;
    LB.el.classList.remove('on');
    document.documentElement.classList.remove('lb-abierto');
    setTimeout(() => { if (!LB.el.classList.contains('on')) LB.el.hidden = true; }, 300);
    LB.prev?.focus?.({ preventScroll: true });
  }
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') cerrarMenu();
    if (!LB.el || LB.el.hidden) return;
    if (e.key === 'Escape') lbCerrar();
    else if (e.key === 'ArrowRight' && LB.items.length > 1) lbMostrar(LB.i + 1, 1);
    else if (e.key === 'ArrowLeft' && LB.items.length > 1) lbMostrar(LB.i - 1, -1);
    else if (e.key === '+' || e.key === '=') lbZoom(LB.z * 1.5);
    else if (e.key === '-') lbZoom(LB.z / 1.5);
    else if (e.key === 'Tab') {
      const bs = $$('button', LB.el).filter(b => b.offsetParent !== null);
      const k = bs.indexOf(document.activeElement);
      e.preventDefault();
      bs[(k + (e.shiftKey ? -1 : 1) + bs.length) % bs.length].focus();
    }
  });

  /* Qué fotos se pueden ampliar */
  const grupos = new Map();
  $$('.galeria img,.mosaico img,.foto-marco img').forEach(img => {
    const g = img.closest('.galeria,.mosaico') || img;
    if (!grupos.has(g)) grupos.set(g, []);
    grupos.get(g).push(img);
  });
  grupos.forEach(lista => lista.forEach(img => {
    img.classList.add('zoomable');
    img.tabIndex = 0;
    img.setAttribute('role', 'button');
    img.setAttribute('aria-label', 'Ampliar foto: ' + img.alt);
    const abrir = () => lbAbrir(lista.map(x => ({ src: x.currentSrc || x.src, alt: x.alt })), lista.indexOf(img), img);
    img.addEventListener('click', abrir);
    img.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(); } });
  }));
  /* Miniaturas de la carta de servicios (se redibujan, por eso delegamos) */
  document.addEventListener('click', e => {
    const img = e.target.closest('.servicio img');
    if (img) lbAbrir([{ src: img.src, alt: img.closest('.servicio').querySelector('h3').textContent }], 0, img);
  });
})();
