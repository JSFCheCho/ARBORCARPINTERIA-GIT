(() => {
  const body = document.body;
  const header = document.getElementById('site-header');
  const sections = [...document.querySelectorAll('[data-chapter]')];
  const navLinks = [...document.querySelectorAll('[data-section-link]')];
  const currentPage = document.getElementById('current-page');
  const menu = document.getElementById('mobile-menu');
  const menuTrigger = document.getElementById('menu-trigger');
  const menuClose = document.getElementById('menu-close');

  body.classList.add('js-ready');

  // Si una fotografía remota no está disponible, muestra una ilustración local de respaldo.
  document.querySelectorAll('img[data-fallback]').forEach((image) => {
    image.addEventListener('error', () => {
      if (image.dataset.fallbackApplied === 'true') return;
      image.dataset.fallbackApplied = 'true';
      image.src = image.dataset.fallback;
    });
  });
  document.getElementById('year').textContent = new Date().getFullYear();

  const closeMenu = () => {
    if (menu.hidden) return;
    menu.hidden = true;
    body.classList.remove('menu-open');
    menuTrigger.setAttribute('aria-expanded', 'false');
    menuTrigger.focus({ preventScroll: true });
  };

  const openMenu = () => {
    menu.hidden = false;
    body.classList.add('menu-open');
    menuTrigger.setAttribute('aria-expanded', 'true');
    menuClose.focus({ preventScroll: true });
  };

  menuTrigger.addEventListener('click', () => {
    if (menu.hidden) openMenu();
    else closeMenu();
  });
  menuClose.addEventListener('click', closeMenu);

  menu.addEventListener('click', (event) => {
    const link = event.target.closest('a[href^="#"]');
    if (!link) return;
    closeMenu();
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !menu.hidden) closeMenu();
    if (event.key === 'Tab' && !menu.hidden) {
      const focusable = [...menu.querySelectorAll('a[href], button:not([disabled])')];
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });

  const setActiveSection = (sectionId) => {
    const section = sections.find(item => item.id === sectionId);
    if (!section) return;
    const index = sections.indexOf(section) + 1;
    if (currentPage) currentPage.textContent = String(index).padStart(2, '0');
    navLinks.forEach(link => {
      const active = link.dataset.sectionLink === sectionId;
      link.classList.toggle('is-active', active);
      if (active) link.setAttribute('aria-current', 'location');
      else link.removeAttribute('aria-current');
    });
    sections.forEach(item => item.classList.toggle('is-visible', item.id === sectionId));
  };

  setActiveSection(sections[0]?.id || 'mision');

  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver((entries) => {
      const visible = entries
        .filter(entry => entry.isIntersecting)
        .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (visible) setActiveSection(visible.target.id);
    }, {
      root: null,
      rootMargin: `-${header.offsetHeight}px 0px -38% 0px`,
      threshold: [0.12, 0.25, 0.45, 0.65]
    });
    sections.forEach(section => observer.observe(section));
  } else {
    const updateActive = () => {
      const marker = window.scrollY + header.offsetHeight + window.innerHeight * 0.45;
      let active = sections[0];
      sections.forEach(section => {
        if (section.offsetTop <= marker) active = section;
      });
      setActiveSection(active.id);
    };
    window.addEventListener('scroll', updateActive, { passive: true });
    updateActive();
  }

  navLinks.forEach(link => {
    link.addEventListener('click', () => {
      const target = document.getElementById(link.dataset.sectionLink);
      if (target) setActiveSection(target.id);
    });
  });

  // Al rotar o redimensionar, el observador conserva la sección visible y el menú se cierra.
  window.addEventListener('resize', () => {
    if (window.innerWidth > 900 && !menu.hidden) {
      menu.hidden = true;
      body.classList.remove('menu-open');
      menuTrigger.setAttribute('aria-expanded', 'false');
    }
  }, { passive: true });
})();
