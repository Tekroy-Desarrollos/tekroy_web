// Analítica del sitio (Google Analytics 4).
//
// Para activarla: pega el ID de medición de GA4 (empieza con "G-") en GA_ID.
// Mientras GA_ID esté vacío no se carga nada de Google ni se muestra el aviso de cookies;
// los eventos se registran igual en window.dataLayer, sin salir del navegador.
//
// Eventos que envía (además de los automáticos de GA4: page_view, user_engagement, etc.):
//   generate_lead      formulario enviado con éxito (marcarlo como "evento clave" en GA4)
//   form_start         primera interacción con un formulario
//   form_fallback      el envío falló y se abrió el correo del visitante
//   contact_click      clic en el correo contacto@tekroy.cl
//   cta_click          clic en un botón de llamada a la acción (Escríbenos, Conversemos…)
//   section_view       el visitante llegó a una sección clave (servicios, clientes, contacto…)
//   scroll_depth       avance de lectura: 25, 50, 75 y 100 % de la página
//   faq_open           abrió una pregunta frecuente
//   catalog_filter     usó un filtro del catálogo
//   service_click      clic en un servicio desde la home u "Otros servicios"
// Cada evento lleva page_group (home, servicio, fondos, educacion, privacidad, 404).

const GA_ID = 'G-ZM778F1M7B';

(() => {
  window.dataLayer = window.dataLayer || [];
  function gtag() { window.dataLayer.push(arguments); }
  window.gtag = window.gtag || gtag;

  // Tipo de página, para agrupar el contenido en los informes.
  const path = location.pathname.replace(/^\//, '');
  const grupos = {
    '': 'home', 'index.html': 'home',
    'diseno-de-hardware.html': 'servicio', 'software-embebido.html': 'servicio',
    'produccion-electronica.html': 'servicio', 'soporte-y-reparaciones.html': 'servicio',
    'logistica-de-componentes.html': 'servicio',
    'fondos-corfo-anid.html': 'fondos', 'educacion.html': 'educacion',
    'politica-de-privacidad.html': 'privacidad',
  };
  const pageGroup = document.title.startsWith('Página no encontrada') ? '404' : (grupos[path] || 'otra');

  // API única para el resto del sitio: window.tkTrack('evento', { ... })
  window.tkTrack = (name, params = {}) => {
    window.gtag('event', name, { page_group: pageGroup, ...params });
  };

  // ---------- Google Analytics + consentimiento ----------
  if (GA_ID) {
    const CLAVE = 'tk_consent';
    const guardado = localStorage.getItem(CLAVE);

    // Por defecto no se guardan cookies de analítica hasta que el visitante acepte.
    window.gtag('consent', 'default', {
      analytics_storage: guardado === 'granted' ? 'granted' : 'denied',
      ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied',
    });
    window.gtag('js', new Date());
    window.gtag('config', GA_ID, { content_group: pageGroup });

    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
    document.head.appendChild(s);

    if (!guardado) {
      const aviso = document.createElement('div');
      aviso.className = 'consent';
      aviso.setAttribute('role', 'dialog');
      aviso.setAttribute('aria-label', 'Aviso de cookies');
      aviso.innerHTML = `
        <p>Usamos cookies de analítica para entender cómo se usa el sitio y mejorarlo. <a href="/politica-de-privacidad.html">Más información</a></p>
        <div class="consent-actions">
          <button type="button" class="consent-btn" data-c="denied">Rechazar</button>
          <button type="button" class="consent-btn is-primary" data-c="granted">Aceptar</button>
        </div>`;
      aviso.addEventListener('click', (e) => {
        const b = e.target.closest('[data-c]');
        if (!b) return;
        localStorage.setItem(CLAVE, b.dataset.c);
        window.gtag('consent', 'update', { analytics_storage: b.dataset.c });
        aviso.remove();
      });
      const montar = () => document.body.appendChild(aviso);
      document.body ? montar() : document.addEventListener('DOMContentLoaded', montar);
    }
  }

  // ---------- Eventos de navegación ----------
  const listo = (fn) => (document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn) : fn());

  listo(() => {
    // Clics: correo, botones de acción y servicios.
    document.addEventListener('click', (e) => {
      const a = e.target.closest('a');
      if (!a) return;
      const href = a.getAttribute('href') || '';
      const zona = a.closest('.topbar, .mobile-menu') ? 'menu'
        : a.closest('.footer') ? 'pie'
        : (a.closest('section') && (a.closest('section').id || a.closest('section').className.split(' ')[0])) || 'otra';

      if (href.startsWith('mailto:')) {
        window.tkTrack('contact_click', { method: 'email', location: zona });
      } else if (a.classList.contains('button')) {
        window.tkTrack('cta_click', { cta_text: a.textContent.replace('↗', '').trim(), location: zona });
      } else if (a.closest('.svc-row, .svc-list')) {
        window.tkTrack('service_click', { service: href.replace('.html', '').replace(/^\//, ''), location: zona });
      }
    });

    // Preguntas frecuentes abiertas.
    document.querySelectorAll('details').forEach((d) => {
      d.addEventListener('toggle', () => {
        if (d.open) window.tkTrack('faq_open', { question: (d.querySelector('summary') || d).textContent.trim().slice(0, 100) });
      });
    });

    // Filtros del catálogo.
    document.querySelectorAll('[data-filter]').forEach((b) => {
      b.addEventListener('click', () => window.tkTrack('catalog_filter', { filter: b.dataset.filter }));
    });

    // Primera interacción con un formulario.
    document.querySelectorAll('.js-lead-form').forEach((f) => {
      f.addEventListener('focusin', () => window.tkTrack('form_start', { form_id: f.id }), { once: true });
    });

    // Secciones clave vistas (una vez por página).
    const claves = document.querySelectorAll('main section[id], #contacto-servicio, #contacto-edu');
    if ('IntersectionObserver' in window && claves.length) {
      const io = new IntersectionObserver((entradas) => {
        entradas.forEach((en) => {
          if (!en.isIntersecting) return;
          window.tkTrack('section_view', { section: en.target.id });
          io.unobserve(en.target);
        });
      }, { threshold: 0.4 });
      claves.forEach((s) => io.observe(s));
    }

    // Profundidad de lectura.
    const hitos = [25, 50, 75, 100];
    const vistos = new Set();
    const medir = () => {
      const alto = document.documentElement.scrollHeight - innerHeight;
      const pct = alto <= 0 ? 100 : Math.round((scrollY / alto) * 100);
      hitos.forEach((h) => {
        if (pct >= h && !vistos.has(h)) { vistos.add(h); window.tkTrack('scroll_depth', { percent: h }); }
      });
    };
    addEventListener('scroll', medir, { passive: true });
  });
})();
