(() => {
  'use strict';

  const body = document.body;
  const main = document.getElementById('contenido');
  const header = document.getElementById('site-header');
  const sections = [...document.querySelectorAll('[data-chapter]')];
  const navLinks = [...document.querySelectorAll('[data-section-link]')];
  const currentPage = document.getElementById('current-page');
  const menu = document.getElementById('mobile-menu');
  const menuTrigger = document.getElementById('menu-trigger');
  const menuClose = document.getElementById('menu-close');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const connection = navigator.connection;

  if (!main || !header || !sections.length) return;

  body.classList.add('js-ready');

  let framePending = false;
  let layoutDirty = true;
  let activeId = '';
  let initialHashPending = Boolean(window.location.hash);

  const media = [];

  // A zero-height marker keeps the original anchor position.
  const chapters = sections.map((section, index) => {
    const anchor = document.createElement('div');

    anchor.className = 'chapter-anchor';
    anchor.setAttribute('aria-hidden', 'true');

    section.before(anchor);
    section.style.setProperty('--chapter-layer', String(index + 1));
    section.setAttribute('tabindex', '-1');

    return { section, anchor };
  });

  body.classList.add('stack-ready');

  function scheduleUpdate(remeasure = false) {
    layoutDirty = layoutDirty || remeasure;

    if (framePending) return;

    framePending = true;
    window.requestAnimationFrame(update);
  }

  function setActiveSection(id) {
    if (activeId === id) return;

    activeId = id;

    const index = sections.findIndex(section => section.id === id);

    if (currentPage) {
      currentPage.textContent = String(index + 1).padStart(2, '0');
    }

    navLinks.forEach(link => {
      const active = link.dataset.sectionLink === id;

      link.classList.toggle('is-active', active);

      if (active) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  function updateVideoControl(state) {
    if (!state.button) return;

    state.button.textContent = (!state.video.paused || state.pending)
      ? 'Pausar video'
      : 'Reproducir video';
  }

  function playVideo(state) {
    if (state.failed || state.pending || !state.video.paused) return;

    state.pending = true;
    updateVideoControl(state);

    const attempt = state.video.play();

    Promise.resolve(attempt)
      .catch(error => {
        if (error.name !== 'AbortError') {
          state.blocked = true;
        }
      })
      .finally(() => {
        state.pending = false;
        updateVideoControl(state);
        scheduleUpdate();
      });
  }

  document.querySelectorAll('.chapter-video').forEach(video => {
    const panel = video.closest('.video-panel');

    const state = {
      video,
      section: video.closest('[data-chapter]'),
      button: panel.querySelector('[data-video-toggle]'),
      error: panel.querySelector('[data-video-error]'),
      pending: false,
      failed: false,
      blocked: false,
      userPaused: false,
      userRequested: false
    };

    video.muted = true;
    video.defaultMuted = true;

    if (state.button) {
      video.controls = false;
      state.button.hidden = false;

      state.button.addEventListener('click', () => {
        if (!video.paused || state.pending) {
          state.userPaused = true;
          state.userRequested = false;
          video.pause();
        } else {
          state.userPaused = false;
          state.userRequested = true;
          state.blocked = false;
          playVideo(state);
        }

        updateVideoControl(state);
      });
    }

    video.addEventListener('play', () => updateVideoControl(state));
    video.addEventListener('pause', () => updateVideoControl(state));

    const showError = () => {
      state.failed = true;
      video.pause();

      if (state.error) state.error.hidden = false;
      if (state.button) state.button.hidden = true;
    };

    video.addEventListener('error', showError);

    if (video.error) showError();

    media.push(state);
  });

  function update() {
    framePending = false;

    const viewportHeight = document.documentElement.clientHeight;
    const headerHeight = header.getBoundingClientRect().height;

    if (layoutDirty) {
      const heights = sections.map(
        section => section.getBoundingClientRect().height
      );

      sections.forEach((section, index) => {
        const pinTop = Math.min(0, viewportHeight - heights[index]);

        section.style.setProperty('--pin-top', `${pinTop}px`);
      });

      layoutDirty = false;
    }

    const rects = sections.map(
      section => section.getBoundingClientRect()
    );

    const visibleAreas = rects.map((rect, index) => {
      const top = Math.max(headerHeight, rect.top);

      const bottom = Math.min(
        viewportHeight,
        rect.bottom,
        rects[index + 1]?.top ?? Infinity
      );

      return {
        top,
        bottom,
        height: Math.max(0, bottom - top)
      };
    });

    let activeIndex = 0;

    visibleAreas.forEach((area, index) => {
      if (area.height > visibleAreas[activeIndex].height) {
        activeIndex = index;
      }

      sections[index].classList.toggle(
        'is-visible',
        area.height > 0
      );
    });

    setActiveSection(sections[activeIndex].id);

    const autoAllowed = !reducedMotion.matches && !connection?.saveData;

    media.forEach(state => {
      const area = visibleAreas[sections.indexOf(state.section)];
      const rect = state.video.getBoundingClientRect();

      const visibleHeight = Math.max(
        0,
        Math.min(area.bottom, rect.bottom) -
        Math.max(area.top, rect.top)
      );

      const visible =
        visibleHeight >= Math.min(80, rect.height * 0.15) &&
        rect.height > 0;

      const shouldPlay =
        visible &&
        !document.hidden &&
        !body.classList.contains('menu-open') &&
        !state.userPaused &&
        !state.failed &&
        !state.blocked &&
        (autoAllowed || state.userRequested);

      if (shouldPlay) {
        playVideo(state);
      } else if (!state.video.paused || state.pending) {
        state.video.pause();
      }
    });
  }

  document.querySelectorAll('img[data-fallback]').forEach(image => {
    const useFallback = () => {
      if (image.dataset.fallbackApplied === 'true') return;

      image.dataset.fallbackApplied = 'true';
      image.removeAttribute('srcset');
      image.src = image.dataset.fallback;
    };

    image.addEventListener('error', useFallback);

    if (image.complete && !image.naturalWidth) {
      useFallback();
    }
  });


  document.querySelectorAll('a[data-email]').forEach(link => {
    const email = link.dataset.email;
    const gmailWeb =
      `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(email)}`;
    const agent = navigator.userAgent;

    if (/Android/i.test(agent)) {
      link.href =
        `intent:${email}#Intent;scheme=mailto;package=com.google.android.gm;` +
        `S.browser_fallback_url=${encodeURIComponent(gmailWeb)};end`;
    } else if (
      !/iPhone|iPad|iPod|Mobi/i.test(agent) &&
      !(/Macintosh/.test(agent) && navigator.maxTouchPoints > 1)
    ) {
      link.href = gmailWeb;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
    }
  });

  const year = document.getElementById('year');

  if (year) {
    year.textContent = new Date().getFullYear();
  }

  function closeMenu(restoreFocus = true) {
    if (!menu || menu.hidden) return;

    menu.hidden = true;
    body.classList.remove('menu-open');

    main.inert = false;
    header.inert = false;

    menuTrigger?.setAttribute('aria-expanded', 'false');

    if (restoreFocus) {
      menuTrigger?.focus({ preventScroll: true });
    }

    scheduleUpdate(true);
  }

  function openMenu() {
    if (!menu) return;

    menu.hidden = false;
    body.classList.add('menu-open');

    main.inert = true;
    header.inert = true;

    menuTrigger?.setAttribute('aria-expanded', 'true');
    menuClose?.focus({ preventScroll: true });

    scheduleUpdate(true);
  }

  menuTrigger?.addEventListener('click', () => {
    menu?.hidden ? openMenu() : closeMenu();
  });

  menuClose?.addEventListener('click', () => closeMenu());

  document.addEventListener('keydown', event => {
    initialHashPending = false;

    if (!menu || menu.hidden) return;

    if (event.key === 'Escape') {
      closeMenu();
    }

    if (event.key === 'Tab') {
      const focusable = [
        ...menu.querySelectorAll('a[href], button:not([disabled])')
      ];

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last?.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first?.focus();
      }
    }
  });

  function navigateTo(section, behavior = 'smooth', moveFocus = false) {
    const chapter = chapters.find(
      item => item.section === section
    );

    if (!chapter) return;

    const top =
      chapter.anchor.getBoundingClientRect().top + window.scrollY;

    window.scrollTo({
      top,
      behavior: reducedMotion.matches ? 'instant' : behavior
    });

    if (moveFocus) {
      section.focus({ preventScroll: true });
    }

    scheduleUpdate();
  }

  function restoreHash() {
    let id;

    try {
      id = decodeURIComponent(window.location.hash.slice(1));
    } catch {
      return;
    }

    const section = sections.find(item => item.id === id);

    if (section) {
      navigateTo(section, 'instant');
    } else if (!id || id === 'contenido') {
      window.scrollTo({
        top: 0,
        behavior: 'instant'
      });
    }
  }

  document.addEventListener('click', event => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }

    const link = event.target.closest('a[href^="#"]');

    if (!link) return;

    let id;

    try {
      id = decodeURIComponent(link.getAttribute('href').slice(1));
    } catch {
      return;
    }

    const section = sections.find(item => item.id === id);

    if (!section && id !== 'contenido') return;

    event.preventDefault();
    initialHashPending = false;

    closeMenu(false);

    const hash = `#${id}`;

    if (window.location.hash !== hash) {
      try {
        window.history.pushState(null, '', hash);
      } catch {
        window.location.hash = hash;
      }
    }

    if (section) {
      navigateTo(section, 'smooth', true);
    } else {
      window.scrollTo({
        top: 0,
        behavior: 'instant'
      });

      main.focus({ preventScroll: true });
    }
  });

  window.addEventListener(
    'scroll',
    () => scheduleUpdate(),
    { passive: true }
  );

  let lastLayoutWidth = window.innerWidth;

  window.addEventListener('resize', () => {
    const widthChanged =
      Math.abs(window.innerWidth - lastLayoutWidth) > 1;

    lastLayoutWidth = window.innerWidth;

    if (window.innerWidth > 900) {
      closeMenu(false);
    }

    // On phones, browser chrome expanding/collapsing changes the visible
    // height but must not trigger a new section-height calculation.
    // Recalculate the stack only when the layout width changes.
    if (window.innerWidth > 900 || widthChanged) {
      scheduleUpdate(true);
    } else {
      scheduleUpdate();
    }
  }, { passive: true });

  window.addEventListener(
    'hashchange',
    () => requestAnimationFrame(restoreHash)
  );

  window.addEventListener(
    'popstate',
    () => requestAnimationFrame(restoreHash)
  );

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      media.forEach(state => state.video.pause());
    } else {
      scheduleUpdate();
    }
  });

  window.addEventListener('pagehide', () => {
    media.forEach(state => state.video.pause());
  });

  const onPreferenceChange = () => scheduleUpdate(true);

  if (reducedMotion.addEventListener) {
    reducedMotion.addEventListener('change', onPreferenceChange);
  } else {
    reducedMotion.addListener(onPreferenceChange);
  }

  connection?.addEventListener?.('change', () => scheduleUpdate());

  ['wheel', 'touchstart'].forEach(type => {
    window.addEventListener(
      type,
      () => {
        initialHashPending = false;
      },
      { passive: true }
    );
  });

  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(() => scheduleUpdate(true));

    sections.forEach(section => observer.observe(section));
    observer.observe(header);
  }

  document.fonts?.ready.then(() => scheduleUpdate(true));

  window.addEventListener('load', () => {
    scheduleUpdate(true);

    if (initialHashPending) {
      restoreHash();
    }

    initialHashPending = false;
  });

  window.addEventListener('pageshow', () => scheduleUpdate(true));

  setActiveSection(sections[0].id);
  scheduleUpdate(true);

  if (initialHashPending) {
    requestAnimationFrame(restoreHash);
  }

  // Trabajos: alinea cada texto con el borde izquierdo de su foto.
  document.querySelectorAll('.work-card').forEach(card => {
    const image = card.querySelector('img');
    const caption = card.querySelector('.work-card__caption');

    if (!image || !caption) return;

    const alignCaption = () => {
      const { naturalWidth, naturalHeight, clientWidth, clientHeight } = image;

      if (!naturalWidth || !clientWidth) return;

      const scale = Math.min(
        clientWidth / naturalWidth,
        clientHeight / naturalHeight
      );

      caption.style.paddingLeft =
        `${Math.max(0, (clientWidth - naturalWidth * scale) / 2)}px`;
    };

    image.addEventListener('load', alignCaption);

    if ('ResizeObserver' in window) {
      new ResizeObserver(alignCaption).observe(image);
    } else {
      window.addEventListener('resize', alignCaption);
    }

    alignCaption();
  });
})();