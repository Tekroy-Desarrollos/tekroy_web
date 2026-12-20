// Mobile menu toggle.
(() => {
  const toggle = document.getElementById('nav-toggle');
  const menu = document.getElementById('mobile-menu');
  if (!toggle || !menu) return;
  const close = () => { menu.classList.remove('is-open'); toggle.setAttribute('aria-expanded', 'false'); };
  toggle.addEventListener('click', () => {
    const open = menu.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(open));
  });
  menu.querySelectorAll('a').forEach((a) => a.addEventListener('click', close));
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
})();

// Reveal once when an element enters the viewport.
(() => {
  const targets = document.querySelectorAll('[data-reveal]');
  if (!targets.length) return;
  if (!('IntersectionObserver' in window)) { targets.forEach((el) => el.classList.add('is-in')); return; }
  const io = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-in');
      io.unobserve(entry.target);
    }
  }, { rootMargin: '0px 0px -10% 0px', threshold: 0.1 });
  targets.forEach((el) => io.observe(el));
  window.addEventListener('load', () => setTimeout(() => {
    targets.forEach((el) => { const r = el.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) el.classList.add('is-in'); });
  }, 2500));
})();

// Seamless marquee — each track holds a card set followed by an identical duplicate set.
// Looping via "-50%" only lines up when the two halves are exactly equal width, which isn't
// true once a flex `gap` sits at the seam between them. Measure the real pixel distance to the
// duplicate's first card instead, so the loop point is pixel-perfect and never visibly jumps.
(() => {
  const tracks = [...document.querySelectorAll('.carousel-track')];
  if (!tracks.length) return;
  const measure = (track) => {
    const items = track.children;
    const half = items.length / 2;
    const first = items[0];
    const second = items[half];
    if (!first || !second) return;
    const dist = second.getBoundingClientRect().left - first.getBoundingClientRect().left;
    if (dist > 0) track.style.setProperty('--loop-dist', `${dist}px`);
  };
  const measureAll = () => tracks.forEach(measure);
  measureAll();
  window.addEventListener('load', measureAll);
  let resizeTimer;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(measureAll, 150);
  });
})();

// Sector filter — pauses the auto-scrolling product carousel and shows only the matching cards.
(() => {
  const group = document.getElementById('filters');
  const carousel = document.getElementById('carousel');
  const track = document.getElementById('carousel-track');
  if (!group || !carousel || !track) return;
  const buttons = [...group.querySelectorAll('button')];
  const items = [...track.querySelectorAll('.p-card')];
  group.addEventListener('click', (e) => {
    const btn = e.target.closest('button');
    if (!btn) return;
    const filter = btn.dataset.filter;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    if (filter === 'all') {
      carousel.classList.remove('is-filtered');
      track.style.animation = '';
      track.style.transform = '';
    } else {
      carousel.classList.add('is-filtered');
      items.forEach((it) => it.classList.toggle('is-match', !it.hasAttribute('aria-hidden') && it.dataset.sector === filter));
      track.style.animation = 'none';
      track.style.transform = 'translateX(0)';
    }
  });
})();

// Formularios de contacto: se envían a enviar.php y muestran la confirmación en la misma página.
// Si el envío falla (sin conexión, servidor sin PHP, etc.), se abre el correo del visitante
// con el mensaje listo, para no perder el contacto.
(() => {
  const forms = document.querySelectorAll('.js-lead-form');
  if (!forms.length) return;
  const DESTINO = 'contacto@tekroy.cl';

  const mailtoDe = (form, asunto) => {
    const d = new FormData(form);
    const lineas = [
      `Nombre: ${d.get('nombre') || ''}`,
      `Correo: ${d.get('correo') || ''}`,
      d.get('empresa') ? `Organización: ${d.get('empresa')}` : '',
      d.get('telefono') ? `Teléfono: ${d.get('telefono')}` : '',
      d.get('tipo') ? `Tipo de organización: ${d.get('tipo')}` : '',
      d.get('etapa') ? `Etapa del proyecto: ${d.get('etapa')}` : '',
      '',
      d.get('mensaje') || '',
    ].filter((l, i) => l !== '' || i === 6);
    return `mailto:${DESTINO}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(lineas.join('\n'))}`;
  };

  forms.forEach((form) => {
    const status = form.querySelector('.form-status');
    const boton = form.querySelector('button[type="submit"]');
    const textoBoton = boton ? boton.innerHTML : '';

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (!form.checkValidity()) { form.reportValidity(); return; }

      const asunto = form.dataset.asunto || 'Consulta desde tekroy.cl';
      const datos = new FormData(form);
      datos.set('asunto', asunto);
      datos.set('pagina', location.pathname);
      datos.set('tiempo', String(Math.round(performance.now() / 1000)));

      if (boton) { boton.disabled = true; boton.textContent = 'Enviando…'; }

      try {
        const r = await fetch(form.getAttribute('action') || 'enviar.php', {
          method: 'POST', body: datos, headers: { Accept: 'application/json' },
        });
        const j = await r.json();
        if (!r.ok || !j.ok) throw new Error(j.error || 'Error de envío');

        const nombre = (datos.get('nombre') || '').toString().split(' ')[0];
        const inner = form.querySelector('.bezel-inner');
        inner.innerHTML = '';
        const h = document.createElement('p'); h.className = 'form-ok-title'; h.textContent = `¡Gracias${nombre ? ', ' + nombre : ''}!`;
        const p = document.createElement('p'); p.className = 'form-ok-text';
        p.textContent = `Recibimos tu mensaje. Te responderemos a ${datos.get('correo')} dentro de nuestro horario hábil (lunes a viernes, 9:00–17:30).`;
        inner.append(h, p);
        inner.setAttribute('role', 'status');

        if (window.tkTrack) window.tkTrack('generate_lead', {
          form_id: form.id, subject: asunto,
          organization_type: datos.get('tipo') || '', project_stage: datos.get('etapa') || '',
        });
      } catch (err) {
        if (boton) { boton.disabled = false; boton.innerHTML = textoBoton; }
        if (status) {
          status.innerHTML = '';
          status.append('No pudimos enviar el formulario. Te abrimos tu correo con el mensaje listo; si no se abre, escríbenos a ');
          const a = document.createElement('a'); a.href = `mailto:${DESTINO}`; a.textContent = DESTINO;
          status.append(a, '.');
          status.classList.add('is-error');
        }
        if (window.tkTrack) window.tkTrack('form_fallback', { form_id: form.id, subject: asunto });
        window.location.href = mailtoDe(form, asunto);
      }
    });
  });
})();
