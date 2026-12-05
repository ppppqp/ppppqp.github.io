import { navigate } from 'astro:transitions/client';

function initBook() {
  const controller = new AbortController();
  const { signal } = controller;
  const surface = document.querySelector<HTMLElement>('#book');
  const viewport = document.querySelector<HTMLElement>('[data-book-window]');
  const prose = document.querySelector<HTMLElement>('[data-prose]');
  const track = document.querySelector<HTMLElement>('[data-page-track]');
  const content = prose ?? track;
  const status = document.querySelector<HTMLElement>('[data-page-status]');
  const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');

  let page = 0;
  let total = 1;
  let step = 0;
  let columns = 2;
  let transitioning = false;
  let generation = 0;
  let animation: Animation | undefined;
  let resizeTimer: ReturnType<typeof setTimeout>;
  let wheelTimer: ReturnType<typeof setTimeout>;
  let wheelAmount = 0;
  let wheelLocked = false;

  function render() {
    if (!content) return;
    // This offset changes only while the text is invisible. There is no
    // scroll position or animated horizontal movement involved in pagination.
    content.style.transform = `translateX(${-page * step}px)`;
    if (status) status.textContent = `第 ${page + 1} 页，共 ${total} 页`;
    if (track) {
      [...track.children].forEach((leaf, index) => {
        (leaf as HTMLElement).inert = Math.floor(index / columns) !== page;
      });
    }
  }

  function measure() {
    if (signal.aborted || !viewport || !content) return;
    generation++;
    animation?.cancel();
    viewport.style.opacity = '1';
    transitioning = false;
    columns = matchMedia('(max-width: 760px)').matches ? 1 : 2;
    const gap = parseFloat(getComputedStyle(content).columnGap);
    step = viewport.clientWidth + gap;
    if (prose) {
      prose.style.setProperty('--page-height', `${viewport.clientHeight}px`);
      total = Math.max(1, Math.ceil((prose.scrollWidth + gap) / step));
    } else {
      total = Math.max(1, Math.ceil((track?.children.length ?? 1) / columns));
    }
    page = Math.min(page, total - 1);
    render();
  }

  async function goToPage(target: number) {
    const destination = Math.max(0, Math.min(total - 1, target));
    if (signal.aborted || !viewport || destination === page || transitioning) return;
    if (reducedMotion.matches) {
      page = destination;
      render();
      return;
    }

    const currentGeneration = ++generation;
    transitioning = true;
    try {
      animation = viewport.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: 180, easing: 'ease-in', fill: 'forwards',
      });
      await animation.finished;
      if (currentGeneration !== generation) return;
      viewport.style.opacity = '0';
      animation.cancel();
      page = destination;
      render();
      animation = viewport.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 300, easing: 'ease-out', fill: 'forwards',
      });
      await animation.finished;
    } catch {
      // Font/image loading or a resize can cancel a transition and reflow pages.
    } finally {
      if (currentGeneration === generation) {
        viewport.style.opacity = '1';
        animation?.cancel();
        transitioning = false;
      }
    }
  }

  surface?.addEventListener('wheel', event => {
    if (event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    clearTimeout(wheelTimer);
    wheelTimer = setTimeout(() => {
      wheelAmount = 0;
      wheelLocked = false;
    }, 180);
    if (wheelLocked || transitioning) return;
    const delta = Math.abs(event.deltaX) > Math.abs(event.deltaY) ? event.deltaX : event.deltaY;
    if (Math.sign(delta) !== Math.sign(wheelAmount)) wheelAmount = 0;
    wheelAmount += delta * (event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? innerHeight : 1);
    if (Math.abs(wheelAmount) >= 35) {
      wheelLocked = true;
      void goToPage(page + Math.sign(wheelAmount));
      wheelAmount = 0;
    }
  }, { passive: false, signal });

  document.addEventListener('keydown', event => {
    if (event.ctrlKey || event.metaKey || event.altKey ||
        (event.target as HTMLElement).closest('input, textarea, select, button, [contenteditable]')) return;
    const directions: Record<string, number> = {
      ArrowRight: 1, ArrowDown: 1, PageDown: 1,
      ArrowLeft: -1, ArrowUp: -1, PageUp: -1,
      ' ': event.shiftKey ? -1 : 1,
    };
    if (event.key in directions) {
      event.preventDefault();
      void goToPage(page + directions[event.key]);
    } else if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      void goToPage(event.key === 'Home' ? 0 : total - 1);
    } else if (event.key === 'Escape' && prose) {
      void navigate('/');
    }
  }, { signal });

  let touchX = 0;
  let touchY = 0;
  surface?.addEventListener('touchstart', event => {
    touchX = event.changedTouches[0].clientX;
    touchY = event.changedTouches[0].clientY;
  }, { passive: true, signal });
  surface?.addEventListener('touchend', event => {
    const dx = touchX - event.changedTouches[0].clientX;
    const dy = touchY - event.changedTouches[0].clientY;
    if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3 && !window.getSelection()?.toString()) {
      void goToPage(page + Math.sign(dx));
    }
  }, { passive: true, signal });

  // Keep article heading links useful without native scrolling or panning.
  function pageForAnchor(id: string) {
    const target = document.getElementById(id);
    if (!target || !prose?.contains(target) || !viewport || !step) return;
    const offset = target.getBoundingClientRect().left - viewport.getBoundingClientRect().left + page * step;
    void goToPage(Math.floor(Math.max(0, offset) / step));
  }
  prose?.addEventListener('click', event => {
    const link = (event.target as Element).closest<HTMLAnchorElement>('a[href^="#"]');
    if (!link) return;
    event.preventDefault();
    history.pushState(null, '', link.hash);
    pageForAnchor(decodeURIComponent(link.hash.slice(1)));
  }, { signal });
  window.addEventListener('hashchange', () => pageForAnchor(decodeURIComponent(location.hash.slice(1))), { signal });
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(measure, 120);
  }, { signal });
  document.fonts.ready.then(() => {
    if (signal.aborted) return;
    measure();
    if (location.hash) pageForAnchor(decodeURIComponent(location.hash.slice(1)));
  });
  window.addEventListener('load', measure, { signal });
  document.fonts.addEventListener('loadingdone', measure, { signal });
  prose?.querySelectorAll('img').forEach(img => img.addEventListener('load', measure, { signal }));
  reducedMotion.addEventListener('change', measure, { signal });
  measure();
  return () => {
    generation++;
    controller.abort();
    animation?.cancel();
    clearTimeout(resizeTimer);
    clearTimeout(wheelTimer);
  };
}

let cleanup: (() => void) | undefined;
document.addEventListener('astro:before-swap', () => { cleanup?.(); cleanup = undefined; });
document.addEventListener('astro:page-load', () => { cleanup?.(); cleanup = initBook(); });

