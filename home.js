// Home — industrias → catálogo: el enlace aplica el filtro de sector antes de bajar.
(() => {
  document.querySelectorAll('[data-filter-link]').forEach((a) => {
    a.addEventListener('click', () => {
      const btn = document.querySelector(`#filters [data-filter="${a.dataset.filterLink}"]`);
      if (btn) btn.click();
    });
  });
})();
